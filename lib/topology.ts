
import type { Intersection } from "./types";

export const TONGZHOU_INTERSECTIONS: Omit<Intersection, "id">[] = [
  { name: "新华东街-中山大街",   latitude: 39.9024, longitude: 116.6575, roadClass: "arterial" },
  { name: "新华东街-玉桥中路",   latitude: 39.9010, longitude: 116.6620, roadClass: "arterial" },
  { name: "新华东街-运河大街",   latitude: 39.9000, longitude: 116.6670, roadClass: "arterial" },
  { name: "新华东街-滨河中路",   latitude: 39.8995, longitude: 116.6720, roadClass: "arterial" },
  { name: "中山大街-玉桥中路",   latitude: 39.8990, longitude: 116.6620, roadClass: "secondary" },
  { name: "中山大街-运河大街",   latitude: 39.8980, longitude: 116.6670, roadClass: "secondary" },
  { name: "运河大街-玉桥中路",   latitude: 39.8975, longitude: 116.6625, roadClass: "secondary" },
  { name: "运河大街-滨河中路",   latitude: 39.8970, longitude: 116.6710, roadClass: "secondary" },
  { name: "通胡大街-芙蓉西路",   latitude: 39.9060, longitude: 116.6650, roadClass: "arterial" },
  { name: "通胡大街-东六环辅路", latitude: 39.9055, longitude: 116.6800, roadClass: "arterial" },
];

export interface RoadSegmentDef {
  fromName: string;
  toName: string;
  distanceMeters: number;
  lanes: number;
  speedLimitKmh: number;
  name: string;
}

export const TONGZHOU_SEGMENTS: RoadSegmentDef[] = [
  { fromName: "新华东街-中山大街", toName: "新华东街-玉桥中路", distanceMeters: 520, lanes: 6, speedLimitKmh: 60, name: "新华东街(中山→玉桥)" },
  { fromName: "新华东街-玉桥中路", toName: "新华东街-中山大街", distanceMeters: 520, lanes: 6, speedLimitKmh: 60, name: "新华东街(玉桥→中山)" },
  { fromName: "新华东街-玉桥中路", toName: "新华东街-运河大街", distanceMeters: 480, lanes: 6, speedLimitKmh: 60, name: "新华东街(玉桥→运河)" },
  { fromName: "新华东街-运河大街", toName: "新华东街-玉桥中路", distanceMeters: 480, lanes: 6, speedLimitKmh: 60, name: "新华东街(运河→玉桥)" },
  { fromName: "新华东街-运河大街", toName: "新华东街-滨河中路", distanceMeters: 550, lanes: 4, speedLimitKmh: 60, name: "新华东街(运河→滨河)" },
  { fromName: "新华东街-滨河中路", toName: "新华东街-运河大街", distanceMeters: 550, lanes: 4, speedLimitKmh: 60, name: "新华东街(滨河→运河)" },

  { fromName: "新华东街-中山大街", toName: "中山大街-玉桥中路", distanceMeters: 380, lanes: 4, speedLimitKmh: 50, name: "中山大街(新华→玉桥)" },
  { fromName: "中山大街-玉桥中路", toName: "新华东街-中山大街", distanceMeters: 380, lanes: 4, speedLimitKmh: 50, name: "中山大街(玉桥→新华)" },
  { fromName: "中山大街-玉桥中路", toName: "中山大街-运河大街", distanceMeters: 460, lanes: 4, speedLimitKmh: 50, name: "中山大街(玉桥→运河)" },
  { fromName: "中山大街-运河大街", toName: "中山大街-玉桥中路", distanceMeters: 460, lanes: 4, speedLimitKmh: 50, name: "中山大街(运河→玉桥)" },

  { fromName: "中山大街-运河大街", toName: "运河大街-玉桥中路", distanceMeters: 420, lanes: 4, speedLimitKmh: 50, name: "运河大街(运河→玉桥)" },
  { fromName: "运河大街-玉桥中路", toName: "中山大街-运河大街", distanceMeters: 420, lanes: 4, speedLimitKmh: 50, name: "运河大街(玉桥→运河)" },
  { fromName: "运河大街-玉桥中路", toName: "运河大街-滨河中路", distanceMeters: 570, lanes: 2, speedLimitKmh: 40, name: "运河大街(玉桥→滨河)" },
  { fromName: "运河大街-滨河中路", toName: "运河大街-玉桥中路", distanceMeters: 570, lanes: 2, speedLimitKmh: 40, name: "运河大街(滨河→玉桥)" },

  { fromName: "中山大街-玉桥中路", toName: "新华东街-玉桥中路", distanceMeters: 350, lanes: 4, speedLimitKmh: 50, name: "玉桥中路(中山→新华)" },
  { fromName: "新华东街-玉桥中路", toName: "中山大街-玉桥中路", distanceMeters: 350, lanes: 4, speedLimitKmh: 50, name: "玉桥中路(新华→中山)" },
  { fromName: "新华东街-玉桥中路", toName: "运河大街-玉桥中路", distanceMeters: 400, lanes: 4, speedLimitKmh: 50, name: "玉桥中路(新华→运河)" },
  { fromName: "运河大街-玉桥中路", toName: "新华东街-玉桥中路", distanceMeters: 400, lanes: 4, speedLimitKmh: 50, name: "玉桥中路(运河→新华)" },

  { fromName: "通胡大街-芙蓉西路", toName: "通胡大街-东六环辅路", distanceMeters: 650, lanes: 6, speedLimitKmh: 60, name: "通胡大街(芙蓉→东六环)" },
  { fromName: "通胡大街-东六环辅路", toName: "通胡大街-芙蓉西路", distanceMeters: 650, lanes: 6, speedLimitKmh: 60, name: "通胡大街(东六环→芙蓉)" },
];

