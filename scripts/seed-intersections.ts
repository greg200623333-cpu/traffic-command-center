import { createClient } from "@supabase/supabase-js";
import { TONGZHOU_ROADS } from "../lib/mock-engine";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  console.log("Seeding intersections...");

  const { data: existing } = await supabase.from("intersections").select("id").limit(1);
  if (existing && existing.length > 0) {
    console.log("Intersections already seeded, skipping.");
    return;
  }

  const { error } = await supabase.from("intersections").insert(
    TONGZHOU_ROADS.map((ix) => ({
      name: ix.name,
      latitude: ix.lat,
      longitude: ix.lng,
      road_class: ix.isArterial ? "arterial" : "secondary",
    }))
  );

  if (error) { console.error("Seed failed:", error); }
  else { console.log(`Seeded ${TONGZHOU_ROADS.length} intersections.`); }
}

main().catch(console.error);
