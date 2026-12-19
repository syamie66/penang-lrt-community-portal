-- Group 16, Step 5.7. Run once in the project SQL Editor after 001, 002
-- and the two public SELECT policies. No accounts or data are added.
begin;

-- Read the signed-in user's own profile under the existing profile policy.
create function lrt_private.portal_role() returns text
language sql stable security invoker set search_path = '' as $$
  select role::text from public.profiles where user_id = auth.uid()
$$;
revoke all on function lrt_private.portal_role() from public, anon;
grant usage on schema lrt_private to authenticated;
grant execute on function lrt_private.portal_role() to authenticated;

-- Public SELECT policies from Step 5.3 remain in effect.
grant select on public.announcements, public.announcement_impacts to anon, authenticated;
grant insert (created_by,title,description,category,location,affected_areas,
  start_date,end_date,alternative_road_details,alternative_road_map_url,map_data,featured,status),
  update (title,description,category,location,affected_areas,start_date,end_date,
  alternative_road_details,alternative_road_map_url,map_data,featured,status)
  on public.announcements to authenticated;

create policy "Announcement admins read all" on public.announcements
for select to authenticated using ((select lrt_private.portal_role())='announcement_admin');
create policy "Announcement admins create" on public.announcements
for insert to authenticated with check (
  (select lrt_private.portal_role())='announcement_admin' and created_by=(select auth.uid()));
create policy "Announcement admins edit and archive" on public.announcements
for update to authenticated using ((select lrt_private.portal_role())='announcement_admin')
with check ((select lrt_private.portal_role())='announcement_admin');

grant insert,update,delete on public.announcement_impacts to authenticated;
create policy "Announcement admins manage impacts" on public.announcement_impacts
for all to authenticated using ((select lrt_private.portal_role())='announcement_admin')
with check ((select lrt_private.portal_role())='announcement_admin');

-- Only the server sets the reference, dates and initial status.
alter table public.feedback alter column user_id set default auth.uid();
grant select on public.feedback, public.feedback_history, public.attachments to authenticated;
grant insert (user_id,category,location,description) on public.feedback to authenticated;
create policy "Community submits own feedback" on public.feedback
for insert to authenticated with check (
  (select lrt_private.portal_role())='community_user'
  and user_id=(select auth.uid()) and status='Submitted');
create policy "Read own feedback or review as feedback admin" on public.feedback
for select to authenticated using (
  (select lrt_private.portal_role())='feedback_admin' or
  ((select lrt_private.portal_role())='community_user' and user_id=(select auth.uid())));

-- Related records are readable only when their parent feedback is visible.
create policy "Read visible feedback history" on public.feedback_history
for select to authenticated using (
  exists (select 1 from public.feedback f where f.feedback_id=feedback_history.feedback_id));
create policy "Read visible attachment details" on public.attachments
for select to authenticated using (
  exists (select 1 from public.feedback f where f.feedback_id=attachments.feedback_id));
-- Attachment upload permissions will be set up with private file storage.

-- React will call this function to change status or add a note.
-- Notes are visible to the reporting user. No direct UPDATE or history writes.
create function public.lrt_update_feedback(
  p_feedback_id uuid, p_status public.lrt_feedback_status, p_note text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  prior public.lrt_feedback_status;
begin
  if actor is null or not exists (
    select 1 from public.profiles where user_id=actor and role='feedback_admin'
  ) then
    raise exception 'Feedback administrator required' using errcode='42501';
  end if;
  select status into strict prior from public.feedback
    where feedback_id=p_feedback_id for update;
  if p_status is null or (prior=p_status and nullif(btrim(p_note),'') is null) then
    raise exception 'Choose a status change or include a note';
  end if;
  update public.feedback set status=p_status where feedback_id=p_feedback_id;
  insert into public.feedback_history(feedback_id,updated_by,previous_status,new_status,admin_note)
    values (p_feedback_id,actor,prior,p_status,nullif(btrim(p_note),''));
end;
$$;
revoke all on function public.lrt_update_feedback(uuid,public.lrt_feedback_status,text)
from public, anon, authenticated;
grant execute on function public.lrt_update_feedback(uuid,public.lrt_feedback_status,text)
to authenticated;
commit;

-- Expected counts in alphabetical order: 2, 4, 1, 2, 1, 1.
select tablename, count(*) as policy_count
from pg_policies where schemaname='public'
and tablename in ('profiles','announcements','announcement_impacts','feedback',
                  'feedback_history','attachments')
group by tablename order by tablename;
