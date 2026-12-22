import { describe, it, expect } from "vitest";
import {
  analyze,
  normalizeMerchant,
  computeCompoundLoss,
} from "../analyzer";
import { SAMPLE_TRANSACTIONS } from "../sampleData";
import type { RawTransaction } from "../types";

function tx(date: string, description: string, amount: number): RawTransaction {
  return {
    id: `${date}-${description}`,
    date,
    description,
    amount,
    signedAmount: -amount,
    source: "csv",
  };
}

describe("normalizeMerchant", () => {
  it("strips store IDs, asterisks, prefixes and casing", () => {
    expect(normalizeMerchant("NETFLIX.COM #8841").normalizedKey).toBe("netflix");
    expect(normalizeMerchant("SPOTIFY P19283").normalizedKey).toBe("spotify");
    expect(normalizeMerchant("SQ *BLUE BOTTLE #1234").normalizedKey).toBe(
      "blue bottle",
    );
    expect(normalizeMerchant("PAYPAL *NETFLIX.COM").normalizedKey).toBe("netflix");
    expect(normalizeMerchant("AMZN*MKTPL*2K3J9").normalizedKey).toBe("amzn mktpl");
  });

  it("records the transform rule for transparency", () => {
    const r = normalizeMerchant("NETFLIX.COM #8841");
    expect(r.transformRule).toContain("stripped store/transaction IDs");
  });

  it("maps trial/pro plan words to the same merchant key", () => {
    expect(normalizeMerchant("PROCREATE APP TRIAL").normalizedKey).toBe(
      normalizeMerchant("PROCREATE APP").normalizedKey,
    );
    expect(normalizeMerchant("DESIGNFLOW PRO TRIAL").normalizedKey).toBe(
      normalizeMerchant("DESIGNFLOW PRO").normalizedKey,
    );
  });
});

describe("computeCompoundLoss", () => {
  it("computes exact FV of an annual stream", () => {
    // 100/yr at 10% for 5y = 100 * ((1.1^5 - 1)/0.1) = 610.51
    expect(computeCompoundLoss(100, 10, 5)).toBeCloseTo(610.51, 1);
  });
  it("handles 0% rate cleanly", () => {
    expect(computeCompoundLoss(100, 0, 5)).toBe(500);
  });
  it("handles 0 years", () => {
    expect(computeCompoundLoss(100, 10, 0)).toBe(0);
  });
});

