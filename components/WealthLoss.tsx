"use client";

import { useMemo } from "react";
import { TrendingDown } from "lucide-react";
import { computeCompoundLoss } from "@/lib/analyzer";
import { fmtMoney } from "@/lib/format";

interface Props {
  annualLeak: number; // selected recoverable $/yr
  rate: number;
  years: number;
  onRate: (v: number) => void;
  onYears: (v: number) => void;
}

const HORIZONS = [3, 5, 10];

export default function WealthLoss({ annualLeak, rate, years, onRate, onYears }: Props) {
  const setRate = onRate;
  const setYears = onYears;

  const compounded = useMemo(
    () => computeCompoundLoss(annualLeak, rate, years),
    [annualLeak, rate, years],
  );

  const maxBar = Math.max(annualLeak, compounded, 1);

  return (
    <section className="print-hidden mx-auto mt-4 max-w-6xl px-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <TrendingDown className="h-4 w-4 text-[#DC2626]" />
              Compounding Wealth Loss
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              What your selected leaks cost if left invested instead.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              Return
              <input
                type="range"
                min={4}
                max={12}
                step={1}
                value={rate}
                onChange={(e) => setRate(+e.target.value)}
                className="w-24 accent-[#4F46E5]"
              />
              <span className="tnum w-9 font-semibold text-[#0F172A]">{rate}%</span>
            </label>
            <div className="flex rounded-lg border border-[#E2E8F0] p-0.5">
              {HORIZONS.map((h) => (
                <button
                  key={h}
                  onClick={() => setYears(h)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    years === h
                      ? "bg-[#4F46E5] text-white"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {h}y
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              1-Year Leak
            </p>
            <p className="tnum text-3xl font-extrabold text-[#DC2626]">
              {fmtMoney(annualLeak, 0)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Lost over {years} yrs @ {rate}%
            </p>
            <p className="tnum text-3xl font-extrabold text-[#0F172A]">
              {fmtMoney(compounded, 0)}
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {[
            { label: "1-Yr Leak", value: annualLeak, color: "bg-[#DC2626]" },
            { label: "Compounded Lost Wealth", value: compounded, color: "bg-[#0F172A]" },
          ].map((b) => (
            <div key={b.label} className="flex items-center gap-3">
              <span className="w-36 shrink-0 text-[11px] font-medium text-[#64748B]">
                {b.label}
              </span>
              <div className="h-3 flex-1 rounded-full bg-[#F1F5F9]">
                <div
                  className={`h-3 rounded-full ${b.color} transition-all duration-500`}
                  style={{ width: `${(b.value / maxBar) * 100}%` }}
                />
              </div>
              <span className="tnum w-24 shrink-0 text-right text-xs font-semibold text-[#0F172A]">
                {fmtMoney(b.value, 0)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
