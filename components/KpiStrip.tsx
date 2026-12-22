"use client";

import { Wallet, TrendingUp, CopyX, PiggyBank } from "lucide-react";
import { fmtMoney } from "@/lib/format";

interface Props {
  totalAnnualizedSubs: number;
  hikeLeakPerYear: number;
  duplicateTrialWaste: number;
  recoverableSelected: number;
  transactionCount: number;
}

export default function KpiStrip(p: Props) {
  const cards = [
    {
      label: "Annualized Recurring Spend",
      value: fmtMoney(p.totalAnnualizedSubs, 0),
      sub: `${p.transactionCount} charges analyzed`,
      icon: Wallet,
      accent: "text-[#0F172A]",
      ring: "ring-[#E2E8F0]",
    },
    {
      label: "Silent Hike Leakage / yr",
      value: fmtMoney(p.hikeLeakPerYear, 0),
      sub: "price increases vs. your baseline",
      icon: TrendingUp,
      accent: "text-[#D97706]",
      ring: "ring-amber-200",
    },
    {
      label: "Duplicate & Trial Trap Waste",
      value: fmtMoney(p.duplicateTrialWaste, 0),
      sub: "double-billing + negative-option trials",
      icon: CopyX,
      accent: "text-[#DC2626]",
      ring: "ring-red-200",
    },
    {
      label: "Recoverable Savings / yr",
      value: fmtMoney(p.recoverableSelected, 0),
      sub: "live — updates as you select items",
      icon: PiggyBank,
      accent: "text-[#059669]",
      ring: "ring-emerald-200",
    },
  ];

  return (
    <section className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4 print-hidden">
      {cards.map((c) => (
        <div
          key={c.label}
          className={`rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm ring-1 ${c.ring}`}
        >
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              {c.label}
            </p>
            <c.icon className={`h-4 w-4 ${c.accent}`} />
          </div>
          <p className={`tnum mt-2 text-2xl font-extrabold ${c.accent}`}>
            {c.value}
          </p>
          <p className="mt-1 text-[11px] text-[#94A3B8]">{c.sub}</p>
        </div>
      ))}
    </section>
  );
}
