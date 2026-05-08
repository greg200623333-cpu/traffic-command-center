import { supabaseAdmin } from "./supabaseAdmin";

export async function queryIntersectionsInBbox(swLat: number, swLng: number, neLat: number, neLng: number) {
  try {
    const { data } = await supabaseAdmin.rpc("get_intersections_in_bbox", { sw_lng: swLng, sw_lat: swLat, ne_lng: neLng, ne_lat: neLat });
    return data;
  } catch {
    const { data } = await supabaseAdmin.from("intersections").select("*")
      .gte("latitude", swLat).lte("latitude", neLat)
      .gte("longitude", swLng).lte("longitude", neLng).limit(200);
    return data;
  }
}

export async function queryNearbyIntersections(lat: number, lng: number, radiusMeters: number) {
  try {
    const { data } = await supabaseAdmin.rpc("get_nearby_intersections", { center_lat: lat, center_lng: lng, radius_m: radiusMeters });
    return data;
  } catch {
    const delta = radiusMeters / 111000;
    const { data } = await supabaseAdmin.from("intersections").select("*")
      .gte("latitude", lat - delta).lte("latitude", lat + delta)
      .gte("longitude", lng - delta).lte("longitude", lng + delta).limit(50);
    return data;
  }
}
