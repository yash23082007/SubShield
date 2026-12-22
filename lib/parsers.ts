import Papa from "papaparse";
import type { NormalizationAuditEntry, ParseResult, RawTransaction } from "./types";

/* ---------------------------------- dates --------------------------------- */

export function parseDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // ISO YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) {
    const iso = toISO(+m[1], +m[2], +m[3]);
    if (iso) return iso;
  }

  // US MM/DD/YYYY or MM-DD-YYYY
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s);
  if (m) {
    let year = +m[3];
    if (year < 100) year += year < 70 ? 2000 : 1900;
    const month = +m[1];
    const day = +m[2];
    // Heuristic: if first component > 12 it must be DMY
    if (month > 12 && day <= 12) {
      const iso = toISO(year, day, month);
      if (iso) return iso;
    }
    const iso = toISO(year, month, day);
    if (iso) return iso;
    // DMY fallback
    const isoDmy = toISO(year, day, month);
    if (isoDmy) return isoDmy;
  }

  // "Dec 22, 2025" / "22 Dec 2025"
  m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(s);
  if (m) {
    const month = monthFromName(m[1]);
    if (month) return toISO(+m[3], month, +m[2]);
  }
  m = /^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s);
  if (m) {
    const month = monthFromName(m[2]);
    if (month) return toISO(+m[3], month, +m[1]);
  }
  return null;
}

function toISO(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
function monthFromName(name: string): number | null {
  return MONTHS[name.slice(0, 3).toLowerCase()] ?? null;
}

/* --------------------------------- amounts -------------------------------- */

/** Parse a money string like "$1,234.56", "(12.99)", "-€45.00", "1.234,56" minimally. */
export function parseAmount(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[₹$€£¥\s]/g, "");
  // European format: comma decimal with optional dot thousands (1.234,56 / 19,99)
  if (/^-?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) || /^-?\d+,\d{1,2}$/.test(s)) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else {
    s = s.replace(/,/g, "");
  }
  s = s.replace(/[^\d.\-]/g, "");
  const hadMinus = s.startsWith("-");
  if (hadMinus) s = s.slice(1);
  const n = parseFloat(s);
  if (Number.isNaN(n)) return null;
  const sign = (negative ? -1 : 1) * (hadMinus ? -1 : 1);
  return sign * Math.abs(n);
}

/* ----------------------------------- CSV ---------------------------------- */

function findColumn(
  headers: string[],
  candidates: string[],
): number {
  const norm = headers.map((h) => h.toLowerCase().trim());
  for (const c of candidates) {
    const idx = norm.indexOf(c);
    if (idx >= 0) return idx;
  }
  for (const c of candidates) {
    const idx = norm.findIndex((h) => h.includes(c));
    if (idx >= 0) return idx;
  }
  return -1;
}

