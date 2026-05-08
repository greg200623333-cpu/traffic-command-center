import { TONGZHOU_ROADS, generateFlow, congestionIndex } from "../lib/mock-engine";

interface FlowRecord {
  location: string;
  flow_rate: number;
  speed_kmh: number;
  occupancy_pct: number;
  source: string;
  recorded_at: string;
}

async function main() {
  const now = new Date();
  const hour = parseInt(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Shanghai" }).format(now));

  const records: (FlowRecord & { lat: number; lng: number; congestion: number })[] = [];

  for (const ix of TONGZHOU_ROADS) {
    const isInbound = ix.lng > 116.665;
    const { flow, speed, occupancy } = generateFlow(hour, isInbound);
    const congestion = congestionIndex(speed, occupancy);

    records.push({
      location: ix.name, flow_rate: flow,
      speed_kmh: Math.round(speed * 10) / 10,
      occupancy_pct: Math.round(occupancy * 10) / 10,
      source: "simulator", recorded_at: now.toISOString(),
      lat: ix.lat, lng: ix.lng, congestion,
    });
  }

  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

  const { error } = await supabase.from("traffic_flow_data").insert(records.map((r) => ({
    location: r.location, flow_rate: r.flow_rate, speed_kmh: r.speed_kmh,
    occupancy_pct: r.occupancy_pct, source: "simulator", recorded_at: r.recorded_at,
  })));

  if (error) { console.error("❌ 写入 Supabase 失败:", error.message); }
  else { console.log(`✅ 成功向 Supabase 注入 ${records.length} 条态势数据 (触发 Realtime 广播)`); }

  console.log(`\n🕐 模拟时间: ${now.toLocaleString()}`);
  for (const r of records) {
    const icon = r.congestion >= 70 ? "🔴" : r.congestion >= 40 ? "🟡" : "🟢";
    console.log(`${icon} ${r.location.padEnd(28)} ${String(r.flow_rate).padStart(5)}  ${String(r.speed_kmh).padStart(5)}   ${String(r.occupancy_pct).padStart(5)}%  ${r.congestion}`);
  }
}

main().catch(console.error);
