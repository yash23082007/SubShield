"use client";

import { Copy, Printer } from "lucide-react";
import { computeCompoundLoss } from "@/lib/analyzer";
import { fmtMoney } from "@/lib/format";

interface Props {
  selectedCount: number;
  recoverablePerYear: number;
  rate: number;
  years: number;
  onCopyPlan: () => void;
  onPrint: () => void;
}

export default function ActionBar(p: Props) {
  const lost = computeCompoundLoss(p.recoverablePerYear, p.rate, p.years);
  return (
    <div className="print-hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="text-sm text-[#475569]">
          Selected to cancel:{" "}
          <span className="tnum font-bold text-[#059669]">
            {fmtMoney(p.recoverablePerYear)}/yr
          </span>{" "}
          saved ·{" "}
          <span className="tnum font-bold text-[#DC2626]">
            {fmtMoney(lost)}
          </span>{" "}
          lost over {p.years} yrs @{p.rate}%
          <span className="ml-2 text-xs text-[#94A3B8]">
            ({p.selectedCount} item{p.selectedCount === 1 ? "" : "s"})
          </span>
        </p>
        <div className="flex gap-2">
          <button
            onClick={p.onCopyPlan}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#4F46E5] hover:text-[#4F46E5]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Action Plan
          </button>
          <button
            onClick={p.onPrint}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF Report
          </button>
        </div>
      </div>
    </div>
  );
}
