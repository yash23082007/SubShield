"use client";

import { useState } from "react";
import { X, Copy, Check, Download, Printer, Mail, Landmark } from "lucide-react";
import type { LeakFinding } from "@/lib/types";
import { merchantCancelScript, chargebackScript, downloadText, slugify } from "@/lib/scripts";
import { fmtMoney } from "@/lib/format";

interface Props {
  finding: LeakFinding | null;
  onClose: () => void;
}

export default function FindingModal({ finding, onClose }: Props) {
  const [tab, setTab] = useState<"merchant" | "issuer">("merchant");
  const [copied, setCopied] = useState(false);

  if (!finding) return null;

  const merchant = merchantCancelScript(finding);
  const issuer = chargebackScript(finding);
  const text = tab === "merchant" ? merchant : issuer;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const download = () => {
    const kind = tab === "merchant" ? "cancel-request" : "chargeback-evidence";
    downloadText(`${slugify(finding.displayName)}-${kind}.txt`, text);
  };

  const print = () => {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    w.document.write(
      `<html><head><title>${finding.displayName} — ${tab === "merchant" ? "Cancel Request" : "Dispute Evidence"}</title>
      <style>body{font-family:ui-monospace,Menlo,monospace;font-size:12px;white-space:pre-wrap;padding:32px;color:#0f172a}h1{font-size:14px}</style>
      </head><body><pre>${text.replace(/</g, "&lt;")}</pre>
      <script>window.onload=()=>window.print()<\/script></body></html>`,
    );
    w.document.close();
  };

  return (
    <div
      className="print-hidden fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-[#0F172A]">
              Dispute / Cancel — {finding.displayName}
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {finding.type.replace(/_/g, " ")} · ~{fmtMoney(finding.annualizedCost)}/yr at
              stake · raw descriptor: <span className="font-mono">{finding.rawDescriptor}</span>
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#0F172A]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-[#E2E8F0] px-5 pt-3">
          {(
            [
              { id: "merchant", label: "Merchant Cancel & Refund", icon: Mail },
              { id: "issuer", label: "Issuer Chargeback Packet", icon: Landmark },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "border-[#4F46E5] text-[#4F46E5]"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <pre className="flex-1 overflow-auto whitespace-pre-wrap bg-[#F8FAFC] px-5 py-4 font-mono text-[11px] leading-5 text-[#334155]">
          {text}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] px-5 py-3">
          <p className="text-[10px] text-[#94A3B8]">
            Draft template for personal organization; not legal advice.
          </p>
          <div className="flex gap-2">
            <button
              onClick={copy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#4F46E5] hover:text-[#4F46E5]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={download}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:border-[#4F46E5] hover:text-[#4F46E5]"
            >
              <Download className="h-3.5 w-3.5" />
              .txt
            </button>
            <button
              onClick={print}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
