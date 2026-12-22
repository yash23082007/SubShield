"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { MonthlyPoint, RecurringGroup } from "@/lib/types";
import { fmtMoney, fmtMonth } from "@/lib/format";

interface Props {
  monthlySeries: MonthlyPoint[];
  groups: RecurringGroup[];
}

interface TooltipPayload {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
}

function ChartTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-[#0F172A]">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="tnum" style={{ color: p.color }}>
          {p.name}: {fmtMoney(p.value ?? 0)}
        </p>
      ))}
    </div>
  );
}

export default function SpendCharts({ monthlySeries, groups }: Props) {
  const monthlyData = monthlySeries.map((m) => ({
    month: fmtMonth(m.month),
    "Base Recurring": m.base,
    "Hike / Duplicate / Trial Leak": m.leak,
  }));

  const topMerchants = [...groups]
    .sort((a, b) => b.annualizedCost - a.annualizedCost)
    .slice(0, 8)
    .map((g) => ({
      name: g.displayName.length > 22 ? g.displayName.slice(0, 22) + "…" : g.displayName,
      annual: g.annualizedCost,
      cadence: g.cadence,
    }))
    .reverse(); // horizontal bar reads bottom-up

  return (
    <section className="print-hidden mx-auto mt-4 grid max-w-6xl grid-cols-1 gap-4 px-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0F172A]">Monthly Recurring Spend</h3>
        <p className="mb-3 text-xs text-[#64748B]">
          Base recurring vs. detected leakage, per month.
        </p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#64748B" }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
              <Tooltip content={<ChartTip />} cursor={{ fill: "#F8FAFC" }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Base Recurring" stackId="a" fill="#4F46E5" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Hike / Duplicate / Trial Leak" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0F172A]">Top Costliest Recurring Merchants</h3>
        <p className="mb-3 text-xs text-[#64748B]">Annualized cost at latest observed price.</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={topMerchants} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: "#64748B" }} tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: "#0F172A" }} tickLine={false} axisLine={false} />
              <Tooltip content={<ChartTip />} cursor={{ fill: "#F8FAFC" }} />
              <Bar dataKey="annual" fill="#059669" radius={[0, 4, 4, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
