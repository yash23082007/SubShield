import type { RawTransaction } from "./types";

let seq = 0;
function tx(date: string, description: string, amount: number): RawTransaction {
  return {
    id: `sample-${seq++}`,
    date,
    description,
    amount,
    signedAmount: -amount,
    source: "sample",
  };
}

/**
 * Realistic ~13-month card statement: 68 transactions mixing everyday spend
 * (coffee, groceries, transit, rent) with planted forensic traps:
 *  - NETFLIX silent hike $10.99 -> $17.99 (+63.7%)
 *  - ICLOUD+ / CLOUDDRIVE PRO tier bumps $2.99/$3.99 -> $9.99
 *  - APEX FITNESS CLUB duplicate $49.00 charge on the same day
 *  - PROCREATE / DESIGNFLOW $0.99 trials converting to $19.99/mo
 *  - DOMAINHOST forgotten annual renewal $119.88 (charges 12 months apart)
 *  - SPOTIFY steady $11.99/mo control group
 */
export const SAMPLE_TRANSACTIONS: RawTransaction[] = [
  // ---- SILENT PRICE HIKES ----
  tx("2025-07-01", "NETFLIX.COM #8841", 10.99),
  tx("2025-08-01", "NETFLIX.COM #2291", 10.99),
  tx("2025-09-01", "NETFLIX.COM #7745", 15.49),
  tx("2025-10-01", "NETFLIX.COM #3310", 15.49),
  tx("2025-11-01", "NETFLIX.COM #9082", 17.99),
  tx("2025-12-01", "NETFLIX.COM #5517", 17.99),

  tx("2025-07-04", "ICLOUD+ STORAGE", 2.99),
  tx("2025-08-04", "ICLOUD+ STORAGE", 2.99),
  tx("2025-09-04", "ICLOUD+ STORAGE", 2.99),
  tx("2025-10-04", "ICLOUD+ STORAGE", 9.99),
  tx("2025-11-04", "ICLOUD+ STORAGE", 9.99),
  tx("2025-12-04", "ICLOUD+ STORAGE", 9.99),

  tx("2025-07-06", "CLOUDDRIVE PRO", 3.99),
  tx("2025-08-06", "CLOUDDRIVE PRO", 3.99),
  tx("2025-09-06", "CLOUDDRIVE PRO", 3.99),
  tx("2025-10-06", "CLOUDDRIVE PRO", 9.99),
  tx("2025-11-06", "CLOUDDRIVE PRO", 9.99),
  tx("2025-12-06", "CLOUDDRIVE PRO", 9.99),

  // ---- ACTIVE RECURRING (control) ----
  tx("2025-07-08", "SPOTIFY P19283", 11.99),
  tx("2025-08-08", "SPOTIFY P19283", 11.99),
  tx("2025-09-08", "SPOTIFY P19283", 11.99),
  tx("2025-10-08", "SPOTIFY P19283", 11.99),
  tx("2025-11-08", "SPOTIFY P19283", 11.99),
  tx("2025-12-08", "SPOTIFY P19283", 11.99),

  // ---- DUPLICATE CHARGE ----
  tx("2025-07-03", "APEX FITNESS CLUB", 49.0),
  tx("2025-08-03", "APEX FITNESS CLUB", 49.0),
  tx("2025-09-03", "APEX FITNESS CLUB", 49.0),
  tx("2025-10-03", "APEX FITNESS CLUB", 49.0),
  tx("2025-11-03", "APEX FITNESS CLUB", 49.0),
  tx("2025-11-03", "APEX FITNESS CLUB", 49.0), // planted duplicate, same day
  tx("2025-12-03", "APEX FITNESS CLUB", 49.0),

  // ---- TRIAL TRAPS ----
  tx("2025-07-05", "PROCREATE APP TRIAL", 0.99),
  tx("2025-08-05", "PROCREATE APP", 19.99),
  tx("2025-09-05", "PROCREATE APP", 19.99),
  tx("2025-10-05", "PROCREATE APP", 19.99),
  tx("2025-11-05", "PROCREATE APP", 19.99),
  tx("2025-12-05", "PROCREATE APP", 19.99),

  tx("2025-07-12", "DESIGNFLOW PRO TRIAL", 0.99),
  tx("2025-08-12", "DESIGNFLOW PRO", 19.99),
  tx("2025-09-12", "DESIGNFLOW PRO", 19.99),
  tx("2025-10-12", "DESIGNFLOW PRO", 19.99),
  tx("2025-11-12", "DESIGNFLOW PRO", 19.99),
  tx("2025-12-12", "DESIGNFLOW PRO", 19.99),

  // ---- FORGOTTEN ANNUAL RENEWAL (charges exactly 12 months apart) ----
  tx("2024-12-10", "DOMAINHOST ANNUAL", 119.88),
  tx("2025-12-10", "DOMAINHOST ANNUAL", 119.88),

  // ---- RECURRING: RENT ----
  tx("2025-07-02", "ACH DEBIT MAPLE STREET APTS", 1650.0),
  tx("2025-08-02", "ACH DEBIT MAPLE STREET APTS", 1650.0),
  tx("2025-09-02", "ACH DEBIT MAPLE STREET APTS", 1650.0),
  tx("2025-10-02", "ACH DEBIT MAPLE STREET APTS", 1650.0),
  tx("2025-11-02", "ACH DEBIT MAPLE STREET APTS", 1650.0),
  tx("2025-12-02", "ACH DEBIT MAPLE STREET APTS", 1650.0),

  // ---- NOISE: irregular coffee (must NOT false-positive) ----
  tx("2025-07-08", "STARBUCKS #4471", 6.75),
  tx("2025-08-19", "STARBUCKS #2290", 7.25),
  tx("2025-09-06", "STARBUCKS #8834", 6.5),
  tx("2025-10-28", "STARBUCKS #1029", 8.1),
  tx("2025-11-11", "STARBUCKS #5567", 7.0),
  tx("2025-12-19", "STARBUCKS #3340", 5.95),

  // ---- NOISE: irregular groceries (must NOT false-positive) ----
  tx("2025-07-14", "TRADER JOES #5521", 84.2),
  tx("2025-08-30", "TRADER JOES #7788", 91.4),
  tx("2025-09-08", "TRADER JOES #3312", 76.85),
  tx("2025-10-25", "TRADER JOES #9901", 88.1),
  tx("2025-11-16", "TRADER JOES #1147", 95.3),
  tx("2025-12-28", "TRADER JOES #6654", 82.75),

  // ---- NOISE: one-off spend ----
  tx("2025-07-10", "UBER *TRIP 5521", 24.5),
  tx("2025-08-22", "LYFT RIDE 8842", 31.75),
  tx("2025-09-15", "CVS PHARMACY #3321", 12.99),
  tx("2025-10-05", "SHELL OIL 574421", 45.0),
  tx("2025-11-20", "BOOKHOUSE RETAIL", 18.4),
];

export const SAMPLE_CSV = `Date,Description,Amount
${SAMPLE_TRANSACTIONS.map((t) => `${t.date},${t.description},${t.amount.toFixed(2)}`).join("\n")}`;

export function downloadSampleCSV() {
  const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "subshield-sample-statement.csv";
  a.click();
  URL.revokeObjectURL(url);
}
