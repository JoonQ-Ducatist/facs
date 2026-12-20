-- The signup trigger creates a 17-character reserved member_ handle.
-- Align the database with that trigger and the existing public-handle RPC.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_handle_check'
      and pg_get_constraintdef(oid) = 'CHECK ((handle ~ ''^[a-z0-9_]{3,30}$''::text))'
  ) then
    alter table public.profiles drop constraint if exists profiles_handle_check;
    alter table public.profiles add constraint profiles_handle_check check (handle ~ '^[a-z0-9_]{3,30}$');
  end if;
end $$;
