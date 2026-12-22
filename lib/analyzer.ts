import type {
  AnalysisResult,
  Cadence,
  ChargePoint,
  FrictionLevel,
  LeakFinding,
  MonthlyPoint,
  NormalizedTransaction,
  RawTransaction,
  RecurringGroup,
} from "./types";

/* ------------------------------ normalization ----------------------------- */

const PROCESSOR_PREFIXES = [
  /^pos\b[\s*:-]*/i,
  /^sq\b[\s*:-]*/i,
  /^paypal\b[\s*:-]*/i,
  /^pp\b[\s*:-]*/i,
  /^tst\b[\s*:-]*/i,
  /^sp\b[\s*:-]*/i,
  /^ck\b[\s*:-]*/i,
  /^viator\b[\s*:-]*/i,
];

const KNOWN_SUFFIX = /\b(com|net|io|co|app|inc|llc|ltd|corp)\b\.?/gi;

export interface MerchantNormalization {
  normalizedKey: string;
  displayName: string;
  transformRule: string;
}

/**
 * Deterministic merchant normalizer.
 * Strips processor prefixes, store/transaction IDs, URLs, phone numbers,
 * asterisks and casing — every transformation is recorded in `transformRule`.
 */
const PLAN_WORDS = new Set([
  "trial", "pro", "plus", "premium", "basic", "standard",
  "monthly", "annual", "yearly", "membership", "plan",
]);

export function normalizeMerchant(raw: string): MerchantNormalization {
  const rules: string[] = [];
  let s = raw.trim();
  if (!s) return { normalizedKey: "unknown", displayName: "Unknown", transformRule: "empty descriptor" };

  // URLs
  const beforeUrl = s;
  s = s.replace(/https?:\/\/\S+|www\.\S+/gi, " ");
  if (s !== beforeUrl) rules.push("removed URL");

  // Processor prefixes (POS *, SQ *, PAYPAL *, TST*, SP ...)
  for (const re of PROCESSOR_PREFIXES) {
    const next = s.replace(re, "");
    if (next !== s) {
      s = next;
      rules.push(`stripped processor prefix "${re.source}"`);
      break;
    }
  }

  // Asterisks used as separators
  const beforeStar = s;
  s = s.replace(/\*/g, " ");
  if (s !== beforeStar) rules.push("removed asterisks");

  // Phone numbers
  const beforePhone = s;
  s = s.replace(/\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, " ");
  if (s !== beforePhone) rules.push("removed phone number");

  // Store / transaction IDs: #1234, trailing alphanumeric IDs like P19283, long digit runs
  const beforeIds = s;
  s = s
    .replace(/#\s*\d+/g, " ")
    .replace(/\b[A-Z]{0,2}\d{4,}\b/g, " ")
    .replace(/\b\d{5,}\b/g, " ");
  if (s !== beforeIds) rules.push("stripped store/transaction IDs");

  // Punctuation -> spaces, collapse
  const cleaned = s.replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

  // Tokens that look like transaction IDs: >=2 digits inside an alphanumeric token
  const isIdToken = (t: string) => {
    const digits = (t.match(/\d/g) ?? []).length;
    return t.length >= 4 && digits >= 2;
  };

  // Drop generic plan/trial words for the key only
  const keyTokens = cleaned
    .split(" ")
    .map((t) => t.toLowerCase().replace(KNOWN_SUFFIX, "").trim())
    .filter((t) => t && !PLAN_WORDS.has(t) && !isIdToken(t));
  const normalizedKey = keyTokens.join(" ") || "unknown";

  // Display name: title-case cleaned descriptor minus TLD-ish, plan and ID tokens
  const displayTokens = cleaned
    .split(" ")
    .filter(
      (t) =>
        !isIdToken(t) &&
        !/^(com|net|io|co)$/.test(t.toLowerCase()) &&
        !PLAN_WORDS.has(t.toLowerCase()),
    )
    .map((t) => (t.length <= 3 && /[A-Z]{2,}/.test(t) ? t : t[0].toUpperCase() + t.slice(1).toLowerCase()));
  const displayName = displayTokens.join(" ").trim() || raw.trim();

  return {
    normalizedKey,
    displayName,
    transformRule: rules.length ? rules.join("; ") : "no transforms needed",
  };
}

/* --------------------------------- cadence --------------------------------- */

const CADENCE_RANGES: { cadence: Cadence; min: number; max: number; perYear: number }[] = [
  { cadence: "weekly", min: 5, max: 9, perYear: 52 },
  { cadence: "monthly", min: 25, max: 35, perYear: 12 },
  { cadence: "quarterly", min: 82, max: 100, perYear: 4 },
  { cadence: "annual", min: 340, max: 390, perYear: 1 },
];

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function variance(nums: number[]): number {
  if (nums.length < 2) return 0;
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  return nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
}

export function chargesPerYearFor(cadence: Cadence): number {
  return CADENCE_RANGES.find((c) => c.cadence === cadence)?.perYear ?? 0;
}

export function detectCadence(charges: ChargePoint[]): {
  cadence: Cadence;
  medianGapDays: number;
  gapVariance: number;
  confidence: number;
} {
  const sorted = [...charges].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) {
    return { cadence: "irregular", medianGapDays: 0, gapVariance: 0, confidence: 0 };
  }
  const gaps = sorted.slice(1).map((c, i) => daysBetween(sorted[i].date, c.date));
  const med = median(gaps);
  const v = variance(gaps);

  // Irregular if gaps vary wildly (coefficient of variation > 0.6)
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (mean > 0 && Math.sqrt(v) / mean > 0.6) {
    return { cadence: "irregular", medianGapDays: med, gapVariance: v, confidence: 0 };
  }

  const match = CADENCE_RANGES.find((r) => med >= r.min && med <= r.max);
  if (!match) {
    return { cadence: "irregular", medianGapDays: med, gapVariance: v, confidence: 0 };
  }
  // Weekly/monthly/quarterly need >=3 observations; annual is credible with 2
  if (match.cadence !== "annual" && sorted.length < 3) {
    return { cadence: "irregular", medianGapDays: med, gapVariance: v, confidence: 0 };
  }

  // Confidence: rewards more observations and low variance, capped at 99
  const confidence = Math.max(
    0,
    Math.min(99, Math.round(45 + 9 * sorted.length - Math.min(v, 60))),
  );
  return { cadence: match.cadence, medianGapDays: med, gapVariance: v, confidence };
}

