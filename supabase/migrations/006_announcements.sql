-- Group 16 | Apply after 001–005 and the two public SELECT policies.
-- Add one atomic save operation. No existing rows are changed during installation.
begin;
create or replace function public.lrt_save_announcement(
  p_id uuid, p_notice jsonb, p_impacts jsonb, p_version timestamptz
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
  v_id uuid;
  n public.announcements%rowtype;
begin
  if auth.uid() is null or lrt_private.portal_role() is distinct from 'announcement_admin' then
    raise exception 'Announcement administrator required' using errcode='42501';
  end if;
  if jsonb_typeof(p_impacts) is distinct from 'array' or
     jsonb_array_length(p_impacts) not between 1 and 4 then
    raise exception 'Choose one to four affected groups';
  end if;
  select * into n from jsonb_populate_record(null::public.announcements,p_notice);
  if coalesce(n.alternative_road_map_url,'') <> '' and n.alternative_road_map_url !~* '^https?://'
     or jsonb_typeof(n.map_data) is distinct from 'object' then
    raise exception 'Check the map data and link';
  end if;
  if p_id is null then
    insert into public.announcements (created_by,title,description,category,location,affected_areas,
      start_date,end_date,alternative_road_details,alternative_road_map_url,map_data,featured,status)
    values(auth.uid(),n.title,n.description,n.category,n.location,n.affected_areas,
      n.start_date,n.end_date,n.alternative_road_details,n.alternative_road_map_url,n.map_data,
      coalesce(n.featured,false),'Published') returning announcement_id into v_id;
  else
    update public.announcements set title=n.title,description=n.description,category=n.category,
      location=n.location,affected_areas=n.affected_areas,start_date=n.start_date,end_date=n.end_date,
      alternative_road_details=n.alternative_road_details,alternative_road_map_url=n.alternative_road_map_url,
      map_data=n.map_data,featured=coalesce(n.featured,false)
    where announcement_id=p_id and updated_at=p_version and status='Published'
    returning announcement_id into v_id;
    if not found then raise exception 'Notice changed. Refresh and try again.' using errcode='P0002'; end if;
  end if;
  -- Preserve existing impact IDs and remove only groups deselected during editing.
  insert into public.announcement_impacts(announcement_id,affected_group,impact_status,impact_details,alternative_arrangement)
  select v_id,i.affected_group,nullif(btrim(i.impact_status),''),i.impact_details,i.alternative_arrangement
  from jsonb_to_recordset(p_impacts) as i(affected_group text,impact_status text,impact_details text,alternative_arrangement text)
  on conflict (announcement_id,affected_group) do update set
    impact_status=excluded.impact_status,impact_details=excluded.impact_details,
    alternative_arrangement=excluded.alternative_arrangement;
  delete from public.announcement_impacts a where a.announcement_id=v_id
    and not exists (select 1 from jsonb_array_elements(p_impacts) x where x->>'affected_group'=a.affected_group);
  return v_id;
end;
$$;
revoke all on function public.lrt_save_announcement(uuid,jsonb,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.lrt_save_announcement(uuid,jsonb,jsonb,timestamptz) to authenticated;
commit;

select has_function_privilege('authenticated','public.lrt_save_announcement(uuid,jsonb,jsonb,timestamptz)','EXECUTE') as signed_in_can_call,
       has_function_privilege('anon','public.lrt_save_announcement(uuid,jsonb,jsonb,timestamptz)','EXECUTE') as guest_can_call,
       (select count(*) from public.announcements where status='Published') as published_count;
