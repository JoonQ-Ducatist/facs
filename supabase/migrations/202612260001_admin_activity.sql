begin;
-- One snapshot, with account and post numbers scoped to this result only.
-- No email, handle, user ID, visitor hash, free text or photo reaches the client.
create function public.admin_activity_snapshot()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise insufficient_privilege;
  end if;
  with members as materialized (
    select p.id, p.created_at, row_number() over(order by p.created_at,p.id) as account
    from public.profiles p join auth.users u on u.id=p.id
    where p.role='member' and not public.analytics_account_is_internal(p.id)
      and lower(coalesce(u.email,'')) !~ '(^qa[.-]|@[^@]+[.]test$)'
  ), posts as materialized (
    select p.id,p.author_id,p.category,p.published_at,
      row_number() over(order by p.published_at,p.id) as photo
    from public.posts p
    where p.status='published' and p.visibility='public' and p.published_at is not null
      and exists(select 1 from public.post_media pm join public.media_assets a on a.id=pm.asset_id
                 where pm.post_id=p.id and a.media_type='image' and a.state='ready')
  ), invites as (
    select i.id,i.created_at,m.account,p.photo,p.category
    from public.feedback_invites i join public.feedback_tests t on t.post_id=i.post_id
    join members m on m.id=t.owner_id join posts p on p.id=t.post_id
  ), events as (
    select 'signup' as kind,created_at as at,account,null::bigint as photo,null::text as category,
           null::text as state,null::text as reason,null::bigint as target from members
    union all
    select 'photo',p.published_at,m.account,p.photo,p.category,null,null,null
      from posts p join members m on m.id=p.author_id
    union all
    select 'vote',v.created_at,m.account,p.photo,p.category,null,null,null
      from public.votes v join members m on m.id=v.voter_id join posts p on p.id=v.post_id
    union all
    select 'comment',c.created_at,m.account,p.photo,p.category,null,null,null
      from public.comments c join members m on m.id=c.author_id join posts p on p.id=c.post_id
      where c.status='published' and c.deleted_at is null
    union all
    select 'invite',created_at,account,photo,category,null,null,null from invites
    union all
    select 'guest',v.response_at,null,i.photo,i.category,null,null,null
      from public.feedback_viral_activity v join invites i on i.id=v.invite_id
      where v.eligible and v.response_at is not null
      and (v.claimed_member_id is null or exists(select 1 from members where id=v.claimed_member_id))
    union all
    select 'report',r.created_at,m.account,null,null,r.status::text,r.reason::text,
      dense_rank() over(order by r.target_type,r.target_id)
      from public.reports r join members m on m.id=r.reporter_id
    union all
    select 'review',r.reviewed_at,m.account,null,null,r.status::text,r.reason::text,
      dense_rank() over(order by r.target_type,r.target_id)
      from public.reports r join members m on m.id=r.reporter_id
      where r.reviewed_at is not null and r.status in ('resolved','dismissed')
  ), bounded as (
    select * from events where at <= now() limit 25001
  )
  select jsonb_build_object('asOf',now(),'rows',jsonb_agg(to_jsonb(b) order by at,kind,account,photo))
    into result from bounded b;
  if jsonb_array_length(result->'rows') > 25000 then raise program_limit_exceeded; end if;
  return jsonb_set(result,'{rows}',coalesce(nullif(result->'rows','null'::jsonb),'[]'::jsonb));
end;
$$;
revoke all on function public.admin_activity_snapshot() from public,anon,authenticated;
grant execute on function public.admin_activity_snapshot() to authenticated;
commit;
