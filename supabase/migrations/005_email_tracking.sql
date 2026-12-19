-- CMT322 Group 16 | Apply after 004. No report rows are modified.
begin;
-- Disable the previous two-input lookup. No public access to notes.
revoke execute on function public.lrt_guest_track(text,text) from public, anon, authenticated;
create index if not exists lrt_guest_email_lookup
  on public.feedback (lower(btrim(contact_email)), created_at desc) where user_id is null;

-- Public demonstration: an email is a lookup value, not proof of ownership.
-- Expose only dates, status transitions and a short display identifier.
create or replace function public.lrt_track_by_email(p_email text)
returns table (reference_ending text, submitted_at timestamptz, status text, history jsonb)
language sql stable security definer set search_path = '' as $$
  select right(f.reference_number,8), f.created_at, f.status::text,
    coalesce((select jsonb_agg(jsonb_build_object('status',h.new_status,'at',h.updated_at)
                       order by h.updated_at, h.history_id)
              from public.feedback_history h
              where h.feedback_id=f.feedback_id and h.previous_status <> h.new_status),'[]'::jsonb)
  from public.feedback f
  where f.user_id is null and length(btrim(p_email)) between 3 and 150
    and lower(btrim(f.contact_email))=lower(btrim(p_email))
  order by f.created_at desc, f.feedback_id;
$$;
revoke all on function public.lrt_track_by_email(text) from public, authenticated, anon;
grant execute on function public.lrt_track_by_email(text) to anon;
commit;
select has_function_privilege('anon','public.lrt_track_by_email(text)','execute') as email_lookup,
       has_function_privilege('anon','public.lrt_guest_track(text,text)','execute') as old_lookup,
       has_table_privilege('anon','public.feedback','select') as list_all;
