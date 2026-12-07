"use client";

import { useState } from "react";
import { Calculator, Clock3, DollarSign, Info, RotateCcw, TrendingUp } from "lucide-react";
import { calculateBusinessImpact, type ImpactAssumptions } from "../lib/business-impact";
import styles from "./section.module.css";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

const fields = [
  { key: "monthlyRevenueAtRisk", label: "Monthly revenue at risk", unit: "USD / mo", max: 100_000_000 },
  { key: "recoveryRate", label: "Share of at-risk revenue recovered", unit: "%", max: 100 },
  { key: "contributionMargin", label: "Contribution margin on recovery", unit: "%", max: 100 },
  { key: "monthlyManualHours", label: "Manual work in scope", unit: "hrs / mo", max: 100_000 },
  { key: "automationRate", label: "Share of manual time recovered", unit: "%", max: 100 },
  { key: "hourlyLaborCost", label: "Loaded hourly labor cost", unit: "USD / hr", max: 10_000 },
  { key: "implementationCost", label: "One-time implementation cost", unit: "USD", max: 10_000_000 },
  { key: "monthlyOperatingCost", label: "Incremental operating cost", unit: "USD / mo", max: 1_000_000 },
] as const satisfies ReadonlyArray<{ key: keyof ImpactAssumptions; label: string; unit: string; max: number }>;

const scenarios = [
  { name: "Conservative", recoveryRate: 10, automationRate: 15 },
  { name: "Base case", recoveryRate: 25, automationRate: 35 },
  { name: "Upside", recoveryRate: 40, automationRate: 55 },
] as const;

type Scenario = (typeof scenarios)[number]["name"];

function initialAssumptions(revenueAtRisk: number): ImpactAssumptions {
  return {
    monthlyRevenueAtRisk: Math.round(revenueAtRisk),
    recoveryRate: 25,
    contributionMargin: 40,
    monthlyManualHours: 120,
    automationRate: 35,
    hourlyLaborCost: 55,
    implementationCost: 10_000,
    monthlyOperatingCost: 350,
  };
}

export function BusinessImpact({ revenueAtRisk }: { revenueAtRisk?: number }) {
  const baseline = initialAssumptions(revenueAtRisk ?? 28_000);
  const [inputs, setInputs] = useState<Partial<ImpactAssumptions>>(baseline);
  const [scenario, setScenario] = useState<Scenario | null>("Base case");
  const valid = fields.every(({ key, max }) => {
    const value = inputs[key];
    return value !== undefined && Number.isFinite(value) && value >= 0 && value <= max;
  });
  const results = valid ? calculateBusinessImpact(inputs as ImpactAssumptions) : null;

  return (
    <section className={styles.section} aria-labelledby="impact-heading">
      <header className={styles.pageHeader}>
        <h1 id="impact-heading">Business Impact</h1>
        <p>Estimate revenue recovery, operational capacity, and implementation payback using your assumptions.</p>
      </header>

      <div className={styles.calculatorGrid}>
        <div className={styles.panel}>
          <div className={styles.panelHeading}>
            <div className={styles.icon}><Calculator size={19} aria-hidden="true" /></div>
            <div>
              <h2>Scenario assumptions</h2>
              <p>{revenueAtRisk === undefined ? "Start with illustrative assumptions and enter your own." : "Start with the sandbox revenue-at-risk estimate and adjust the inputs."}</p>
            </div>
            <button
              type="button"
              className={styles.reset}
              onClick={() => {
                setInputs(baseline);
                setScenario("Base case");
              }}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
          </div>

          <div className={styles.scenarioGroup} role="group" aria-label="Scenario presets">
            {scenarios.map(({ name, recoveryRate, automationRate }) => (
              <button
                key={name}
                type="button"
                aria-pressed={scenario === name}
                onClick={() => {
                  setScenario(name);
                  setInputs((previous) => ({ ...previous, recoveryRate, automationRate }));
                }}
              >
                {name}
              </button>
            ))}
          </div>

          <div className={styles.fieldGrid}>
            {fields.map(({ key, label, unit, max }) => {
              const value = inputs[key];
              const invalid = value === undefined || !Number.isFinite(value) || value < 0 || value > max;
              return (
                <div className={styles.field} key={key}>
                  <label htmlFor={key}>{label}</label>
                  <div className={styles.inputWrapper}>
                    <input
                      id={key}
                      type="number"
                      min={0}
                      max={max}
                      step="any"
                      value={value ?? ""}
                      aria-invalid={invalid}
                      aria-describedby={invalid ? `${key}-unit ${key}-error` : `${key}-unit`}
                      onChange={({ currentTarget }) => {
                        const next = currentTarget.valueAsNumber;
                        setInputs((previous) => ({ ...previous, [key]: Number.isFinite(next) ? next : undefined }));
                        setScenario(null);
                      }}
                    />
                    <span id={`${key}-unit`}>{unit}</span>
                  </div>
                  {invalid && <span id={`${key}-error`} className={styles.fieldError}>Enter a value from 0 to {number.format(max)}.</span>}
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.resultStack} aria-live="polite" aria-atomic="true">
          <div className={styles.resultCard}>
            <div className={styles.icon}><DollarSign size={19} aria-hidden="true" /></div>
            <div>
              <h2>Monthly revenue recovery</h2>
              <strong>{results ? dollars.format(results.monthlyRevenueRecovered) : "—"}</strong>
              <p>{results ? `${dollars.format(results.monthlyContribution)} in contribution before operating costs` : "Complete the assumptions to calculate revenue recovery."}</p>
            </div>
          </div>
          <div className={styles.resultCard}>
            <div className={styles.icon}><Clock3 size={19} aria-hidden="true" /></div>
            <div>
              <h2>Monthly capacity recovered</h2>
              <strong>{results ? `${number.format(results.monthlyCapacityHours)} hours` : "—"}</strong>
              <p>{results ? `${dollars.format(results.monthlyCapacityValue)} in equivalent labor capacity` : "Complete the assumptions to calculate capacity."}</p>
            </div>
          </div>
          <div className={styles.resultCard}>
            <div className={styles.icon}><TrendingUp size={19} aria-hidden="true" /></div>
            <div>
              <h2>Implementation payback</h2>
              <strong>{!results ? "—" : results.paybackMonths === null ? "No payback" : results.paybackMonths > 0 && results.paybackMonths < 0.05 ? "< 0.1 months" : `${number.format(results.paybackMonths)} months`}</strong>
              <p>{results ? `${dollars.format(results.netMonthlyContribution)} monthly contribution after operating costs` : "Complete the assumptions to calculate payback."}</p>
            </div>
          </div>
        </div>
      </div>

      <aside className={styles.note}>
        <Info size={19} aria-hidden="true" />
        <div>
          <h2>How the estimate works</h2>
          <p>Revenue recovery multiplies revenue at risk by the assumed recovery rate. Payback divides implementation cost by positive monthly contribution after operating costs. The model reports labor capacity separately from cash flow. Results assume steady monthly performance and exclude taxes, ramp-up time, and one-off expenses beyond implementation.</p>
        </div>
      </aside>
    </section>
  );
}
