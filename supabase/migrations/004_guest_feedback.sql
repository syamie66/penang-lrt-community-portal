
begin;
alter table public.feedback
  alter column user_id drop not null,
  alter column user_id drop default,
  add column contact_name varchar(100),
  add column contact_email varchar(150),
  add constraint guest_contact_required check
    (user_id is not null or (contact_name is not null and contact_email is not null));


revoke all on public.feedback,public.feedback_history,public.attachments from public,anon;
revoke insert (user_id,category,location,description) on public.feedback from authenticated;
drop policy if exists "Community submits own feedback" on public.feedback;
drop policy if exists "Read own feedback or review as feedback admin" on public.feedback;
create policy "Feedback administrators read reports" on public.feedback
for select to authenticated using ((select lrt_private.portal_role())='feedback_admin');


alter table public.feedback alter column reference_number type varchar(48);
create function public.lrt_guest_submit(p_name text,p_email text,p_category text,p_location text,p_description text)
returns text language plpgsql security definer set search_path='' as $$
declare ref text := 'FB-' || upper(replace(gen_random_uuid()::text,'-',''));
begin
  if coalesce(length(btrim(p_name)),0) not between 1 and 100
    or coalesce(length(btrim(p_location)),0) not between 1 and 150
    or coalesce(length(btrim(p_description)),0) not between 10 and 3000
    or p_email is null or length(btrim(p_email))>150
    or btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  then raise exception 'Check feedback fields' using errcode='22023'; end if;
  insert into public.feedback(user_id,reference_number,contact_name,contact_email,category,location,description)
    values(null,ref,btrim(p_name),lower(btrim(p_email)),p_category,btrim(p_location),btrim(p_description));
  return ref;
end;
$$;


create function public.lrt_guest_track(p_reference text,p_email text)
returns table(status text,updated_at timestamptz,admin_note text)
language sql stable security definer set search_path='' as $$
  select f.status::text,f.updated_at,
    (select h.admin_note from public.feedback_history h
      where h.feedback_id=f.feedback_id order by h.updated_at desc limit 1)
  from public.feedback f
  where f.user_id is null and f.reference_number=upper(btrim(p_reference))
    and f.contact_email=lower(btrim(p_email))
$$;
revoke all on function public.lrt_guest_submit(text,text,text,text,text),
  public.lrt_guest_track(text,text) from public,authenticated,anon;
grant execute on function public.lrt_guest_submit(text,text,text,text,text),
  public.lrt_guest_track(text,text) to anon;
commit;
select has_function_privilege('anon','public.lrt_guest_submit(text,text,text,text,text)','EXECUTE') as can_submit,
 has_function_privilege('anon','public.lrt_guest_track(text,text)','EXECUTE') as can_track,
 has_table_privilege('anon','public.feedback','SELECT') as can_list_reports;
