begin;
create table public.referral_sample_votes (
  sample text not null check (sample in ('work','profile-wide','profile-close','profile-default')),
  source text not null check (source in ('free5','ignlab','freenosignup')),
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  choice text not null check (choice in ('yes','no')),
  created_at timestamptz not null default now(),
  primary key (sample,visitor_hash),
  check ((source = 'free5') = (sample = 'work'))
);
alter table public.referral_sample_votes enable row level security;
revoke all on public.referral_sample_votes from public, anon, authenticated;
grant select, insert on public.referral_sample_votes to service_role;

create function public.record_referral_sample(p_sample text, p_source text, p_hash text, p_choice text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare saved text;
begin
  insert into public.referral_sample_votes(sample,source,visitor_hash,choice)
  values(p_sample,p_source,p_hash,p_choice)
  on conflict (sample,visitor_hash) do nothing;
  select choice into saved from public.referral_sample_votes
    where sample=p_sample and visitor_hash=p_hash;
  return (select jsonb_build_object('choice', saved, 'total', count(*),
      'yes', count(*) filter(where choice='yes'))
    from public.referral_sample_votes where sample=p_sample);
end;
$$;
revoke all on function public.record_referral_sample(text,text,text,text) from public,anon,authenticated;
grant execute on function public.record_referral_sample(text,text,text,text) to service_role;
commit;