describe("analyze — detectors", () => {
  it("detects SILENT_PRICE_HIKE with exact delta math", () => {
    const rows = [
      tx("2025-01-01", "STREAMCO", 10.0),
      tx("2025-02-01", "STREAMCO", 10.0),
      tx("2025-03-01", "STREAMCO", 12.5),
      tx("2025-04-01", "STREAMCO", 12.5),
      tx("2025-05-01", "STREAMCO", 15.0),
      tx("2025-06-01", "STREAMCO", 15.0),
    ];
    const res = analyze(rows);
    const hike = res.findings.find((f) => f.type === "SILENT_PRICE_HIKE");
    expect(hike).toBeDefined();
    expect(hike!.deltaAmount).toBeCloseTo(5.0, 2);
    expect(hike!.deltaPct).toBeCloseTo(50.0, 1);
    expect(hike!.extraAnnualCost).toBeCloseTo(60.0, 2); // $5 * 12
  });

  it("does not flag sub-2% drift as a hike", () => {
    const rows = [
      tx("2025-01-01", "DRIFTCORP", 10.0),
      tx("2025-02-01", "DRIFTCORP", 10.0),
      tx("2025-03-01", "DRIFTCORP", 10.1),
      tx("2025-04-01", "DRIFTCORP", 10.1),
      tx("2025-05-01", "DRIFTCORP", 10.15),
      tx("2025-06-01", "DRIFTCORP", 10.15),
    ];
    const res = analyze(rows);
    expect(res.findings.some((f) => f.type === "SILENT_PRICE_HIKE")).toBe(false);
  });

  it("detects DUPLICATE_CHARGE within a 3-day window", () => {
    const rows = [
      tx("2025-01-05", "GYMCO MEMBERSHIP", 49.0),
      tx("2025-02-05", "GYMCO MEMBERSHIP", 49.0),
      tx("2025-03-05", "GYMCO MEMBERSHIP", 49.0),
      tx("2025-03-06", "GYMCO MEMBERSHIP", 49.0), // duplicate 1 day later
      tx("2025-04-05", "GYMCO MEMBERSHIP", 49.0),
      tx("2025-05-05", "GYMCO MEMBERSHIP", 49.0),
    ];
    const res = analyze(rows);
    const dup = res.findings.find((f) => f.type === "DUPLICATE_CHARGE");
    expect(dup).toBeDefined();
    expect(dup!.potentialDoubleBilling).toBe(true);
  });

  it("does not flag identical charges 4+ days apart", () => {
    const rows = [
      tx("2025-01-05", "WEEKLY COFFEE", 4.0),
      tx("2025-01-12", "WEEKLY COFFEE", 4.0),
      tx("2025-01-19", "WEEKLY COFFEE", 4.0),
      tx("2025-01-26", "WEEKLY COFFEE", 4.0),
    ];
    const res = analyze(rows);
    expect(res.findings.some((f) => f.type === "DUPLICATE_CHARGE")).toBe(false);
  });

  it("detects TRIAL_TRAP ($0.99 -> $19.99)", () => {
    const rows = [
      tx("2025-01-10", "APPTITLE TRIAL", 0.99),
      tx("2025-02-10", "APPTITLE PRO", 19.99),
      tx("2025-03-10", "APPTITLE PRO", 19.99),
      tx("2025-04-10", "APPTITLE PRO", 19.99),
    ];
    const res = analyze(rows);
    const trap = res.findings.find((f) => f.type === "TRIAL_TRAP");
    expect(trap).toBeDefined();
    expect(trap!.annualizedCost).toBeCloseTo(19.99 * 12, 1);
  });
});

describe("analyze — sample statement recall", () => {
  const res = analyze(SAMPLE_TRANSACTIONS);

  it("catches every planted trap", () => {
    const hikes = res.findings.filter((f) => f.type === "SILENT_PRICE_HIKE");
    const hikeNames = hikes.map((f) => f.normalizedKey).sort();
    expect(hikeNames).toEqual(["clouddrive", "icloud storage", "netflix"]);

    const netflix = hikes.find((f) => f.normalizedKey === "netflix")!;
    expect(netflix.deltaPct).toBeCloseTo(63.7, 0);

    const dups = res.findings.filter((f) => f.type === "DUPLICATE_CHARGE");
    expect(dups.some((f) => f.normalizedKey === "apex fitness club")).toBe(true);

    const trials = res.findings.filter((f) => f.type === "TRIAL_TRAP");
    const trialNames = trials.map((f) => f.normalizedKey).sort();
    expect(trialNames).toEqual(["designflow", "procreate"]);

    // forgotten annual renewal surfaces as ACTIVE_RECURRING annual
    const annual = res.groups.find((g) => g.normalizedKey === "domainhost");
    expect(annual).toBeDefined();
    expect(annual!.cadence).toBe("annual");
    expect(annual!.annualizedCost).toBeCloseTo(119.88, 2);
  });

  it("produces zero false positives on coffee and groceries", () => {
    const leakTypes = new Set(["SILENT_PRICE_HIKE", "DUPLICATE_CHARGE", "TRIAL_TRAP"]);
    const leaks = res.findings.filter((f) => leakTypes.has(f.type));
    const bad = leaks.filter((f) =>
      ["starbucks", "trader joes"].includes(f.normalizedKey),
    );
    expect(bad).toEqual([]);
  });

  it("reports sane KPIs", () => {
    expect(res.kpis.transactionCount).toBe(68);
    expect(res.kpis.totalHikeCostPerYear).toBeGreaterThan(200);
    expect(res.kpis.totalDuplicateWaste).toBeGreaterThan(0);
    expect(res.kpis.totalTrialWaste).toBeGreaterThan(400);
    expect(res.monthlySeries.length).toBeGreaterThanOrEqual(12);
  });
});
