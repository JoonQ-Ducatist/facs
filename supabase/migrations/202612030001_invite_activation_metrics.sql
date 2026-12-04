-- Keep invitation identifiers and exact timestamps inside the database.
create table public.feedback_invite_result_views (
  invite_id uuid primary key references public.feedback_invites(id) on delete cascade,
  viewed_at timestamptz not null default now()
);
alter table public.feedback_invite_result_views enable row level security;
revoke all on public.feedback_invite_result_views from public, anon, authenticated;
create index feedback_invites_created_at_idx on public.feedback_invites(created_at);

create function public.record_invite_result_view(target_post_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare matched_invite uuid;
begin
  if auth.uid() is null or public.analytics_account_is_internal(auth.uid()) then
    return false;
  end if;
  select invite.id into matched_invite
  from public.feedback_invites invite
  join public.feedback_tests test on test.post_id = invite.post_id
  where invite.post_id = target_post_id and test.owner_id = auth.uid()
    and exists (select 1 from public.feedback_external_votes vote where vote.invite_id = invite.id)
  order by invite.created_at desc, invite.id desc
  limit 1;
  if matched_invite is null then return false; end if;
  insert into public.feedback_invite_result_views(invite_id) values (matched_invite)
    on conflict (invite_id) do nothing;
  return true;
end;
$$;
revoke all on function public.record_invite_result_view(uuid) from public, anon, authenticated;
grant execute on function public.record_invite_result_view(uuid) to authenticated;

create function public.get_invite_activation_metrics(window_days integer)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise insufficient_privilege;
  end if;
  if window_days is null or window_days not in (7, 30) then raise invalid_parameter_value; end if;
  return (
    with issued as (
      select invite.id, invite.created_at
      from public.feedback_invites invite
      join public.feedback_tests test on test.post_id = invite.post_id
      where invite.created_at >= now() - pg_catalog.make_interval(days => window_days)
        and public.feedback_member_eligible(test.owner_id)
    ), outcomes as (
      select issued.id,
        issued.created_at <= now() - interval '24 hours' as matured,
        exists (
          select 1 from public.feedback_external_votes vote where vote.invite_id = issued.id
            and vote.created_at <= issued.created_at + interval '24 hours'
        ) as timely_response,
        result.invite_id is not null as viewed
      from issued
      left join public.feedback_invite_result_views result on result.invite_id = issued.id
    )
    select jsonb_build_object(
      'days', window_days, 'checkedAt', now(),
      'issued', count(*),
      'matured', count(*) filter (where matured),
      'answeredIn24h', count(*) filter (where matured and timely_response),
      'resultsOpened', count(*) filter (where matured and timely_response and viewed)
    ) from outcomes
  );
end;
$$;
revoke all on function public.get_invite_activation_metrics(integer) from public, anon, authenticated;
grant execute on function public.get_invite_activation_metrics(integer) to authenticated;
