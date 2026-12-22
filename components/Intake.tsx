"use client";

import { useCallback, useRef, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  UploadCloud,
  Sparkles,
  Download,
  Trash2,
  Play,
  AlertTriangle,
} from "lucide-react";
import type { RawTransaction } from "@/lib/types";

interface Props {
  onSample: () => void;
  onDownloadSample: () => void;
  onFile: (file: File) => void;
  pdfPreview: RawTransaction[] | null;
  pdfWarnings: string[];
  onUpdatePdfRow: (id: string, patch: Partial<RawTransaction>) => void;
  onRemovePdfRow: (id: string) => void;
  onAnalyzePreview: () => void;
  busy: boolean;
}

export default function Intake(p: Props) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files?.[0];
      if (f) p.onFile(f);
    },
    [p],
  );

  return (
    <section className="mx-auto max-w-6xl px-4 pt-10 pb-6">
      <div className="text-center">
        <h1 className="mx-auto max-w-3xl text-4xl font-extrabold tracking-tight text-[#0F172A] sm:text-[42px] sm:leading-[1.1]">
          Find silent price hikes, duplicates, and zombie subscriptions in 2
          seconds.
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-[15px] leading-6 text-[#64748B]">
          Drop a CSV or PDF bank statement. SubShield runs a deterministic
          forensic audit entirely in your browser — no uploads, no accounts, no
          API keys.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={p.onSample}
          className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4338CA]"
        >
          <Sparkles className="h-4 w-4" />
          Try 6-Month Sample Statement
        </button>
        <button
          onClick={p.onDownloadSample}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] transition hover:border-[#4F46E5] hover:text-[#4F46E5]"
        >
          <Download className="h-4 w-4" />
          Download Sample CSV
        </button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
          dragOver
            ? "border-[#4F46E5] bg-indigo-50/50"
            : "border-[#E2E8F0] bg-white hover:border-[#94A3B8]"
        }`}
      >
        <UploadCloud className="h-9 w-9 text-[#94A3B8]" />
        <p className="mt-3 text-sm font-semibold text-[#0F172A]">
          Drag &amp; drop your statement here, or click to browse
        </p>
        <p className="mt-1 text-xs text-[#64748B]">
          Accepts .csv and .pdf — processed locally, never uploaded
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.pdf,text/csv,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {p.pdfPreview && (
        <div className="print-hidden mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                PDF Extraction Preview — review before analysis
              </h3>
              <p className="text-xs text-[#64748B]">
                {p.pdfPreview.length} candidate rows extracted. Edit or remove
                rows, then run the audit.
              </p>
            </div>
            <button
              onClick={p.onAnalyzePreview}
              disabled={p.busy || p.pdfPreview.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              Analyze {p.pdfPreview.length} rows
            </button>
          </div>

          {p.pdfWarnings.map((w, i) => (
            <div
              key={i}
              className="mb-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {w}
            </div>
          ))}

          <div className="max-h-80 overflow-auto rounded-lg border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {p.pdfPreview.map((r) => (
                  <tr key={r.id} className="border-t border-[#F1F5F9]">
                    <td className="px-3 py-1.5">
                      <input
                        value={r.date}
                        onChange={(e) =>
                          p.onUpdatePdfRow(r.id, { date: e.target.value })
                        }
                        className="tnum w-28 rounded border border-transparent px-1 py-0.5 hover:border-[#E2E8F0] focus:border-[#4F46E5] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        value={r.description}
                        onChange={(e) =>
                          p.onUpdatePdfRow(r.id, { description: e.target.value })
                        }
                        className="w-full min-w-40 rounded border border-transparent px-1 py-0.5 hover:border-[#E2E8F0] focus:border-[#4F46E5] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <input
                        value={r.amount.toFixed(2)}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v))
                            p.onUpdatePdfRow(r.id, {
                              amount: Math.abs(v),
                              signedAmount: -Math.abs(v),
                            });
                        }}
                        className="tnum w-24 rounded border border-transparent px-1 py-0.5 text-right hover:border-[#E2E8F0] focus:border-[#4F46E5] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      <button
                        onClick={() => p.onRemovePdfRow(r.id)}
                        className="text-[#94A3B8] hover:text-[#DC2626]"
                        aria-label="Remove row"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-[#94A3B8]">
            PDF extraction is heuristic — always review rows before running the
            audit.
          </p>
        </div>
      )}

      {p.busy && (
        <p className="mt-4 text-center text-xs text-[#64748B]">
          Parsing document locally…
        </p>
      )}

      <div className="mt-4 flex items-center justify-center gap-4 text-[11px] text-[#94A3B8]">
        <span className="inline-flex items-center gap-1">
          <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
        </span>
        <span className="inline-flex items-center gap-1">
          <FileText className="h-3.5 w-3.5" /> PDF
        </span>
      </div>
    </section>
  );
}