export function buildAdjacencyMatrix(
  intersections: Omit<Intersection, "id">[],
  segments: RoadSegmentDef[]
): number[][] {
  const n = intersections.length;
  const nameToIdx = new Map(intersections.map((ix, i) => [ix.name, i]));
  const matrix: number[][] = Array.from({ length: n }, () => new Array(n).fill(Infinity));
  for (let i = 0; i < n; i++) matrix[i][i] = 0;

  for (const seg of segments) {
    const fi = nameToIdx.get(seg.fromName);
    const ti = nameToIdx.get(seg.toName);
    if (fi !== undefined && ti !== undefined) {
      matrix[fi][ti] = Math.min(matrix[fi][ti], seg.distanceMeters);
    }
  }
  return matrix;
}

export const ADJACENCY_MATRIX = buildAdjacencyMatrix(TONGZHOU_INTERSECTIONS, TONGZHOU_SEGMENTS);


export interface VerifiedTravelEdge {
  fromName: string;
  toName: string;
  distanceMeters: number;
  travelTimeSeconds: number;
  speedLimitKmh: number;
}

export const ARTERIAL_TRAVEL_EDGES: VerifiedTravelEdge[] = [
  {
    fromName: "新华东街-中山大街", toName: "新华东街-玉桥中路",
    distanceMeters: 1251, travelTimeSeconds: 5, speedLimitKmh: 60,
  },
  {
    fromName: "新华东街-玉桥中路", toName: "新华东街-运河大街",
    distanceMeters: 739, travelTimeSeconds: 3, speedLimitKmh: 60,
  },
  {
    fromName: "新华东街-运河大街", toName: "新华东街-滨河中路",
    distanceMeters: 1675, travelTimeSeconds: 5, speedLimitKmh: 60,
  },
];

export interface AdjacentPair {
  intersectionA: string;
  intersectionB: string;
  segmentName: string;
  distanceMeters: number;
  travelTimeSeconds: number;
}

const _tencentMap = new Map(
  ARTERIAL_TRAVEL_EDGES.map((e) => [`${e.fromName}->${e.toName}`, e])
);

export function findAdjacentPairs(segments: RoadSegmentDef[]): AdjacentPair[] {
  const seen = new Set<string>();
  const pairs: AdjacentPair[] = [];
  for (const seg of segments) {
    const key = `${seg.fromName}->${seg.toName}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const verified = _tencentMap.get(key);
    const distanceMeters = verified?.distanceMeters ?? seg.distanceMeters;
    const travelTimeSeconds = verified?.travelTimeSeconds
      ?? Math.round(seg.distanceMeters / (seg.speedLimitKmh / 3.6));

    pairs.push({
      intersectionA: seg.fromName,
      intersectionB: seg.toName,
      segmentName: seg.name,
      distanceMeters,
      travelTimeSeconds,
    });
  }
  return pairs;
}

export function getIntersectionDegree(intersectionName: string, segments: RoadSegmentDef[]): number {
  return segments.filter((s) => s.fromName === intersectionName || s.toName === intersectionName).length;
}

export function findByName(name: string): (typeof TONGZHOU_INTERSECTIONS)[number] | undefined {
  return TONGZHOU_INTERSECTIONS.find((ix) => ix.name === name);
}
