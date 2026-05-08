// Usage: node --env-file=.env.local --import tsx scripts/poll-real-traffic.ts

import { supabaseAdmin } from "../lib/supabaseAdmin";
import { TONGZHOU_INTERSECTIONS, findAdjacentPairs, TONGZHOU_SEGMENTS } from "../lib/topology";

async function getTencentRoute(fromLat: number, fromLng: number, toLat: number, toLng: number) {
  const { getDrivingRoute } = await import("../lib/tencent-map");
  return getDrivingRoute(fromLat, fromLng, toLat, toLng);
}

async function getBaiduRoute(fromLat: number, fromLng: number, toLat: number, toLng: number) {
  const { getBaiduDrivingRoute } = await import("../lib/baidu-map");
  return getBaiduDrivingRoute(fromLat, fromLng, toLat, toLng);
}

interface PolledRecord {
  location: string;
  source: string;
  flow_rate: number;
  speed_kmh: number;
  occupancy_pct: number;
  recorded_at: string;
}

async function main() {
  console.log("=== 真实 API 交通数据轮询 ===\n");

  const pairs = findAdjacentPairs(TONGZHOU_SEGMENTS);
  const now = new Date();
  const records: PolledRecord[] = [];

  const targets = pairs.slice(0, 10);
  let tencentOk = 0;
  let baiduOk = 0;
  let tencentFail = 0;
  let baiduFail = 0;

  for (const pair of targets) {
    const fromIx = TONGZHOU_INTERSECTIONS.find((ix) => ix.name === pair.intersectionA);
    const toIx = TONGZHOU_INTERSECTIONS.find((ix) => ix.name === pair.intersectionB);
    if (!fromIx || !toIx) continue;

    try {
      const tencent = await getTencentRoute(
        fromIx.latitude, fromIx.longitude,
        toIx.latitude, toIx.longitude,
      );
      const speedKmh = Math.round(Math.min(120, tencent.distanceMeters / Math.max(tencent.durationSeconds, 1) * 3.6));
      records.push({
        location: pair.intersectionA,
        source: "tencent_api",
        flow_rate: Math.round(3600 / Math.max(tencent.durationSeconds, 1) * 6),
        speed_kmh: speedKmh,
        occupancy_pct: Math.round(Math.max(0, Math.min(100, (1 - speedKmh / 80) * 100))),
        recorded_at: now.toISOString(),
      });
      tencentOk++;
      console.log(`  [Tencent] ${pair.intersectionA} → ${pair.intersectionB}: ${tencent.distanceMeters}m, ${tencent.durationSeconds}s`);
    } catch (err: any) {
      tencentFail++;
      console.log(`  [Tencent] ${pair.intersectionA} → ${pair.intersectionB}: FAIL (${err.message?.slice(0, 60)})`);
    }

    try {
      const baidu = await getBaiduRoute(
        fromIx.latitude, fromIx.longitude,
        toIx.latitude, toIx.longitude,
      );
      const speedKmh = Math.round(Math.min(120, baidu.distanceMeters / Math.max(baidu.durationSeconds, 1) * 3.6));
      records.push({
        location: pair.intersectionA,
        source: "baidu_api",
        flow_rate: Math.round(3600 / Math.max(baidu.durationSeconds, 1) * 6),
        speed_kmh: speedKmh,
        occupancy_pct: Math.round(Math.max(0, Math.min(100, (1 - speedKmh / 80) * 100))),
        recorded_at: now.toISOString(),
      });
      baiduOk++;
      console.log(`  [Baidu]   ${pair.intersectionA} → ${pair.intersectionB}: ${baidu.distanceMeters}m, ${baidu.durationSeconds}s`);
    } catch (err: any) {
      baiduFail++;
      console.log(`  [Baidu]   ${pair.intersectionA} → ${pair.intersectionB}: FAIL (${err.message?.slice(0, 60)})`);
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  if (records.length > 0) {
    const { error } = await supabaseAdmin.from("traffic_flow_data").insert(records);
    if (error) {
      console.error(`\n写入 Supabase 失败: ${error.message}`);
    } else {
      console.log(`\n成功写入 ${records.length} 条真实 API 数据`);
    }
  }

  console.log(`\n腾讯: ${tencentOk} 成功 / ${tencentFail} 失败`);
  console.log(`百度: ${baiduOk} 成功 / ${baiduFail} 失败`);
  console.log(`总计: ${records.length} 条记录`);
}

main().catch(console.error);
