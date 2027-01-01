begin;
-- One active slot, independent of the personalized order and its cursor.
create table public.feed_pin (
  singleton boolean primary key default true check (singleton),
  post_id uuid not null references public.posts(id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.feed_pin enable row level security;
revoke all on public.feed_pin from public, anon, authenticated;

create function public.get_active_feed_pin()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('postId', f.post_id, 'expiresAt', f.expires_at)
    from public.feed_pin f
    join public.posts p on p.id = f.post_id
   where auth.uid() is not null and f.expires_at > now()
     and p.status = 'published' and p.visibility = 'public'
     and p.comparison_mode is distinct from 'A_B'
     and public.current_member_can_view_post(p.author_id, p.status, p.visibility)
     and exists (select 1 from public.post_media m join public.media_assets a on a.id = m.asset_id
                 where m.post_id = p.id and a.state = 'ready');
$$;

create function public.admin_set_feed_pin(target_post_id uuid, duration_hours integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare expires timestamptz;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
    raise insufficient_privilege;
  end if;
  if target_post_id is null or duration_hours is null or duration_hours not in (0,1,6,24,48,72,168) then
    raise invalid_parameter_value;
  end if;
  if duration_hours = 0 then
    delete from public.feed_pin where post_id = target_post_id;
    if not found then raise exception 'Pin changed' using errcode = '22023'; end if;
    return jsonb_build_object('postId', target_post_id, 'expiresAt', null);
  end if;
  if not exists (
    select 1 from public.posts p
    join public.post_media m on m.post_id = p.id
    join public.media_assets a on a.id = m.asset_id
    where p.id = target_post_id and p.status = 'published' and p.visibility = 'public'
      and p.comparison_mode is distinct from 'A_B' and a.state = 'ready'
      and public.current_member_can_view_post(p.author_id,p.status,p.visibility)
  ) then raise invalid_parameter_value; end if;
  expires := now() + make_interval(hours => duration_hours);
  insert into public.feed_pin(post_id, expires_at) values (target_post_id, expires)
  on conflict (singleton) do update set post_id = excluded.post_id, expires_at = excluded.expires_at;
  return jsonb_build_object('postId', target_post_id, 'expiresAt', expires);
end;
$$;
revoke all on function public.get_active_feed_pin(), public.admin_set_feed_pin(uuid, integer) from public,anon,authenticated;
grant execute on function public.get_active_feed_pin(), public.admin_set_feed_pin(uuid, integer) to authenticated;
commit;