/* ------------------------------ friction model ---------------------------- */

const HIGH_FRICTION = [
  "fitness", "gym", "club", "crossfit", "martial", "yoga",
  "cable", "internet", "wireless", "telecom", "mobile", "phone",
  "insurance", "mortgage", "loan", "bank", "utility", "utilities",
  "alarm", "security system", "pest", "cleaning",
];
const MULTI_STEP = [
  "amazon", "prime", "app", "software", "cloud", "storage", "design",
  "procreate", "adobe", "microsoft", "google", "apple", "itunes",
  "netflix", "spotify", "hulu", "disney", "shop", "store", "market",
];

export function estimateFriction(displayName: string, normalizedKey: string): {
  friction: FrictionLevel;
  note: string;
} {
  const hay = `${displayName} ${normalizedKey}`.toLowerCase();
  if (HIGH_FRICTION.some((k) => hay.includes(k))) {
    return {
      friction: "High Friction / Phone-Only Known Pattern",
      note: "Merchants in this category (gyms, telecom, insurance, utilities) are known to route cancellations through retention flows, portals, or phone-only channels. Expect friction; push for written confirmation.",
    };
  }
  if (MULTI_STEP.some((k) => hay.includes(k))) {
    return {
      friction: "Multi-Step Portal",
      note: "Cancellation typically requires logging into a web portal, navigating plan/billing menus, and confirming — doable but multi-step. Screenshot each step for your records.",
    };
  }
  return {
    friction: "Easy Click-to-Cancel",
    note: "Based on merchant category heuristics, this subscription is expected to support self-serve cancellation. Still request written confirmation of the cancellation date.",
  };
}

/* ------------------------------ compound math ----------------------------- */

/** FV of an annual amount PMT growing at rate r over n years. Handles r = 0. */
export function computeCompoundLoss(
  annualAmount: number,
  annualRatePct: number,
  years: number,
): number {
  const r = annualRatePct / 100;
  const n = Math.max(0, Math.round(years));
  if (n === 0) return 0;
  if (r === 0) return annualAmount * n;
  return annualAmount * (((1 + r) ** n - 1) / r);
}

/* --------------------------------- analyze -------------------------------- */

const HIKE_THRESHOLD = 1.02; // >2% above baseline
const TRIAL_MAX = 2.5;
const TRIAL_MULTIPLIER = 5;
const TRIAL_WINDOW_DAYS = 35;
const DUP_WINDOW_DAYS = 3;

