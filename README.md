# SubShield

**Domain:** Financial Technology & Economics — Dev Winter of Creativity Hackathon

A production-grade, **100% client-side** Subscription Creep, Hidden-Fee & Chargeback Forensic Auditor. Upload a CSV or PDF bank statement (or hit the 1-click demo) and SubShield deterministically surfaces silent price hikes, duplicate charges, trial traps, zombie subscriptions, and cancellation friction — then generates ready-to-send merchant cancellation emails and card-issuer dispute packets.

> **100% Local Processing — Your statement never leaves your browser.**

---

## Problem

The average household leaks hundreds of dollars per year to subscription creep: merchants raise prices silently, trials convert into recurring bills, duplicate charges slip through, and forgotten annual renewals auto-bill. Existing budgeting apps either require linking bank credentials (security risk), upload statements to a server (privacy risk), or bury findings behind engagement-optimized dashboards. Consumers have no fast, private, evidence-grade way to *prove* a leak and act on it.

## Motivation

- **Privacy:** Bank statements are among the most sensitive documents a person owns. A forensic audit should not require surrendering them to a cloud service.
- **Trust:** Financial tools must be explainable. SubShield uses zero ML/black-box scoring — every finding cites exact dates, amounts, and the deterministic rule that fired.
- **Action, not just alerts:** Detection is worthless without follow-through. SubShield generates copy-paste merchant emails and structured chargeback evidence packets.

## Target Users

- Privacy-conscious consumers auditing their own statements
- Hackathon judges / engineers evaluating deterministic fintech tooling
- Anyone disputing duplicate charges or silent price increases with card issuers

## Solution & Key Features

| Feature | Detail |
|---|---|
| **CSV intake** | `papaparse` auto-detects date/description/amount (incl. debit/credit columns, `(paren)` negatives, `$ ₹ € £` symbols, ISO/US/DMY dates) |
| **PDF intake** | `pdfjs-dist` extracts text fully in-browser; heuristic line parser produces an **editable preview table** before analysis |
| **Merchant normalizer** | Strips asterisks, `#IDs`, store/transaction IDs, URLs, phone numbers, processor prefixes (`SQ *`, `PAYPAL *`, `AMZN*MKTPL`), plan words — every transform recorded |
| **Cadence detector** | Median inter-charge gap + variance → weekly/monthly/quarterly/annual/irregular with 0–100 confidence |
| **Leak detectors** | `SILENT_PRICE_HIKE` (>2% vs. earliest baseline), `DUPLICATE_CHARGE` (identical amount ≤3 days), `TRIAL_TRAP` (≤$2.50 → ≥5× within 35d), `ACTIVE_RECURRING` |
| **Friction heuristics** | Transparent badge: Easy Click-to-Cancel / Multi-Step Portal / High Friction |
| **Compounding math** | `FV = PMT·((1+r)ⁿ−1)/r` (r=0 handled) with interactive rate/horizon sliders |
| **Action scripts** | Per-finding merchant cancel email + issuer chargeback evidence packet (copy / `.txt` / print) |
| **Transparency drawer** | Live raw→normalized diffs, cadence stats, confidence %, and a self-check benchmark against the seeded sample |
| **Print report** | Clean `@media print` single-page forensic PDF via browser print |

## Tech Stack

- **Next.js 16** (App Router, Turbopack) + **TypeScript** + **Tailwind CSS 4**
- `papaparse` — CSV parsing · `pdfjs-dist` — client-side PDF text extraction (local worker in `public/`, zero CDN dependency)
- `recharts` — spend visualizations · `lucide-react` — icons
- `vitest` — 14 deterministic unit tests

## How It Differs From Existing Apps

| | SubShield | Typical budgeting apps (Mint/YNAB/Copilot) |
|---|---|---|
| Data leaves device | **Never** | Uploaded to cloud / linked via aggregator |
| Credentials required | **None** | Bank login or API key |
| Explainability | Exact rules + diffs | ML "insights" black box |
| Output | Dispute-ready scripts | Dashboard charts only |
| Cost | Free, static | Subscription |

## Local Privacy Architecture

- No backend routes, no API keys, no analytics, no fonts/CDN calls at runtime (Inter via `next/font` self-hosted; pdf.js worker served from `/public`).
- Parsing (`papaparse`), PDF extraction (`pdfjs-dist`), analysis (`lib/analyzer.ts`), and script generation all execute in the browser main thread.
- Deploys as a fully static Next.js app — zero server configuration.

## Setup

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # vitest — 14 tests
npm run build    # production build (fully static)
npm run lint     # eslint
```

## Verification

```
 Test Files  1 passed (1)
      Tests  14 passed (14)
```

`npm run build` → ✓ Compiled successfully, zero TS/ESLint/Next.js errors. Route `/` prerenders as fully static content.

## External Resources & AI Tool Disclosure

- **AI Tool Disclosure:** Devin AI was used to accelerate scaffolding, TypeScript refactoring, and unit test generation; architecture, forensic rules, sample dataset design, testing verification, and final deployment were directed and reviewed by the team.
- All dependencies are standard open-source packages (`next`, `react`, `papaparse`, `pdfjs-dist`, `recharts`, `lucide-react`, `vitest`). No external APIs or services are called at runtime.

## Project Structure

```
lib/
  types.ts            # strict domain types
  parsers.ts          # CSV (papaparse) + PDF (pdfjs-dist) extraction
  analyzer.ts         # deterministic normalization, cadence, detectors, KPIs
  sampleData.ts       # 68-transaction demo statement with planted traps
  scripts.ts          # merchant cancel + chargeback evidence generators
  format.ts           # currency/date formatting
  __tests__/          # vitest suite
app/                  # single-page App Router UI
components/           # Nav, Intake, KPIs, charts, findings, modal, drawer, print report
public/pdf.worker.min.mjs  # self-hosted pdf.js worker
```
