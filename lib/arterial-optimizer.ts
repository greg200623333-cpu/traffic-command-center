import { GreenWaveInput, GreenWaveOutput } from "./types";

export function optimizeGreenWave(input: GreenWaveInput): GreenWaveOutput {
  const { intersections, targetSpeedKmh, direction } = input;
  const n = intersections.length;
  if (n < 2) return { commonCycle: intersections[0]?.currentCycle ?? 90, optimizedOffsets: [0], bandwidthPct: 100, bandwidthMeters: 0 };

  const commonCycle = Math.max(1, Math.max(...intersections.map((ix) => ix.currentCycle)));
  const travelTimes = intersections.map((ix, i) => i < n - 1 ? ix.distanceToNext / (targetSpeedKmh / 3.6) : 0);
  const offsets: number[] = new Array(n).fill(0);

  if (direction === "inbound") {
    offsets[n - 1] = 0;
    for (let i = n - 2; i >= 0; i--) offsets[i] = (offsets[i + 1] + travelTimes[i]) % commonCycle;
  } else if (direction === "outbound") {
    offsets[0] = 0;
    for (let i = 1; i < n; i++) offsets[i] = (offsets[i - 1] + travelTimes[i - 1]) % commonCycle;
  } else {
    const ib: number[] = new Array(n).fill(0);
    const ob: number[] = new Array(n).fill(0);
    ib[n - 1] = 0; for (let i = n - 2; i >= 0; i--) ib[i] = (ib[i + 1] + travelTimes[i]) % commonCycle;
    ob[0] = 0; for (let i = 1; i < n; i++) ob[i] = (ob[i - 1] + travelTimes[i - 1]) % commonCycle;
    for (let i = 0; i < n; i++) offsets[i] = Math.round((ib[i] + ob[i]) / 2) % commonCycle;
  }

  const avgGreen = commonCycle * 0.35;
  const maxShift = Math.max(...travelTimes.slice(0, -1)) % commonCycle;
  const bandwidth = Math.max(0, avgGreen - maxShift);
  return {
    commonCycle: Math.round(commonCycle),
    optimizedOffsets: offsets.map(Math.round),
    bandwidthPct: Number(((bandwidth / commonCycle) * 100).toFixed(1)),
    bandwidthMeters: Math.round(bandwidth * (targetSpeedKmh / 3.6)),
  };
}