interface MerchantAgg {
  normalizedKey: string;
  displayName: string;
  rawExamples: string[];
  transformRule: string;
  charges: ChargePoint[];
  cadence: Cadence;
  medianGapDays: number;
  gapVariance: number;
  confidence: number;
  chargesPerYear: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function analyze(raw: RawTransaction[]): AnalysisResult {
  const audit: AnalysisResult["audit"] = [];
  const warnings: string[] = [];

  // 1. Normalize every transaction
  const normalized: NormalizedTransaction[] = raw.map((t) => {
    const n = normalizeMerchant(t.description);
    audit.push({
      rowIndex: 0,
      field: "description",
      rawValue: t.description,
      normalizedValue: n.normalizedKey,
      rule: n.transformRule,
    });
    return { ...t, ...n };
  });

  // Only charges (money out) participate — credits/payments/refunds excluded
  const charges = normalized.filter((t) => t.amount > 0 && t.signedAmount < 0);

  // 2. Group by normalized merchant key
  const groupsMap = new Map<string, NormalizedTransaction[]>();
  for (const t of charges) {
    const arr = groupsMap.get(t.normalizedKey) ?? [];
    arr.push(t);
    groupsMap.set(t.normalizedKey, arr);
  }

  // 3. Build merchant aggregates for every merchant with >=2 charges
  const aggs: MerchantAgg[] = [];
  for (const [key, txns] of groupsMap) {
    if (txns.length < 2) continue;
    const sorted = [...txns].sort((a, b) => a.date.localeCompare(b.date));
    const chargePoints: ChargePoint[] = sorted.map((t) => ({
      date: t.date,
      amount: t.amount,
      rawDescription: t.description,
    }));
    const { cadence, medianGapDays, gapVariance, confidence } =
      detectCadence(chargePoints);
    const chargesPerYear =
      cadence !== "irregular"
        ? chargesPerYearFor(cadence)
        : medianGapDays > 0
          ? Math.round(365 / medianGapDays)
          : 0;
    aggs.push({
      normalizedKey: key,
      displayName: sorted[0].displayName,
      rawExamples: [...new Set(sorted.map((t) => t.description))].slice(0, 4),
      transformRule: sorted[0].transformRule,
      charges: chargePoints,
      cadence,
      medianGapDays,
      gapVariance,
      confidence,
      chargesPerYear,
    });
  }

  // Recurring groups = aggregates with a confident cadence
  const groups: RecurringGroup[] = aggs
    .filter((a) => a.cadence !== "irregular" && a.confidence >= 40)
    .map((a) => ({
      normalizedKey: a.normalizedKey,
      displayName: a.displayName,
      rawExamples: a.rawExamples,
      transformRule: a.transformRule,
      charges: a.charges,
      cadence: a.cadence,
      medianGapDays: a.medianGapDays,
      gapVariance: a.gapVariance,
      confidence: a.confidence,
      baselineAmount: a.charges[0].amount,
      latestAmount: a.charges[a.charges.length - 1].amount,
      annualizedCost: round2(
        a.charges[a.charges.length - 1].amount * a.chargesPerYear,
      ),
      chargesPerYear: a.chargesPerYear,
    }));
  groups.sort((a, b) => b.annualizedCost - a.annualizedCost);

  // 4. Forensic detectors
  const findings: LeakFinding[] = [];
  const trialKeys = new Set<string>();

  // --- TRIAL_TRAP (run first so trial merchants are excluded from hike detector)
  for (const g of aggs) {
    if (g.charges.length < 3) continue;
    const pts = g.charges;
    for (let i = 0; i < pts.length; i++) {
      const small = pts[i];
      if (small.amount <= 0 || small.amount > TRIAL_MAX) continue;
      const follow = pts.find(
        (p, j) =>
          j > i &&
          daysBetween(small.date, p.date) <= TRIAL_WINDOW_DAYS &&
          p.amount >= small.amount * TRIAL_MULTIPLIER,
      );
      if (!follow) continue;
      trialKeys.add(g.normalizedKey);
      const { friction, note } = estimateFriction(g.displayName, g.normalizedKey);
      findings.push({
        id: `TRIAL_TRAP-${g.normalizedKey}`,
        type: "TRIAL_TRAP",
        normalizedKey: g.normalizedKey,
        displayName: g.displayName,
        rawDescriptor: g.rawExamples[0] ?? "",
        cadence: g.cadence,
        confidence: g.confidence,
        annualizedCost: round2(follow.amount * g.chargesPerYear),
        chargeHistory: pts,
        friction,
        frictionNote: note,
        summary: `Trial/verification charge of $${small.amount.toFixed(2)} on ${small.date} was followed by a recurring charge of $${follow.amount.toFixed(2)} on ${follow.date} — ${round2((follow.amount / small.amount))}x larger, now billing ~$${round2(follow.amount * g.chargesPerYear)}/yr.`,
      });
      break; // one trial-trap finding per merchant
    }
  }

  // --- SILENT_PRICE_HIKE
  for (const g of groups) {
    if (trialKeys.has(g.normalizedKey)) continue;
    if (g.charges.length < 3) continue;
    if (g.baselineAmount <= TRIAL_MAX) continue; // verification-style baseline, not a real price
    const first = g.charges[0];
    const last = g.charges[g.charges.length - 1];
    const delta = last.amount - first.amount;
    if (last.amount <= first.amount * HIKE_THRESHOLD) continue;

    const deltaPct = (delta / first.amount) * 100;
    const extraAnnualCost = delta * g.chargesPerYear;
    const { friction, note } = estimateFriction(g.displayName, g.normalizedKey);
    findings.push({
      id: `SILENT_PRICE_HIKE-${g.normalizedKey}`,
      type: "SILENT_PRICE_HIKE",
      normalizedKey: g.normalizedKey,
      displayName: g.displayName,
      rawDescriptor: g.rawExamples[0] ?? "",
      cadence: g.cadence,
      confidence: g.confidence,
      annualizedCost: round2(extraAnnualCost),
      deltaAmount: round2(delta),
      deltaPct: round2(deltaPct),
      extraAnnualCost: round2(extraAnnualCost),
      chargeHistory: g.charges,
      friction,
      frictionNote: note,
      summary: `Price rose from $${first.amount.toFixed(2)} (${first.date}) to $${last.amount.toFixed(2)} (${last.date}) — +${deltaPct.toFixed(1)}% with no plan change. Costs an extra ~$${round2(extraAnnualCost)}/yr versus your original baseline.`,
    });
  }

  // --- DUPLICATE_CHARGE (runs on ALL merchant aggregates, recurring or not)
  for (const g of aggs) {
    const pts = g.charges;
    const used = new Set<number>();
    let dupEvents = 0;
    let dupWasteTotal = 0;
    for (let i = 0; i < pts.length; i++) {
      if (used.has(i)) continue;
      for (let j = i + 1; j < pts.length; j++) {
        if (used.has(j)) continue;
        if (daysBetween(pts[i].date, pts[j].date) > DUP_WINDOW_DAYS) break;
        if (Math.abs(pts[i].amount - pts[j].amount) < 0.005) {
          used.add(j);
          dupEvents++;
          dupWasteTotal += pts[j].amount;
          break;
        }
      }
    }
    if (dupEvents === 0) continue;
    const spanDays = Math.max(
      1,
      daysBetween(pts[0].date, pts[pts.length - 1].date) + 1,
    );
    const annualizedWaste = (dupWasteTotal * 365) / spanDays;
    const { friction, note } = estimateFriction(g.displayName, g.normalizedKey);
    findings.push({
      id: `DUPLICATE_CHARGE-${g.normalizedKey}`,
      type: "DUPLICATE_CHARGE",
      normalizedKey: g.normalizedKey,
      displayName: g.displayName,
      rawDescriptor: g.rawExamples[0] ?? "",
      cadence: g.cadence,
      confidence: g.confidence,
      annualizedCost: round2(annualizedWaste),
      chargeHistory: pts,
      friction,
      frictionNote: note,
      potentialDoubleBilling: true,
      summary: `${dupEvents} identical charge(s) of the same amount within ${DUP_WINDOW_DAYS} days detected — potential double-billing. Observed waste $${round2(dupWasteTotal)} over ${spanDays} days (~$${round2(annualizedWaste)}/yr at this rate).`,
    });
  }

  // --- ACTIVE_RECURRING (every recurring merchant)
  for (const g of groups) {
    const { friction, note } = estimateFriction(g.displayName, g.normalizedKey);
    findings.push({
      id: `ACTIVE_RECURRING-${g.normalizedKey}`,
      type: "ACTIVE_RECURRING",
      normalizedKey: g.normalizedKey,
      displayName: g.displayName,
      rawDescriptor: g.rawExamples[0] ?? "",
      cadence: g.cadence,
      confidence: g.confidence,
      annualizedCost: g.annualizedCost,
      chargeHistory: g.charges,
      friction,
      frictionNote: note,
      summary: `Active ${g.cadence} subscription — ${g.charges.length} observed charges, ~$${g.annualizedCost}/yr annualized at latest amount ($${g.latestAmount.toFixed(2)} × ${g.chargesPerYear}/yr).`,
    });
  }

  const typeOrder: Record<string, number> = {
    SILENT_PRICE_HIKE: 0,
    DUPLICATE_CHARGE: 1,
    TRIAL_TRAP: 2,
    ACTIVE_RECURRING: 3,
  };
  findings.sort(
    (a, b) => typeOrder[a.type] - typeOrder[b.type] || b.annualizedCost - a.annualizedCost,
  );

  // 5. Monthly series: base recurring vs leak
  const leakCharges = new Map<string, number>(); // key: "merchantKey|date|amount" -> leak amount
  const addLeak = (key: string, amt: number) =>
    leakCharges.set(key, (leakCharges.get(key) ?? 0) + amt);

  for (const g of groups) {
    // hike leaks: charges above baseline
    for (const c of g.charges) {
      if (!trialKeys.has(g.normalizedKey) && g.baselineAmount > TRIAL_MAX) {
        const over = c.amount - g.baselineAmount;
        if (over > 0.005) {
          // Only count as leak if this charge is part of an actual hike (>2% above earliest)
          const first = g.charges[0];
          const last = g.charges[g.charges.length - 1];
          if (last.amount > first.amount * HIKE_THRESHOLD) {
            addLeak(`${g.normalizedKey}|${c.date}|${c.amount}`, over);
          }
        }
      }
    }
    // trial trap leaks: post-trial charges bill full amount as leak
    if (trialKeys.has(g.normalizedKey)) {
      const pts = g.charges;
      for (let i = 0; i < pts.length; i++) {
        if (pts[i].amount <= TRIAL_MAX) continue;
        const priorTrial = pts.some(
          (p, j) => j < i && p.amount <= TRIAL_MAX && p.amount > 0 &&
            daysBetween(p.date, pts[i].date) <= TRIAL_WINDOW_DAYS + 60,
        );
        if (priorTrial) addLeak(`${g.normalizedKey}|${pts[i].date}|${pts[i].amount}`, pts[i].amount);
      }
    }
  }

  // duplicates: mark every charge after the first in a dup cluster (all merchants)
  for (const g of aggs) {
    const pts = g.charges;
    const used = new Set<number>();
    for (let i = 0; i < pts.length; i++) {
      if (used.has(i)) continue;
      for (let j = i + 1; j < pts.length; j++) {
        if (used.has(j)) continue;
        if (daysBetween(pts[i].date, pts[j].date) > DUP_WINDOW_DAYS) break;
        if (Math.abs(pts[i].amount - pts[j].amount) < 0.005) {
          used.add(j);
          addLeak(`${g.normalizedKey}|${pts[j].date}|${pts[j].amount}`, pts[j].amount);
          break;
        }
      }
    }
  }

  // Build monthly buckets
  const months = new Map<string, MonthlyPoint>();
  const allDates = charges.map((t) => t.date).sort();
  if (allDates.length) {
    let cursor = allDates[0].slice(0, 7);
    const end = allDates[allDates.length - 1].slice(0, 7);
    while (cursor <= end) {
      months.set(cursor, { month: cursor, base: 0, leak: 0 });
      const [y, m] = cursor.split("-").map(Number);
      const next = new Date(Date.UTC(y, m, 1));
      cursor = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
    }
  }

  for (const g of groups) {
    for (const c of g.charges) {
      const mk = monthKey(c.date);
      const pt = months.get(mk);
      if (!pt) continue;
      const leak = leakCharges.get(`${g.normalizedKey}|${c.date}|${c.amount}`) ?? 0;
      pt.base += c.amount - leak;
      pt.leak += leak;
    }
  }
  const monthlySeries: MonthlyPoint[] = [...months.values()].map((p) => ({
    month: p.month,
    base: round2(p.base),
    leak: round2(p.leak),
  }));

  // 6. KPIs
  const hikes = findings.filter((f) => f.type === "SILENT_PRICE_HIKE");
  const dups = findings.filter((f) => f.type === "DUPLICATE_CHARGE");
  const trials = findings.filter((f) => f.type === "TRIAL_TRAP");

  const kpis = {
    totalAnnualizedSubs: round2(groups.reduce((a, g) => a + g.annualizedCost, 0)),
    totalHikeCostPerYear: round2(hikes.reduce((a, f) => a + (f.extraAnnualCost ?? 0), 0)),
    totalDuplicateWaste: round2(dups.reduce((a, f) => a + f.annualizedCost, 0)),
    totalTrialWaste: round2(trials.reduce((a, f) => a + f.annualizedCost, 0)),
    transactionCount: charges.length,
    merchantCount: groupsMap.size,
  };

  if (raw.length === 0) warnings.push("No transactions provided.");
  if (groups.length === 0 && raw.length > 0) {
    warnings.push("No recurring merchants detected — statement may be too short or too irregular.");
  }

  return { groups, findings, monthlySeries, kpis, audit, warnings };
}
