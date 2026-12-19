import { supabase } from "./supabase.js";

// [status, details, alternative] in the Part A form, keyed by the database group.
const groups = {
  pedestrians: [
    "pedestrianStatus",
    "pedestrianDetails",
    "alternativeWalkingRoute",
  ],
  business: [
    "businessStatus",
    "affectedBusinesses",
    "alternativeBusinessAccess",
  ],
  commuters: ["commuterStatus", "commuterDetails", "alternativeTransport"],
  residents: ["residentStatus", "residentDetails", "mitigationMeasures"],
};

function fromRow(row) {
  const item = {
    id: row.announcement_id,
    version: row.updated_at,
    title: row.title,
    description: row.description,
    category: row.category,
    location: row.location,
    date: row.start_date,
    endDate: row.end_date ?? "",
    affectedAreas: row.affected_areas ?? "",
    alternativeRoadDetails: row.alternative_road_details ?? "",
    alternativeRoadMapUrl: row.alternative_road_map_url ?? "",
    featured: row.featured,
    mapData: row.map_data ?? {},
    affectedGroups: [],
  };
  for (const impact of row.announcement_impacts ?? []) {
    if (!Object.hasOwn(groups, impact.affected_group)) continue;
    const [status, details, alternative] = groups[impact.affected_group];
    item.affectedGroups.push(impact.affected_group);
    item[status] = impact.impact_status;
    item[details] = impact.impact_details ?? "";
    item[alternative] = impact.alternative_arrangement ?? "";
  }
  return item;
}

export async function loadNotices() {
  const { data, error } = await supabase
    .from("announcements")
    .select(
      "announcement_id,updated_at,title,description,category,location,start_date,end_date,affected_areas,alternative_road_details,alternative_road_map_url,featured,map_data,announcement_impacts(affected_group,impact_status,impact_details,alternative_arrangement)",
    )
    .eq("status", "Published")
    .order("start_date", { ascending: false })
    .order("announcement_id");
  if (error) throw error;
  return data.map(fromRow);
}

export async function publishNotice(form) {
  const impacts = form.affectedGroups.map((group) => {
    const [status, details, alternative] = groups[group];
    return {
      affected_group: group,
      impact_status: form[status],
      impact_details: form[details],
      alternative_arrangement: form[alternative],
    };
  });
  const { error } = await supabase.rpc("lrt_save_announcement", {
    p_id: form.id ?? null,
    p_version: form.version ?? null,
    p_notice: {
      title: form.title,
      description: form.description,
      category: form.category,
      location: form.location,
      start_date: form.date,
      end_date: form.endDate || null,
      affected_areas: form.affectedAreas,
      alternative_road_details: form.alternativeRoadDetails,
      alternative_road_map_url: form.alternativeRoadMapUrl,
      map_data: form.mapData,
      featured: Boolean(form.featured),
    },
    p_impacts: impacts,
  });
  if (error) throw error;
}

export async function archiveNotice(item) {
  const { error } = await supabase
    .from("announcements")
    .update({ status: "Archived" })
    .eq("announcement_id", item.id)
    .eq("status", "Published")
    .eq("updated_at", item.version)
    .select("announcement_id")
    .single();
  if (error) throw error;
}