export function parseCSV(text: string): ParseResult {
  const audit: NormalizationAuditEntry[] = [];
  const warnings: string[] = [];
  const result = Papa.parse<Record<string, string>>(text.trim(), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  if (result.errors.length && result.data.length === 0) {
    warnings.push(`CSV parse error: ${result.errors[0].message}`);
    return { transactions: [], audit, warnings };
  }

  const headers = result.meta.fields ?? [];
  const dateIdx = findColumn(headers, ["date", "transaction date", "posted date", "posting date"]);
  const descIdx = findColumn(headers, [
    "description", "merchant", "memo", "details", "name", "payee", "transaction",
  ]);
  const amtIdx = findColumn(headers, ["amount", "value"]);
  const debitIdx = findColumn(headers, ["debit", "withdrawal", "paid out"]);
  const creditIdx = findColumn(headers, ["credit", "deposit"]);

  if (dateIdx < 0 || descIdx < 0 || (amtIdx < 0 && debitIdx < 0 && creditIdx < 0)) {
    warnings.push(
      "Could not auto-detect required columns. Expected date, description/merchant, and amount (or debit/credit).",
    );
    return { transactions: [], audit, warnings };
  }

  interface PendingRow {
    i: number;
    date: string;
    description: string;
    amount: number;
    rawSigned: number;
    explicitSpend: boolean | null;
  }
  const pending: PendingRow[] = [];

  result.data.forEach((row, i) => {
    const dateRaw = row[headers[dateIdx]] ?? "";
    const descRaw = (row[headers[descIdx]] ?? "").trim();
    let amount: number | null = null;
    let rawSigned = 0;
    let explicitSpend: boolean | null = null;

    if (amtIdx >= 0) {
      const v = parseAmount(row[headers[amtIdx]] ?? "");
      if (v !== null) {
        amount = Math.abs(v);
        rawSigned = v;
        audit.push({
          rowIndex: i,
          field: headers[amtIdx],
          rawValue: row[headers[amtIdx]] ?? "",
          normalizedValue: v.toFixed(2),
          rule: "amount parsed (sign preserved)",
        });
      }
    } else {
      const d = debitIdx >= 0 ? parseAmount(row[headers[debitIdx]] ?? "") : null;
      const c = creditIdx >= 0 ? parseAmount(row[headers[creditIdx]] ?? "") : null;
      const debit = d !== null ? Math.abs(d) : 0;
      const credit = c !== null ? Math.abs(c) : 0;
      amount = debit + credit;
      rawSigned = credit - debit;
      explicitSpend = debit > credit;
      audit.push({
        rowIndex: i,
        field: "debit/credit",
        rawValue: `${row[headers[debitIdx] ?? ""] ?? ""} / ${row[headers[creditIdx] ?? ""] ?? ""}`,
        normalizedValue: rawSigned.toFixed(2),
        rule: "debit-credit columns merged",
      });
    }

    const date = parseDate(dateRaw);
    if (!date) {
      warnings.push(`Row ${i + 2}: unparseable date "${dateRaw}" — skipped.`);
      return;
    }
    if (amount === null || amount === 0) return;
    if (!descRaw) {
      warnings.push(`Row ${i + 2}: missing description — skipped.`);
      return;
    }

    pending.push({ i, date, description: descRaw, amount, rawSigned, explicitSpend });
  });

  // Single amount column: banks disagree on sign convention, so adopt the
  // dominant sign as "spend" and treat the minority sign as credits/payments.
  let chargeNegative = true;
  if (amtIdx >= 0) {
    let neg = 0;
    let pos = 0;
    for (const p of pending) {
      if (p.rawSigned < 0) neg++;
      else pos++;
    }
    chargeNegative = neg >= pos;
  }

  const transactions: RawTransaction[] = pending.map((p) => {
    const isSpend =
      p.explicitSpend !== null
        ? p.explicitSpend
        : (p.rawSigned < 0) === chargeNegative;
    return {
      id: `csv-${p.i}`,
      date: p.date,
      description: p.description,
      amount: p.amount,
      signedAmount: isSpend ? -p.amount : p.amount,
      source: "csv",
    };
  });

  if (transactions.length === 0 && warnings.length === 0) {
    warnings.push("No transactions could be extracted from this CSV.");
  }
  return { transactions, audit, warnings };
}

/* ----------------------------------- PDF ---------------------------------- */

const DATE_RE = /\b(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|[A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}\s+[A-Za-z]{3,9}\.?,?\s+\d{4})\b/;
const AMOUNT_RE = /(?:[₹$€£]\s*)?\(?-?\d{1,3}(?:,\d{3})*\.\d{2}\)?/g;

export interface PDFParseResult extends ParseResult {
  pageCount: number;
  linesConsidered: number;
}

/** Extract candidate transactions from a bank-statement PDF entirely in-browser. */
export async function parsePDF(file: File): Promise<PDFParseResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const data = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data });
  const doc = await loadingTask.promise;
  const transactions: RawTransaction[] = [];
  const warnings: string[] = [];
  const audit: NormalizationAuditEntry[] = [];
  let linesConsidered = 0;

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();

    // Group text items into lines by their y coordinate
    const rows = new Map<number, { x: number; str: string }[]>();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5]);
      const x = item.transform[4];
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push({ x, str: item.str });
    }

    const sortedYs = [...rows.keys()].sort((a, b) => b - a);
    for (const y of sortedYs) {
      const line = rows
        .get(y)!
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (!line) continue;
      linesConsidered++;

      const dm = DATE_RE.exec(line);
      if (!dm) continue;
      const date = parseDate(dm[1]);
      if (!date) continue;

      const rest = line.slice(dm.index + dm[1].length).trim();
      const amounts = [...rest.matchAll(AMOUNT_RE)].map((a) => ({
        text: a[0],
        index: a.index ?? 0,
        value: parseAmount(a[0]),
      }));
      const valid = amounts.filter((a) => a.value !== null && Math.abs(a.value!) > 0);
      if (valid.length === 0) continue;

      // Use the last amount on the line as the transaction amount (running balance may precede it)
      const chosen = valid[valid.length - 1];
      const desc = rest.slice(0, chosen.index).replace(/[|·•\-–—]+$/, "").trim();
      if (!desc || desc.length < 2) continue;

      const signed = chosen.value!;
      transactions.push({
        id: `pdf-p${p}-l${linesConsidered}`,
        date,
        description: desc,
        amount: Math.abs(signed),
        signedAmount: -Math.abs(signed),
        source: "pdf",
      });
      audit.push({
        rowIndex: linesConsidered,
        field: "pdf-line",
        rawValue: line,
        normalizedValue: `${date} | ${desc} | ${signed.toFixed(2)}`,
        rule: "regex date+amount extraction; review before analysis",
      });
    }
    await page.cleanup();
  }
  await loadingTask.destroy();

  if (transactions.length === 0) {
    warnings.push(
      "No transaction rows matched the date+amount pattern. The PDF may be image-based (scanned) — try a CSV export instead.",
    );
  } else {
    warnings.push(
      `PDF extraction is heuristic: ${transactions.length} candidate rows found across ${doc.numPages} page(s). Please review the preview table before running analysis.`,
    );
  }

  return { transactions, audit, warnings, pageCount: doc.numPages, linesConsidered };
}
