// Usage: node --env-file=.env.local --import tsx scripts/seed-network.ts
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { TONGZHOU_INTERSECTIONS, TONGZHOU_SEGMENTS } from '../lib/topology';

async function seed() {
  const { error: ixErr } = await supabaseAdmin.from('intersections').upsert(
    TONGZHOU_INTERSECTIONS.map((ix) => ({
      name: ix.name, latitude: ix.latitude, longitude: ix.longitude, road_class: ix.roadClass,
    })),
    { onConflict: 'name' }
  );
  if (ixErr) { console.error('路口写入失败:', ixErr); return; }

  const { data: ixData, error: fetchErr } = await supabaseAdmin.from('intersections').select('id, name');
  if (fetchErr || !ixData) { console.error('路口读取失败:', fetchErr); return; }
  const nameToId = new Map(ixData.map((ix: any) => [ix.name, ix.id]));

  const segmentRows = TONGZHOU_SEGMENTS
    .map((seg) => ({
      from_intersection_id: nameToId.get(seg.fromName),
      to_intersection_id: nameToId.get(seg.toName),
      distance_meters: seg.distanceMeters, lanes: seg.lanes, speed_limit_kmh: seg.speedLimitKmh,
    }))
    .filter((s) => s.from_intersection_id && s.to_intersection_id);

  const { error: segErr } = await supabaseAdmin.from('road_segments').upsert(segmentRows, {
    onConflict: 'from_intersection_id, to_intersection_id', ignoreDuplicates: false,
  });
  if (segErr) { console.error('路段写入失败:', segErr); return; }

  console.log('Seed complete: ' + ixData.length + ' intersections, ' + segmentRows.length + ' segments');
}

seed();
