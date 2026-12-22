export type FindingType =
  | "SILENT_PRICE_HIKE"
  | "DUPLICATE_CHARGE"
  | "TRIAL_TRAP"
  | "ACTIVE_RECURRING";

export type Cadence =
  | "weekly"
  | "monthly"
  | "quarterly"
  | "annual"
  | "irregular";

export type FrictionLevel =
  | "Easy Click-to-Cancel"
  | "Multi-Step Portal"
  | "High Friction / Phone-Only Known Pattern";

export interface RawTransaction {
  id: string;
  /** ISO date string YYYY-MM-DD */
  date: string;
  /** Raw descriptor exactly as it appears on the statement */
  description: string;
  /** Absolute charge amount in statement currency units */
  amount: number;
  /** Signed amount: negative for credits/refunds */
  signedAmount: number;
  source: "csv" | "pdf" | "sample";
}

export interface NormalizedTransaction extends RawTransaction {
  normalizedKey: string;
  displayName: string;
  transformRule: string;
}

export interface ChargePoint {
  date: string;
  amount: number;
  rawDescription: string;
}

export interface RecurringGroup {
  normalizedKey: string;
  displayName: string;
  rawExamples: string[];
  transformRule: string;
  charges: ChargePoint[];
  cadence: Cadence;
  medianGapDays: number;
  gapVariance: number;
  confidence: number;
  /** Typical (median) charge amount used as the baseline */
  baselineAmount: number;
  /** Latest charge amount */
  latestAmount: number;
  /** Annualized cost of this merchant at its latest observed amount */
  annualizedCost: number;
  chargesPerYear: number;
}

export interface LeakFinding {
  id: string;
  type: FindingType;
  normalizedKey: string;
  displayName: string;
  rawDescriptor: string;
  cadence: Cadence;
  confidence: number;
  /** Annualized waste / cost associated with this finding */
  annualizedCost: number;
  /** For price hikes: exact dollar delta per cycle */
  deltaAmount?: number;
  /** For price hikes: exact percent increase vs baseline */
  deltaPct?: number;
  /** For price hikes: extra dollars paid per year due to the hike */
  extraAnnualCost?: number;
  /** Full charge history for transparency */
  chargeHistory: ChargePoint[];
  friction: FrictionLevel;
  frictionNote: string;
  /** True when the detector suspects a genuine double-billing */
  potentialDoubleBilling?: boolean;
  summary: string;
}

export interface NormalizationAuditEntry {
  rowIndex: number;
  field: string;
  rawValue: string;
  normalizedValue: string;
  rule: string;
}

export interface ParseResult {
  transactions: RawTransaction[];
  audit: NormalizationAuditEntry[];
  warnings: string[];
}

export interface MonthlyPoint {
  month: string; // YYYY-MM
  base: number;
  leak: number;
}

export interface AnalysisResult {
  groups: RecurringGroup[];
  findings: LeakFinding[];
  monthlySeries: MonthlyPoint[];
  kpis: {
    totalAnnualizedSubs: number;
    totalHikeCostPerYear: number;
    totalDuplicateWaste: number;
    totalTrialWaste: number;
    transactionCount: number;
    merchantCount: number;
  };
  audit: NormalizationAuditEntry[];
  warnings: string[];
}
