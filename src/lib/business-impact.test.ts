import { describe, expect, it } from "vitest";
import { calculateBusinessImpact, type ImpactAssumptions } from "./business-impact";

const baseline: ImpactAssumptions = {
  monthlyRevenueAtRisk: 20_000,
  recoveryRate: 25,
  contributionMargin: 40,
  monthlyManualHours: 100,
  automationRate: 30,
  hourlyLaborCost: 50,
  implementationCost: 10_000,
  monthlyOperatingCost: 1_000,
};

describe("business impact calculations", () => {
  it("separates recovered revenue, contribution, labor capacity, and payback", () => {
    expect(calculateBusinessImpact(baseline)).toEqual({
      monthlyRevenueRecovered: 5_000,
      monthlyCapacityHours: 30,
      monthlyCapacityValue: 1_500,
      monthlyContribution: 2_000,
      netMonthlyContribution: 1_000,
      paybackMonths: 10,
    });
  });

  it("omits payback when monthly contribution after costs is zero or negative", () => {
    expect(calculateBusinessImpact({ ...baseline, monthlyOperatingCost: 2_000 }).paybackMonths).toBeNull();
    expect(calculateBusinessImpact({ ...baseline, recoveryRate: 0 }).paybackMonths).toBeNull();
  });
});
