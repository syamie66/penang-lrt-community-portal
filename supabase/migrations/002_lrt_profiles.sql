-- Group 16 | Step 5.4 | Run once in a new Supabase SQL Editor query.
-- Requires 001_lrt_schema.sql. No passwords or API keys are needed.
begin;

create schema if not exists lrt_private;

create function lrt_private.create_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (user_id, full_name, role)
  values (
    new.id,
    coalesce(nullif(btrim(left(new.raw_user_meta_data ->> 'full_name',100)),''),'Community User'),
    'community_user'
  ) on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function lrt_private.create_profile() from public, anon, authenticated;

create trigger lrt_after_signup
after insert on auth.users
for each row execute function lrt_private.create_profile();

-- Cover accounts that existed before the trigger. Preserve all existing profiles.
insert into public.profiles (user_id, full_name, role)
select id,
       coalesce(nullif(btrim(left(raw_user_meta_data ->> 'full_name',100)),''),'Community User'),
       'community_user'
from auth.users
on conflict (user_id) do nothing;

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
for select to authenticated
using ((select auth.uid()) = user_id);

commit;

-- One summary row. Zero missing profiles is expected even with no accounts.
select exists (
  select 1 from pg_trigger where tgrelid='auth.users'::regclass
  and tgname='lrt_after_signup' and tgenabled in ('O','A')
) as trigger_enabled,
exists (
  select 1 from pg_policies where schemaname='public' and tablename='profiles'
  and policyname='Read own profile'
) as policy_created,
(select count(*) from auth.users u where not exists
 (select 1 from public.profiles p where p.user_id=u.id)) as missing_profiles;
