import type { Anomaly, DQScore, IntegrityEvent, LineageNode, ReconRow } from "./types";
export const ALL = "All";
export function sliceFilter<T extends { region: string; therapy: string; brand: string }>(rows: T[], region: string, therapy: string, brand: string) {
  return rows.filter((r) => (region === ALL || r.region === region) && (therapy === ALL || r.therapy === therapy) && (brand === ALL || r.brand === brand));
}
export function latestDate(rows: { date: string }[]) { return rows.reduce((m, r) => (r.date > m ? r.date : m), "0000-00-00"); }
export function formatPct01(x: number) { return `${(Math.round(x * 1000) / 10).toFixed(1)}%`; }
export function verdictTone(v: Anomaly["verdict"]) { return v === "Likely Data Artifact" ? "warn" : v === "Likely Real" ? "good" : "default"; }
export function dqTone(score: number) { return score >= 92 ? "good" : score >= 85 ? "warn" : "bad"; }
export function generateRcaNarrative(args: { region: string; therapy: string; brand: string; date: string; reconRow: ReconRow | null; anomaly: Anomaly | null; integrity: IntegrityEvent[]; dq: DQScore[]; lineage: LineageNode; }) {
  const { region, therapy, brand, date, reconRow, anomaly, integrity, dq, lineage } = args;
  const scope = [therapy, brand, region].filter(Boolean).join(" • ");
  const signals = integrity.filter((e) => e.date === date).sort((a, b) => (a.severity > b.severity ? -1 : 1));
  const dqTop = dq.filter((x) => x.date === date).sort((a, b) => a.overall - b.overall).slice(0, 3);
  const mismatch = reconRow ? (reconRow.clinical_starts - reconRow.rwd_claims) / Math.max(1, reconRow.rwd_claims) : 0;
  const likelyArtifact = (anomaly?.verdict === "Likely Data Artifact") || signals.some((s) => s.severity === "high") || dqTop.some((d) => d.overall < 85) || Math.abs(mismatch) > 0.15;
  const headline = likelyArtifact ? `The spike appears to be a data artifact in ${scope}.` : `The spike looks directionally real in ${scope}, but should be monitored.`;
  const evidence: string[] = [];
  if (anomaly) evidence.push(`Anomaly score ${anomaly.score}/100 (z=${anomaly.z}).`);
  if (reconRow) {
    evidence.push(`Clinical starts ${reconRow.clinical_starts} vs RWD claims ${reconRow.rwd_claims} (delta ${(mismatch*100).toFixed(1)}%).`);
    evidence.push(`Supply fill stable at ${(reconRow.supply_fill_rate*100).toFixed(1)}%.`);
  }
  for (const s of signals.slice(0, 2)) evidence.push(`Integrity: ${s.signal}.`);
  for (const d of dqTop) evidence.push(`DQ: ${d.domain}/${d.dataset} overall ${d.overall}/100 (${d.top_failures?.[0] ?? "no major failures"}).`);
  const causes = anomaly?.likely_causes?.slice(0, 3) ?? [{ label: "Late-arriving backfill / rerun", confidence: 55 },{ label: "Mapping/definition drift", confidence: 48 },{ label: "True demand shift", confidence: 32 }];
  const blastRadius = ["Patient Starts KPI (Clinical)","Executive Snapshot trend view","Commercial vs RWD reconciliation matrix","Downstream forecast model inputs"];
  const actions = likelyArtifact ? ["Freeze publish for this slice until validation completes",`Open a DQ ticket to ${lineage.owner.team} (owner: ${lineage.owner.email})`,"Re-run start classification with pinned concept mappings","Back-test last 8 weeks and republish with audit note"]
    : ["Monitor for persistence across 3–5 days","Check if commercial NRx and RWD claims converge","Add an exception alert for this slice in weekly governance"];
  return { headline, summary: `${headline} Based on cross-domain reconciliation, pipeline integrity signals, and dataset quality scores for ${date}.`, evidence, likely_causes: causes, blast_radius: blastRadius, recommended_actions: actions,
    disclaimer: "AI-style explanation is deterministic and generated from synthetic demo data. Not for clinical or commercial decision-making." };
}
