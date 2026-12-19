-- CMT322 Group 16 | Penang LRT community portal
-- Step 3. Run once as one selection in Supabase SQL Editor, on a fresh project.
-- Schema only. No user accounts, uploads, demo records or client permissions.
-- Existing tables with these names will cause the transaction to stop safely.
begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id),
  full_name varchar(100) not null check (btrim(full_name) <> ''),
  role varchar(30) not null default 'community_user'
    check (role in ('community_user','announcement_admin','feedback_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.announcements (
  announcement_id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(user_id),
  title varchar(200) not null check (btrim(title) <> ''),
  description text not null check (btrim(description) <> ''),
  category varchar(50) not null check (category in
    ('Construction Update','Road Closure','Pedestrian Access','Traffic Advisory','Community Notice')),
  location varchar(200) not null check (btrim(location) <> ''),
  affected_areas text,
  start_date date not null,
  end_date date check (end_date >= start_date),
  alternative_road_details text,
  alternative_road_map_url text,
  map_data jsonb,
  featured boolean not null default false,
  status varchar(20) not null default 'Draft' check (status in ('Draft','Published','Archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add one impact per selected group. The publication workflow must require at least one.
create table public.announcement_impacts (
  impact_id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(announcement_id),
  affected_group varchar(30) not null check (affected_group in
    ('pedestrians','business','commuters','residents')),
  impact_status varchar(100) not null,
  impact_details text,
  alternative_arrangement text,
  unique (announcement_id, affected_group)
);

create type public.lrt_feedback_status as enum
  ('Submitted','Under Review','In Progress','Resolved');

create table public.feedback (
  feedback_id uuid primary key default gen_random_uuid(),
  reference_number varchar(30) not null unique default
    ('FB-' || to_char(now() at time zone 'Asia/Kuala_Lumpur','YYYYMMDD')
     || '-' || upper(left(gen_random_uuid()::text,8))),
  user_id uuid not null references public.profiles(user_id),
  category varchar(50) not null check (category in
    ('Noise & Vibration','Traffic & Road Access','Dust & Air Quality','Pedestrian Safety','Business Access','Other')),
  location varchar(200) not null check (btrim(location) <> ''),
  description text not null check (btrim(description) <> ''),
  status public.lrt_feedback_status not null default 'Submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The later admin update workflow must write history together with status changes.
create table public.feedback_history (
  history_id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(feedback_id),
  updated_by uuid not null references public.profiles(user_id),
  previous_status public.lrt_feedback_status not null,
  new_status public.lrt_feedback_status not null,
  admin_note text,
  updated_at timestamptz not null default now()
);

create table public.attachments (
  attachment_id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback(feedback_id),
  file_name varchar(255) not null,
  file_path text not null unique,
  file_type varchar(100) not null,
  file_size bigint not null check (file_size >= 0),
  uploaded_at timestamptz not null default now()
);

create index lrt_feedback_owner on public.feedback(user_id, created_at desc);
create index lrt_history_lookup on public.feedback_history(feedback_id, updated_at desc);
create index lrt_attachment_lookup on public.attachments(feedback_id);
create index lrt_announcement_author on public.announcements(created_by);
create index lrt_history_author on public.feedback_history(updated_by);

create function public.lrt_touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger touch_updated_at before update on public.profiles
  for each row execute function public.lrt_touch_updated_at();
create trigger touch_updated_at before update on public.announcements
  for each row execute function public.lrt_touch_updated_at();
create trigger touch_updated_at before update on public.feedback
  for each row execute function public.lrt_touch_updated_at();

-- Keep browser access closed until explicit grants and row policies are installed.
alter table public.profiles enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_impacts enable row level security;
alter table public.feedback enable row level security;
alter table public.feedback_history enable row level security;
alter table public.attachments enable row level security;
revoke all on table public.profiles,
  public.announcements,
  public.announcement_impacts,
  public.feedback,
  public.feedback_history,
  public.attachments
  from public, anon, authenticated;

commit;

-- Expected result: six rows, all true.
select relname as table_name, relrowsecurity as rls_enabled
from pg_catalog.pg_class
where relnamespace = 'public'::regnamespace and relkind = 'r'
  and relname in ('profiles','announcements','announcement_impacts',
                  'feedback','feedback_history','attachments')
order by relname;
