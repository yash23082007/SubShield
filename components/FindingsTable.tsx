"use client";

import { useMemo, useState } from "react";
import { FileWarning, CheckSquare, Square, ArrowRight } from "lucide-react";
import type { FindingType, LeakFinding } from "@/lib/types";
import { fmtMoney, fmtDate } from "@/lib/format";

interface Props {
  findings: LeakFinding[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onDispute: (f: LeakFinding) => void;
}

const TABS: { id: string; label: string; types: FindingType[] | "leaks" }[] = [
  { id: "leaks", label: "All Leaks", types: "leaks" },
  { id: "hikes", label: "Price Hikes", types: ["SILENT_PRICE_HIKE"] },
  { id: "dups", label: "Duplicates & Traps", types: ["DUPLICATE_CHARGE", "TRIAL_TRAP"] },
  { id: "recurring", label: "Active Recurring", types: ["ACTIVE_RECURRING"] },
];

const TYPE_META: Record<FindingType, { label: string; cls: string }> = {
  SILENT_PRICE_HIKE: { label: "Silent Price Hike", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  DUPLICATE_CHARGE: { label: "Duplicate Charge", cls: "bg-red-50 text-red-700 ring-red-200" },
  TRIAL_TRAP: { label: "Trial Trap", cls: "bg-red-50 text-red-700 ring-red-200" },
  ACTIVE_RECURRING: { label: "Active Recurring", cls: "bg-slate-50 text-slate-600 ring-slate-200" },
};

const FRICTION_CLS: Record<string, string> = {
  "Easy Click-to-Cancel": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Multi-Step Portal": "bg-slate-50 text-slate-600 ring-slate-200",
  "High Friction / Phone-Only Known Pattern": "bg-red-50 text-red-700 ring-red-200",
};

function DeltaPill({ f }: { f: LeakFinding }) {
  const h = f.chargeHistory;
  if (f.type === "SILENT_PRICE_HIKE" && h.length >= 2) {
    const first = h[0];
    const last = h[h.length - 1];
    return (
      <span className="tnum inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
        {fmtMoney(first.amount)} <ArrowRight className="h-3 w-3" /> {fmtMoney(last.amount)}
        {f.deltaPct !== undefined && ` (+${f.deltaPct.toFixed(1)}%)`}
      </span>
    );
  }
  if (f.type === "DUPLICATE_CHARGE") {
    return (
      <span className="tnum inline-flex items-center rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
        2× {fmtMoney(h[0]?.amount ?? 0)} within 3 days
      </span>
    );
  }
  if (f.type === "TRIAL_TRAP" && h.length >= 2) {
    return (
      <span className="tnum inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
        {fmtMoney(h[0].amount)} <ArrowRight className="h-3 w-3" /> {fmtMoney(h[h.length - 1].amount)}/cycle
      </span>
    );
  }
  return (
    <span className="tnum inline-flex items-center rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
      {h.length} charges · last {fmtDate(h[h.length - 1]?.date ?? "")}
    </span>
  );
}

export default function FindingsTable({ findings, selected, onToggle, onDispute }: Props) {
  const [tab, setTab] = useState("leaks");

  const rows = useMemo(() => {
    const t = TABS.find((x) => x.id === tab)!;
    if (t.types === "leaks")
      return findings.filter((f) => f.type !== "ACTIVE_RECURRING");
    return findings.filter((f) => (t.types as FindingType[]).includes(f.type));
  }, [findings, tab]);

  if (findings.length === 0) return null;

  return (
    <section className="print-hidden mx-auto mt-8 max-w-6xl px-4 pb-28">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
              <FileWarning className="h-4.5 w-4.5 text-[#D97706]" />
              All Leaks
            </h2>
            <p className="text-xs text-[#64748B]">
              {findings.length} findings · check items to include in your cancel
              plan
            </p>
          </div>
          <div className="flex rounded-lg border border-[#E2E8F0] p-0.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-[#0F172A] text-white"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[10px] uppercase tracking-wide text-[#64748B]">
                <th className="w-10 px-4 py-3" />
                <th className="px-4 py-3">Merchant</th>
                <th className="px-4 py-3">Finding</th>
                <th className="px-4 py-3">Cadence</th>
                <th className="px-4 py-3">Friction</th>
                <th className="px-4 py-3">Charge History</th>
                <th className="px-4 py-3 text-right">$/yr</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => {
                const meta = TYPE_META[f.type];
                const isSel = selected.has(f.id);
                return (
                  <tr
                    key={f.id}
                    className={`border-b border-[#F1F5F9] align-top transition ${
                      isSel ? "bg-emerald-50/40" : "hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <td className="px-4 py-3">
                      <button
                        onClick={() => onToggle(f.id)}
                        className="text-[#94A3B8] hover:text-[#059669]"
                        aria-label={isSel ? "Exclude from plan" : "Include in plan"}
                      >
                        {isSel ? (
                          <CheckSquare className="h-4.5 w-4.5 text-[#059669]" />
                        ) : (
                          <Square className="h-4.5 w-4.5" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">{f.displayName}</p>
                      <p
                        className="mt-0.5 max-w-56 truncate font-mono text-[10px] text-[#94A3B8]"
                        title={f.rawDescriptor}
                      >
                        {f.rawDescriptor}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="tnum inline-flex rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                        {f.cadence} · {f.confidence}%
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ${FRICTION_CLS[f.friction] ?? FRICTION_CLS["Multi-Step Portal"]}`}
                        title={f.frictionNote}
                      >
                        {f.friction === "High Friction / Phone-Only Known Pattern"
                          ? "High Friction"
                          : f.friction}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <DeltaPill f={f} />
                    </td>
                    <td className="tnum px-4 py-3 text-right font-bold text-[#0F172A]">
                      {fmtMoney(f.annualizedCost)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => onDispute(f)}
                        className="rounded-lg bg-[#4F46E5] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4338CA]"
                      >
                        Dispute / Cancel
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
