export interface UnitEconomics {
  affectedVehicles: number;
  delayMinutes: number;
  estimatedCarbonKg: number;
  estimatedSavingsYuan: number;
  laborCostSavedYuan: number;
  fuelWastePreventedYuan: number;
  totalBenefitYuan: number;
  annualProjectionYuan: number;
  carbonTonsPerYear: number;
  laborHoursSavedPerYear: number;
}

import { parseDelayMinutes } from "@/lib/esg-calculator";

export function calculateUnitEconomics(report: {
  rootCause?: { length: number } | null;
  interventions: Array<{
    estimatedClearanceTime?: string;
    resourceAllocation?: Array<unknown> | null;
  }>;
}): UnitEconomics {
  const rootCauseCount = Math.max(1, report.rootCause?.length || 1);
  const affectedVehicles = rootCauseCount * 15;

  const intervention = report.interventions[0];
  const delayMinutes = parseDelayMinutes(intervention?.estimatedClearanceTime);
  const resourceCount = Math.max(1, intervention?.resourceAllocation?.length || 1);

  const rawCarbon = affectedVehicles * (delayMinutes / 60) * 0.8;
  const estimatedCarbonKg = Number.isFinite(rawCarbon) ? Number(rawCarbon.toFixed(2)) : 0;

  const rawSavings = affectedVehicles * (delayMinutes / 60) * 50 * 1.2;
  const estimatedSavingsYuan = Number.isFinite(rawSavings) ? Math.round(rawSavings / 100) * 100 : 0;

  const laborCostSavedYuan = Math.ceil(delayMinutes / 15) * 200 * resourceCount;

  const rawFuel = affectedVehicles * delayMinutes * 0.05 * 8;
  const fuelWastePreventedYuan = Number.isFinite(rawFuel) ? Math.round(rawFuel / 10) * 10 : 0;

  const totalBenefitYuan = estimatedSavingsYuan + laborCostSavedYuan + fuelWastePreventedYuan;
  const annualProjectionYuan = totalBenefitYuan * 10 * 365;
  const carbonTonsPerYear = Number(((estimatedCarbonKg * 10 * 365) / 1000).toFixed(2));
  const laborHoursSavedPerYear = Number(((Math.ceil(delayMinutes / 15) * 0.25 * resourceCount * 10 * 365)).toFixed(0));

  return {
    affectedVehicles,
    delayMinutes,
    estimatedCarbonKg,
    estimatedSavingsYuan,
    laborCostSavedYuan,
    fuelWastePreventedYuan,
    totalBenefitYuan,
    annualProjectionYuan,
    carbonTonsPerYear,
    laborHoursSavedPerYear,
  };
}
