-- Reproduce the two read policies originally applied manually in Step 5.3.
-- Preserve existing policies on the live project. No changes to data.
begin;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public'
      and tablename='announcements' and policyname='View published announcements') then
    create policy "View published announcements"
    on public.announcements for select to anon, authenticated
    using (status = 'Published');
  end if;
  if not exists (select 1 from pg_policies where schemaname='public'
      and tablename='announcement_impacts' and policyname='View published announcement impacts') then
    create policy "View published announcement impacts"
    on public.announcement_impacts for select to anon, authenticated
    using (exists (select 1 from public.announcements a
      where a.announcement_id=announcement_impacts.announcement_id
        and a.status='Published'));
  end if;
end;
$$;
commit;
