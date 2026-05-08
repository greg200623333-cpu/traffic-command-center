// Generate 30 days of synthetic flow data for Prophet training
// Usage: node --env-file=.env.local --import tsx scripts/generate-flow-history.ts
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { TONGZHOU_INTERSECTIONS } from '../lib/topology';
import { generateFlow } from '../lib/mock-engine';

// Determine inbound direction: intersections west of 116.665 are inbound (heading east into city center)
function isInbound(lng: number): boolean {
  return lng < 116.665;
}

async function main() {
  const now = Date.now();
  const batch: any[] = [];
  let total = 0;

  for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
    const day = new Date(now - dayOffset * 86400000);
    for (let h = 0; h < 24; h++) {
      const localDate = new Date(day);
      localDate.setHours(h, 0, 0, 0);

      for (const ix of TONGZHOU_INTERSECTIONS) {
        const inbound = isInbound(ix.longitude);
        const { flow, speed, occupancy } = generateFlow(h, inbound);

        batch.push({
          location: ix.name, flow_rate: flow, speed_kmh: speed,
          occupancy_pct: occupancy, source: 'synthetic_30day',
          recorded_at: localDate.toISOString(),
        });
        total++;

        if (batch.length >= 500) {
          const { error } = await supabaseAdmin.from('traffic_flow_data').insert(batch);
          if (error) { console.error('Insert failed:', error); return; }
          console.log('  written ' + total + '/' + (31 * 24 * 10) + ' records...');
          batch.length = 0;
        }
      }
    }
  }
  if (batch.length > 0) await supabaseAdmin.from('traffic_flow_data').insert(batch);
  console.log('Complete: ' + total + ' records generated (31 days x 24h x 10 intersections)');
}

main();
