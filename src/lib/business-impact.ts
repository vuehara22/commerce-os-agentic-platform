export interface ImpactAssumptions {
  monthlyRevenueAtRisk: number;
  recoveryRate: number;
  contributionMargin: number;
  monthlyManualHours: number;
  automationRate: number;
  hourlyLaborCost: number;
  implementationCost: number;
  monthlyOperatingCost: number;
}

export function calculateBusinessImpact(input: ImpactAssumptions) {
  const monthlyRevenueRecovered = input.monthlyRevenueAtRisk * (input.recoveryRate / 100);
  const monthlyCapacityHours = input.monthlyManualHours * (input.automationRate / 100);
  const monthlyCapacityValue = monthlyCapacityHours * input.hourlyLaborCost;
  const monthlyContribution = monthlyRevenueRecovered * (input.contributionMargin / 100);
  const netMonthlyContribution = monthlyContribution - input.monthlyOperatingCost;
  const paybackMonths = netMonthlyContribution > 0
    ? input.implementationCost / netMonthlyContribution
    : null;

  return {
    monthlyRevenueRecovered,
    monthlyCapacityHours,
    monthlyCapacityValue,
    monthlyContribution,
    netMonthlyContribution,
    paybackMonths,
  };
}
