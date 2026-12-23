-- Invite analytics are separate from actual votes. Legacy/unknown recipients are never backfilled.
create table public.feedback_viral_activity (
  invite_id uuid not null references public.feedback_invites(id) on delete cascade,
  visitor_hash text not null check (visitor_hash ~ '^[a-f0-9]{64}$'),
  eligible boolean not null,
  opened_at timestamptz,
  response_at timestamptz,
  claim_hash text unique check (claim_hash ~ '^[a-f0-9]{64}$'),
  claimed_member_id uuid unique references public.profiles(id) on delete set null,
  primary key (invite_id, visitor_hash)
);
alter table public.feedback_viral_activity enable row level security;
revoke all on public.feedback_viral_activity from public, anon, authenticated;
create table public.feedback_viral_policy (singleton boolean primary key default true check(singleton), effective_at timestamptz not null default now());
alter table public.feedback_viral_policy enable row level security;
revoke all on public.feedback_viral_policy from public,anon,authenticated;
insert into public.feedback_viral_policy(singleton) values(true);

-- Called only after the actual invitation read or vote succeeds. A later internal
-- classification can exclude prior activity for the same invitation/browser pair.
create function public.record_feedback_viral_activity(
  target_invite_id uuid, target_visitor_hash text, input_eligible boolean,
  input_response boolean, input_claim_hash text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
declare saved_at timestamptz; qualified boolean;
begin
  if input_response then
    select v.created_at into saved_at from public.feedback_external_votes v
    where v.invite_id = target_invite_id and v.visitor_hash = target_visitor_hash;
    if saved_at is null then return false; end if;
  end if;
  insert into public.feedback_viral_activity(invite_id, visitor_hash, eligible, opened_at, response_at, claim_hash)
  values (target_invite_id, target_visitor_hash, coalesce(input_eligible,false),
    case when not input_response then now() end, saved_at,
    case when input_response and input_eligible then input_claim_hash end)
  on conflict (invite_id, visitor_hash) do update set
    eligible = feedback_viral_activity.eligible and excluded.eligible,
    opened_at = coalesce(feedback_viral_activity.opened_at, excluded.opened_at),
    response_at = coalesce(feedback_viral_activity.response_at, excluded.response_at),
    claim_hash = case when feedback_viral_activity.eligible and excluded.eligible
      then coalesce(feedback_viral_activity.claim_hash, excluded.claim_hash) end;
  select a.eligible and (not input_response or a.claim_hash = input_claim_hash) into qualified
  from public.feedback_viral_activity a where a.invite_id=target_invite_id and a.visitor_hash=target_visitor_hash;
  return coalesce(qualified,false);
end; $$;
revoke all on function public.record_feedback_viral_activity(uuid,text,boolean,boolean,text) from public,anon,authenticated;
grant execute on function public.record_feedback_viral_activity(uuid,text,boolean,boolean,text) to service_role;

-- The claim is an opaque one-time receipt, not the invitation token or an account identifier.
create function public.claim_feedback_viral_referral(input_claim_hash text, verified_member_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare claimed uuid;
begin
  if not public.feedback_member_eligible(verified_member_id) then return false; end if;
  update public.feedback_viral_activity a set claimed_member_id=verified_member_id
  from public.feedback_invites i, public.feedback_tests t, public.profiles p
  where a.claim_hash=input_claim_hash and a.invite_id=i.id and i.post_id=t.post_id
    and p.id=verified_member_id and p.id<>t.owner_id and a.eligible
    and a.response_at is not null and p.created_at>=a.response_at
    and now()<=a.response_at+interval '7 days'
    and (a.claimed_member_id is null or a.claimed_member_id=verified_member_id)
    and not exists(select 1 from public.feedback_viral_activity old where old.claimed_member_id=verified_member_id and old.claim_hash<>input_claim_hash)
  returning a.claimed_member_id into claimed;
  return claimed is not null;
exception when unique_violation then return false;
end; $$;
revoke all on function public.claim_feedback_viral_referral(text,uuid) from public,anon,authenticated;
grant execute on function public.claim_feedback_viral_referral(text,uuid) to service_role;

create function public.get_viral_invite_metrics(window_days integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and role='admin') then raise insufficient_privilege; end if;
  if window_days is null or window_days not in (7,30) then raise invalid_parameter_value; end if;
  return (
    with issued as (
      select i.id,i.created_at,t.owner_id from public.feedback_invites i join public.feedback_tests t on t.post_id=i.post_id
      where i.created_at>=greatest(now()-pg_catalog.make_interval(days=>window_days),(select effective_at from public.feedback_viral_policy)) and public.feedback_member_eligible(t.owner_id)
    ), first_votes as (
      select v.voter_id,min(v.created_at) first_at from public.votes v where public.feedback_member_eligible(v.voter_id) group by v.voter_id
    ), observed as (
      select a.*,i.created_at issued_at,i.owner_id,f.first_at
      from public.feedback_viral_activity a join issued i on i.id=a.invite_id
      left join first_votes f on f.voter_id=a.claimed_member_id
      where a.eligible
    ), outcomes as (
      select i.id,i.created_at,i.owner_id,
        i.created_at<=now()-interval '24 hours' as matured,
        min(a.response_at) filter(where a.response_at<=i.created_at+interval '24 hours') as timely_at,
        r.viewed_at
      from issued i left join observed a on a.invite_id=i.id
      left join public.feedback_invite_result_views r on r.invite_id=i.id
      group by i.id,i.created_at,i.owner_id,r.viewed_at
    ), first_activities as (
      select member_id,min(first_at) as activated_at from (
        select voter_id as member_id,first_at from first_votes
        union all
        select p.author_id,min(p.published_at) from public.posts p
        where p.published_at is not null and p.status in ('published','archived') and public.feedback_member_eligible(p.author_id) group by p.author_id
      ) combined group by member_id
    ), cohort as (
      select member_id,activated_at from first_activities
      where activated_at>=greatest(now()-pg_catalog.make_interval(days=>window_days+14),(select effective_at from public.feedback_viral_policy)) and activated_at<now()-interval '14 days'
    ), cohort_referrals as (
      select distinct a.claimed_member_id from cohort c join public.feedback_tests t on t.owner_id=c.member_id
      join public.feedback_invites i on i.post_id=t.post_id and i.created_at>=c.activated_at and i.created_at<c.activated_at+interval '7 days'
      join public.feedback_viral_activity a on a.invite_id=i.id and a.eligible
      join first_votes f on f.voter_id=a.claimed_member_id
      where a.response_at is not null and f.first_at>=a.response_at and f.first_at<=i.created_at+interval '7 days'
    )
    select jsonb_build_object(
      'days',window_days,'checkedAt',now(),'policy','classified-viral-v1',
      'issued',(select count(*) from issued),'issuerAccounts',(select count(distinct owner_id) from issued),
      'openedLinks',(select count(distinct invite_id) from observed where opened_at is not null),
      'openedSessions',(select count(*) from observed where opened_at is not null),
      'respondedSessions',(select count(*) from observed where response_at is not null),
      'respondedLinks',(select count(distinct invite_id) from observed where response_at is not null),
      'matured',(select count(*) from outcomes where matured),
      'answeredIn24h',(select count(*) from outcomes where matured and timely_at is not null),
      'resultsOpened',(select count(*) from outcomes where matured and timely_at is not null and viewed_at>=timely_at),
      'newReferredAccounts',(select count(distinct claimed_member_id) from observed where public.feedback_member_eligible(claimed_member_id)),
      'activatedAccounts',(select count(distinct claimed_member_id) from observed where first_at>=response_at and first_at<=response_at+interval '7 days'),
      'cohortAccounts',(select count(*) from cohort),'cohortActivated',(select count(*) from cohort_referrals),
      'policyAt',(select effective_at from public.feedback_viral_policy), 'cohortFrom',greatest(now()-pg_catalog.make_interval(days=>window_days+14),(select effective_at from public.feedback_viral_policy)),'cohortTo',now()-interval '14 days'
    )
  );
end; $$;
revoke all on function public.get_viral_invite_metrics(integer) from public,anon;
grant execute on function public.get_viral_invite_metrics(integer) to authenticated;

-- Only the owner can request a shareable result for a currently public post.
-- Community votes and classified invite responses remain separate; both require
-- at least five valid saved opinions. The response contains no photo/identity.
create function public.get_my_viral_result(target_post_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare post public.posts; member_count bigint; member_yes bigint; member_age numeric; invite_count bigint; invite_yes bigint;
begin
  select * into post from public.posts p where p.id=target_post_id and p.author_id=auth.uid() and p.status='published' and p.visibility='public';
  if post.id is null then return jsonb_build_object('available',false); end if;
  select count(*),count(*) filter(where v.choice='yes'),round(avg(v.perceived_age),1)
    into member_count,member_yes,member_age from public.votes v where v.post_id=post.id and public.feedback_member_eligible(v.voter_id);
  if member_count>=5 then
    return jsonb_build_object('available',true,'source','community','evaluation',post.evaluation,'comparison',post.comparison_mode='A_B','total',member_count,'yes',member_yes,'averageAge',member_age,'checkedAt',now());
  end if;
  if post.evaluation='binary' and post.comparison_mode is null then
    select count(*),count(*) filter(where v.choice='yes') into invite_count,invite_yes
    from public.feedback_invites i join public.feedback_viral_activity a on a.invite_id=i.id and a.eligible and a.response_at is not null
    join public.feedback_external_votes v on v.invite_id=i.id and v.visitor_hash=a.visitor_hash where i.post_id=post.id;
    if invite_count>=5 then return jsonb_build_object('available',true,'source','invite','evaluation','binary','total',invite_count,'yes',invite_yes,'checkedAt',now()); end if;
  end if;
  return jsonb_build_object('available',false);
end; $$;
revoke all on function public.get_my_viral_result(uuid) from public,anon;
grant execute on function public.get_my_viral_result(uuid) to authenticated;
