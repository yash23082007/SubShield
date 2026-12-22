import type { LeakFinding } from "./types";

const money = (n: number) => `$${n.toFixed(2)}`;
const DISCLAIMER =
  "Draft template for personal organization; not legal advice.";

function chargeHistoryLines(f: LeakFinding): string[] {
  return f.chargeHistory.map(
    (c) => `  - ${c.date}  ${money(c.amount).padStart(9)}  "${c.rawDescription}"`,
  );
}

/** Tab A — polite but firm merchant cancel & refund request email. */
export function merchantCancelScript(f: LeakFinding): string {
  const lines: string[] = [];
  lines.push(`Subject: Subscription cancellation & refund request — ${f.displayName}`);
  lines.push("");
  lines.push(`To the ${f.displayName} billing team,`);
  lines.push("");
  lines.push(
    `I am writing to cancel my ${f.displayName} subscription effective immediately, and to request a refund/credit for charges I did not authorize or that were applied in error.`,
  );
  lines.push("");
  lines.push("Details of the charges on my statement:");
  lines.push(...chargeHistoryLines(f));
  lines.push("");

  if (f.type === "SILENT_PRICE_HIKE") {
    lines.push(
      `My plan was billed at ${money(f.chargeHistory[0].amount)} per cycle beginning ${f.chargeHistory[0].date}, but the price was increased to ${money(f.chargeHistory[f.chargeHistory.length - 1].amount)} (${f.deltaPct?.toFixed(1)}% higher) without any plan change or meaningful notification on my part. This increase costs me approximately ${money(f.extraAnnualCost ?? 0)} per year.`,
    );
    lines.push("");
    lines.push(
      "I request: (1) cancellation of the subscription effective today, (2) a refund or credit for the price difference on all charges billed above my original rate, and (3) written confirmation of the cancellation date and any refund amount.",
    );
  } else if (f.type === "DUPLICATE_CHARGE") {
    lines.push(
      `I was charged two identical amounts for ${f.displayName} within a 3-day window, which appears to be a duplicate billing error.`,
    );
    lines.push("");
    lines.push(
      "I request: (1) an immediate refund of the duplicated charge, and (2) written confirmation once the refund is processed.",
    );
  } else if (f.type === "TRIAL_TRAP") {
    lines.push(
      `I signed up for what was presented as a low-cost trial/verification charge and was subsequently enrolled in a recurring plan of ${money(f.chargeHistory[f.chargeHistory.length - 1].amount)} per cycle without clear consent to the recurring amount.`,
    );
    lines.push("");
    lines.push(
      "I request: (1) immediate cancellation of the subscription, (2) a refund of charges incurred after the trial period, and (3) written confirmation of both.",
    );
  } else {
    lines.push(
      `I am requesting cancellation of this ${f.cadence} subscription and written confirmation of the cancellation effective date.`,
    );
  }

  lines.push("");
  lines.push(
    "Please confirm receipt of this request and advise on the status of the refund within 5–10 business days. If I do not hear back, I will escalate this matter to my card issuer as an unauthorized/duplicate charge dispute.",
  );
  lines.push("");
  lines.push("Thank you,");
  lines.push("[Your name]");
  lines.push("");
  lines.push(`— ${DISCLAIMER}`);
  return lines.join("\n");
}

/** Tab B — card-issuer chargeback evidence packet (printable / .txt). */
export function chargebackScript(f: LeakFinding): string {
  const disputeCategory =
    f.type === "DUPLICATE_CHARGE"
      ? "Duplicate processing"
      : f.type === "SILENT_PRICE_HIKE"
        ? "Billing error / incorrect amount charged"
        : f.type === "TRIAL_TRAP"
          ? "Canceled recurring transaction / negative-option billing"
          : "Consumer dispute — subscription cancellation";

  const lines: string[] = [];
  lines.push("SUBSHIELD — CARD ISSUER DISPUTE EVIDENCE PACKET");
  lines.push("=".repeat(64));
  lines.push("");
  lines.push(`Merchant (normalized):   ${f.displayName}  [key: ${f.normalizedKey}]`);
  lines.push(`Raw bank descriptor:     ${f.rawDescriptor}`);
  lines.push(`Finding type:            ${f.type}`);
  lines.push(`Detected cadence:        ${f.cadence} (confidence ${f.confidence}%)`);
  lines.push(`Dispute category:        ${disputeCategory}`);
  lines.push(`Estimated annual impact: ${money(f.annualizedCost)}/yr`);
  lines.push(`Friction assessment:     ${f.friction}`);
  lines.push("");
  lines.push("-".repeat(64));
  lines.push("TRANSACTION HISTORY (as printed on statement)");
  lines.push("-".repeat(64));
  lines.push(...chargeHistoryLines(f));
  lines.push("");
  lines.push("-".repeat(64));
  lines.push("DETERMINISTIC ANALYSIS");
  lines.push("-".repeat(64));
  lines.push(f.summary);
  lines.push("");

  if (f.type === "SILENT_PRICE_HIKE") {
    const first = f.chargeHistory[0];
    const last = f.chargeHistory[f.chargeHistory.length - 1];
    lines.push(`Baseline charge:    ${money(first.amount)} on ${first.date}`);
    lines.push(`Disputed charge:    ${money(last.amount)} on ${last.date}`);
    lines.push(`Amount overcharge:  ${money(f.deltaAmount ?? 0)} per cycle`);
    lines.push(`Percentage delta:   +${f.deltaPct?.toFixed(2)}%`);
    lines.push(`Extra annual cost:  ${money(f.extraAnnualCost ?? 0)}/yr`);
    lines.push("");
    lines.push(
      "The cardholder did not agree to a price increase; the merchant applied it unilaterally. Requesting chargeback of the overage amount on the disputed cycle(s).",
    );
  } else if (f.type === "DUPLICATE_CHARGE") {
    lines.push(
      "Two or more identical charges for the same amount were posted within a 3-day window for the same merchant — consistent with duplicate processing rather than separate purchases.",
    );
    lines.push("");
    lines.push(
      "Requesting chargeback of the duplicated transaction(s) as 'duplicate processing'.",
    );
  } else if (f.type === "TRIAL_TRAP") {
    lines.push(
      "A low-value verification charge was followed within 35 days by a recurring charge >=5x larger, consistent with a negative-option / trial-conversion pattern.",
    );
    lines.push("");
    lines.push(
      "Requesting chargeback of post-trial recurring charges under 'canceled recurring transaction' / negative-option rules.",
    );
  } else {
    lines.push(
      "This merchant shows a stable recurring billing pattern. If the cardholder canceled and was billed again, cite the cancellation confirmation and request chargeback under 'canceled recurring transaction'.",
    );
  }

  lines.push("");
  lines.push("-".repeat(64));
  lines.push("EVIDENCE NOTES");
  lines.push("-".repeat(64));
  lines.push(`- All figures extracted deterministically from the cardholder's own statement; no third-party data involved.`);
  lines.push(`- ${DISCLAIMER}`);
  lines.push("");
  lines.push("Prepared by SubShield — 100% local forensic audit.");
  return lines.join("\n");
}

export function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
