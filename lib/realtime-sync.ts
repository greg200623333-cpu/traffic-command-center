"use client";

import { useEffect, useRef } from "react";
import { supabasePublic } from "./supabaseClient";


export interface FlowUpdate {
  id: string;
  location: string;
  flow_rate: number;
  speed_kmh: number;
  occupancy_pct: number;
  recorded_at: string;
}

export function useTrafficFlowRealtime(onInsert: (record: FlowUpdate) => void) {
  const savedCallback = useRef(onInsert);
  useEffect(() => { savedCallback.current = onInsert; }, [onInsert]);

  useEffect(() => {
    const channel = supabasePublic
      .channel("traffic_flow_changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "traffic_flow_data" },
        (payload: { new: Record<string, unknown> }) => {
          const row = payload.new as Record<string, unknown>;
          savedCallback.current({
            id: row.id as string,
            location: row.location as string,
            flow_rate: row.flow_rate as number,
            speed_kmh: row.speed_kmh as number,
            occupancy_pct: row.occupancy_pct as number,
            recorded_at: row.recorded_at as string,
          });
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("[Realtime] Channel error, will auto-reconnect");
          setTimeout(() => { channel.subscribe(); }, 3000);
        }
      });

    return () => { supabasePublic.removeChannel(channel); };
  }, []);
}

export function useDiagnosticRealtime(onChange: () => void) {
  const savedCallback = useRef(onChange);
  useEffect(() => { savedCallback.current = onChange; }, [onChange]);

  useEffect(() => {
    const channel = supabasePublic
      .channel("traffic_diagnostics_count")
      .on("postgres_changes", { event: "*", schema: "public", table: "traffic_diagnostics" },
        () => savedCallback.current()
      )
      .subscribe();
    return () => { supabasePublic.removeChannel(channel); };
  }, []);
}
