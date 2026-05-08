import { ScenarioType, ScenarioConfig } from "./types";

const DEFAULTS: Record<ScenarioType, Omit<ScenarioConfig, "id">> = {
  peak_hour_morning: { scenarioType: "peak_hour_morning", cycleModifier: 1.25, splitModifier: 1.15, priorityLevel: 7, description: "早高峰（07:00-09:00）：延长周期、增大进城方向绿信比", configJson: { maxCycle: 180, autoTrigger: true } },
  peak_hour_evening: { scenarioType: "peak_hour_evening", cycleModifier: 1.20, splitModifier: 1.10, priorityLevel: 7, description: "晚高峰（17:00-19:00）：延长周期、增大出城方向绿信比", configJson: { maxCycle: 160, autoTrigger: true } },
  accident: { scenarioType: "accident", cycleModifier: 0.85, splitModifier: 1.50, priorityLevel: 10, description: "事故模式：上游分流、下游清空、事故方向相位锁定", configJson: { upstreamCycleReduction: 0.7, downstreamGreenExtension: 1.5 } },
  weather_adverse: { scenarioType: "weather_adverse", cycleModifier: 1.10, splitModifier: 1.00, priorityLevel: 6, description: "恶劣天气：增大全红清空时间、降低车速", configJson: { redClearExtension: 1.5, speedReductionPct: 20 } },
  vip_convoy: { scenarioType: "vip_convoy", cycleModifier: 1.00, splitModifier: 1.80, priorityLevel: 10, description: "特勤保障：沿路线锁定绿灯、上游分流", configJson: { convoyPhaseLock: true, upstreamDiversion: true } },
  ambulance_priority: { scenarioType: "ambulance_priority", cycleModifier: 1.00, splitModifier: 1.40, priorityLevel: 9, description: "救护车优先：绿灯延长/红灯早断", configJson: { greenExtensionMax: 20, redTruncationMax: 15 } },
};

export async function getScenarioConfig(type: ScenarioType): Promise<Omit<ScenarioConfig, "id">> {
  try {
    const { supabaseAdmin } = await import("./supabaseAdmin");
    const { data } = await supabaseAdmin.from("scenario_configs").select("*").eq("scenario_type", type).single();
    if (data) return { scenarioType: data.scenario_type, cycleModifier: data.cycle_modifier, splitModifier: data.split_modifier, priorityLevel: data.priority_level, description: data.description, configJson: data.config_json };
  } catch (err) {
    console.error("[ScenarioEngine] 场景配置加载失败，使用默认值:", err);
  }
  return DEFAULTS[type];
}

export function detectScenarioByTime(): ScenarioType[] {
  const h = new Date().getHours();
  const dow = new Date().getDay();
  const s: ScenarioType[] = [];
  if (dow >= 1 && dow <= 5) {
    if (h >= 7 && h < 9) s.push("peak_hour_morning");
    if (h >= 17 && h < 19) s.push("peak_hour_evening");
  }
  return s;
}

export function applyScenarioModifiers(cycle: number, greens: number[], scenario: Omit<ScenarioConfig, "id">) {
  return { adjustedCycle: Math.round(cycle * scenario.cycleModifier), adjustedGreens: greens.map((g) => Math.round(g * scenario.splitModifier)) };
}
