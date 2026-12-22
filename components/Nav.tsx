"use client";

import { ShieldCheck } from "lucide-react";

export default function Nav({ onTransparency }: { onTransparency: () => void }) {
  return (
    <header className="print-hidden sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A]">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-400" strokeWidth={2.2} />
          </div>
          <span className="text-[15px] font-bold tracking-tight">SubShield</span>
          <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 sm:inline">
            100% Local
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[#64748B] md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            100% Local Processing — Your statement never leaves your browser.
          </span>
          <button
            onClick={onTransparency}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#0F172A] transition hover:border-[#4F46E5] hover:text-[#4F46E5]"
          >
            Algorithm Transparency
          </button>
        </div>
      </div>
    </header>
  );
}
