export interface RoadDefinition {
  name: string;
  lat: number;
  lng: number;
  isArterial: boolean;
}

export const TONGZHOU_ROADS: RoadDefinition[] = [
  { name: "新华东街-中山大街", lat: 39.9024, lng: 116.6575, isArterial: true },
  { name: "新华东街-玉桥中路", lat: 39.9010, lng: 116.6620, isArterial: true },
  { name: "新华东街-运河大街", lat: 39.9000, lng: 116.6670, isArterial: true },
  { name: "新华东街-滨河中路", lat: 39.8995, lng: 116.6720, isArterial: true },
  { name: "中山大街-玉桥中路", lat: 39.8990, lng: 116.6620, isArterial: false },
  { name: "中山大街-运河大街", lat: 39.8980, lng: 116.6670, isArterial: false },
  { name: "运河大街-玉桥中路", lat: 39.8975, lng: 116.6625, isArterial: false },
  { name: "运河大街-滨河中路", lat: 39.8970, lng: 116.6710, isArterial: false },
  { name: "通胡大街-芙蓉西路", lat: 39.9060, lng: 116.6650, isArterial: true },
  { name: "通胡大街-东六环辅路", lat: 39.9055, lng: 116.6800, isArterial: true },
];

export interface FlowSample {
  flow: number;
  speed: number;
  occupancy: number;
}

export function generateFlow(hour: number, isInbound: boolean): FlowSample {
  const isMorningPeak = hour >= 7 && hour <= 9;
  const isEveningPeak = hour >= 17 && hour <= 19;
  const isPeak = isMorningPeak || isEveningPeak;
  const isPeakDir = (isMorningPeak && isInbound) || (isEveningPeak && !isInbound);

  if (isPeak && isPeakDir) {
    return { flow: 1400 + Math.round(Math.random() * 300), speed: 8 + Math.random() * 12, occupancy: 60 + Math.random() * 35 };
  } else if (isPeak && !isPeakDir) {
    return { flow: 600 + Math.round(Math.random() * 200), speed: 25 + Math.random() * 15, occupancy: 20 + Math.random() * 25 };
  } else {
    return { flow: 300 + Math.round(Math.random() * 300), speed: 35 + Math.random() * 20, occupancy: 5 + Math.random() * 20 };
  }
}

import { calcCongestionIndex } from "./estimators";

export function congestionIndex(speed: number, occupancy: number): number {
  return calcCongestionIndex(speed, occupancy);
}
