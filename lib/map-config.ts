export type BasemapProvider = "maptiler" | "tianditu" | "osm";

export interface BasemapConfig {
  provider: BasemapProvider;
  styleUrl: string;
  attribution: string;
}

function getMaptilerKey(): string {
  return process.env.NEXT_PUBLIC_MAPTILER_KEY || "";
}

function getTiandituKey(): string {
  return process.env.NEXT_PUBLIC_TIANDITU_KEY || "";
}

export const MAPTILER_DARK_STYLE = (key: string): string =>
  `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${key}`;

export const TIANDITU_TILE_URL = (key: string): string =>
  `https://t{s}.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${key}`;

export const TIANDITU_ANNOTATION_URL = (key: string): string =>
  `https://t{s}.tianditu.gov.cn/cia_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=cia&STYLE=default&TILEMATRIXSET=w&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${key}`;

export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_CN_TILE_URL = "https://tile.openstreetmap.cn/{z}/{x}/{y}.png";

export const CARTO_DARK_TILE_URL =
  "https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";

export function resolveBasemapConfig(): BasemapConfig {
  const maptilerKey = getMaptilerKey();
  if (maptilerKey && maptilerKey.length > 5 && maptilerKey !== "get_your_own_key_from_maptiler.com") {
    return {
      provider: "maptiler",
      styleUrl: MAPTILER_DARK_STYLE(maptilerKey),
      attribution: '<a href="https://www.maptiler.com">MapTiler</a> | <a href="https://www.openstreetmap.org">OSM</a>',
    };
  }

  const tiandituKey = getTiandituKey();
  if (tiandituKey && tiandituKey.length > 5) {
    return { provider: "tianditu", styleUrl: "", attribution: "天地图 | 自然资源部" };
  }

  return {
    provider: "osm",
    styleUrl: "",
    attribution: '<a href="https://carto.com">CARTO</a> | <a href="https://www.openstreetmap.org">OSM</a>',
  };
}

export const TONGZHOU_CENTER: [number, number] = [116.6575, 39.9024];
export const DEFAULT_ZOOM = 13;
export const MIN_ZOOM = 10;
export const MAX_ZOOM = 18;
