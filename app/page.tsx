"use client";

import { useCallback, useMemo, useState } from "react";
import Nav from "@/components/Nav";
import Intake from "@/components/Intake";
import KpiStrip from "@/components/KpiStrip";
import WealthLoss from "@/components/WealthLoss";
import SpendCharts from "@/components/SpendCharts";
import FindingsTable from "@/components/FindingsTable";
import ActionBar from "@/components/ActionBar";
import FindingModal from "@/components/FindingModal";
import TransparencyDrawer from "@/components/TransparencyDrawer";
import PrintReport from "@/components/PrintReport";
import { analyze } from "@/lib/analyzer";
import { parseCSV, parsePDF } from "@/lib/parsers";
import { SAMPLE_TRANSACTIONS, downloadSampleCSV } from "@/lib/sampleData";
import type { AnalysisResult, LeakFinding, RawTransaction } from "@/lib/types";
import { fmtMoney } from "@/lib/format";
import { AlertTriangle } from "lucide-react";

export default function Home() {
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [pdfPreview, setPdfPreview] = useState<RawTransaction[] | null>(null);
  const [pdfWarnings, setPdfWarnings] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modalFinding, setModalFinding] = useState<LeakFinding | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rate, setRate] = useState(8);
  const [years, setYears] = useState(5);

  const runAnalysis = useCallback((txns: RawTransaction[]) => {
    const result = analyze(txns);
    setAnalysis(result);
    setWarnings(result.warnings);
    // Default: everything except passive ACTIVE_RECURRING rows is in the plan
    setSelected(
      new Set(
        result.findings
          .filter((f) => f.type !== "ACTIVE_RECURRING")
          .map((f) => f.id),
      ),
    );
  }, []);

  const handleSample = useCallback(() => {
    setPdfPreview(null);
    setPdfWarnings([]);
    runAnalysis(SAMPLE_TRANSACTIONS);
  }, [runAnalysis]);

  const handleFile = useCallback(
    async (file: File) => {
      setBusy(true);
      try {
        const name = file.name.toLowerCase();
        if (name.endsWith(".pdf") || file.type === "application/pdf") {
          const res = await parsePDF(file);
          setPdfPreview(res.transactions);
          setPdfWarnings(res.warnings);
          setAnalysis(null);
          setWarnings([]);
        } else {
          const text = await file.text();
          const res = parseCSV(text);
          setPdfPreview(null);
          setPdfWarnings([]);
          if (res.transactions.length > 0) {
            runAnalysis(res.transactions);
          } else {
            setAnalysis(null);
            setWarnings(res.warnings);
          }
          if (res.warnings.length) setWarnings((w) => [...w, ...res.warnings]);
        }
      } catch (e) {
        setWarnings([`Failed to parse file: ${e instanceof Error ? e.message : String(e)}`]);
      } finally {
        setBusy(false);
      }
    },
    [runAnalysis],
  );

  const updatePdfRow = useCallback((id: string, patch: Partial<RawTransaction>) => {
    setPdfPreview((rows) =>
      rows ? rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) : rows,
    );
  }, []);

  const removePdfRow = useCallback((id: string) => {
    setPdfPreview((rows) => (rows ? rows.filter((r) => r.id !== id) : rows));
  }, []);

  const analyzePreview = useCallback(() => {
    if (pdfPreview?.length) {
      runAnalysis(pdfPreview);
      setPdfPreview(null);
      setPdfWarnings([]);
    }
  }, [pdfPreview, runAnalysis]);

  const toggle = useCallback((id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);

  const selectedFindings = useMemo(
    () => (analysis ? analysis.findings.filter((f) => selected.has(f.id)) : []),
    [analysis, selected],
  );
  const recoverablePerYear = selectedFindings.reduce((a, f) => a + f.annualizedCost, 0);

  const copyActionPlan = useCallback(() => {
    if (!analysis) return;
    const lines = [
      "SUBSHIELD CANCEL & DISPUTE ACTION PLAN",
      `Generated ${new Date().toLocaleDateString()} — 100% local forensic audit`,
      "",
      ...selectedFindings.map(
        (f, i) =>
          `${i + 1}. [${f.type.replace(/_/g, " ")}] ${f.displayName} — ~${fmtMoney(f.annualizedCost)}/yr\n   Descriptor: ${f.rawDescriptor}\n   ${f.summary}\n   Action: use 'Dispute / Cancel' for ready-made merchant + issuer scripts.`,
      ),
      "",
      `Total projected recovery: ~${fmtMoney(recoverablePerYear)}/yr`,
      "",
      "Draft for personal organization; not legal advice.",
    ];
    navigator.clipboard.writeText(lines.join("\n")).catch(() => {});
  }, [analysis, selectedFindings, recoverablePerYear]);

  const kpis = analysis?.kpis;
  const dupTrialWaste = kpis ? kpis.totalDuplicateWaste + kpis.totalTrialWaste : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <Nav onTransparency={() => setDrawerOpen(true)} />

      <main className="flex-1">
        <Intake
          onSample={handleSample}
          onDownloadSample={downloadSampleCSV}
          onFile={handleFile}
          pdfPreview={pdfPreview}
          pdfWarnings={pdfWarnings}
          onUpdatePdfRow={updatePdfRow}
          onRemovePdfRow={removePdfRow}
          onAnalyzePreview={analyzePreview}
          busy={busy}
        />

        {warnings.length > 0 && (
          <div className="print-hidden mx-auto mt-2 max-w-6xl px-4">
            {warnings.map((w, i) => (
              <div
                key={i}
                className="mb-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {w}
              </div>
            ))}
          </div>
        )}

        {analysis && kpis && (
          <>
            <KpiStrip
              totalAnnualizedSubs={kpis.totalAnnualizedSubs}
              hikeLeakPerYear={kpis.totalHikeCostPerYear}
              duplicateTrialWaste={dupTrialWaste}
              recoverableSelected={recoverablePerYear}
              transactionCount={kpis.transactionCount}
            />
            <WealthLoss
              annualLeak={recoverablePerYear}
              rate={rate}
              years={years}
              onRate={setRate}
              onYears={setYears}
            />
            <SpendCharts monthlySeries={analysis.monthlySeries} groups={analysis.groups} />
            <FindingsTable
              findings={analysis.findings}
              selected={selected}
              onToggle={toggle}
              onDispute={setModalFinding}
            />
            <ActionBar
              selectedCount={selectedFindings.length}
              recoverablePerYear={recoverablePerYear}
              rate={rate}
              years={years}
              onCopyPlan={copyActionPlan}
              onPrint={() => window.print()}
            />
          </>
        )}

        {!analysis && !busy && (
          <div className="print-hidden mx-auto max-w-6xl px-4 pb-16 pt-6 text-center">
            <p className="text-sm text-[#94A3B8]">
              No statement loaded yet — try the sample above or drop your own
              CSV/PDF.
            </p>
          </div>
        )}
      </main>

      <FindingModal finding={modalFinding} onClose={() => setModalFinding(null)} />
      <TransparencyDrawer
        analysis={analysis}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
      {analysis && (
        <PrintReport analysis={analysis} selectedFindings={selectedFindings} />
      )}
    </div>
  );
}
