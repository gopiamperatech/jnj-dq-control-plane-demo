import React, { useMemo, useState } from "react";
import type { Anomaly, DQScore, IntegrityEvent, LineageNode, ReconRow, TabId } from "./types";
import { ALL, dqTone, formatPct01, generateRcaNarrative, latestDate, sliceFilter, verdictTone } from "./logic";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Divider, Kpi, Pill, SectionTitle, Select } from "./ui";

import reconData from "./data/generated/reconciliation.json";
import anomaliesData from "./data/generated/anomalies.json";
import integrityData from "./data/generated/integrity_events.json";
import dqData from "./data/generated/dq_scores.json";
import lineageData from "./data/generated/lineage.json";

const recon = reconData as unknown as ReconRow[];
const anomalies = anomaliesData as unknown as Anomaly[];
const integrityEvents = integrityData as unknown as IntegrityEvent[];
const dqScores = dqData as unknown as DQScore[];
const lineage = lineageData as unknown as LineageNode;

const regions = [ALL, "NE", "SE", "MW", "SW", "W"];
const therapies = [ALL, "Oncology", "Immunology", "Cardio-Metabolic"];
const brands = [ALL, "Brand-A", "Brand-B", "Brand-C"];

const tabs: { id: TabId; label: string }[] = [
  { id: "snapshot", label: "Executive Snapshot" },
  { id: "anomalies", label: "Anomaly Radar" },
  { id: "reconcile", label: "Reconciliation" },
  { id: "integrity", label: "Metric Integrity" },
  { id: "rca", label: "Root Cause" },
  { id: "scorelineage", label: "DQ Score & Lineage" },
];

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function Topbar(props: {
  tab: TabId;
  setTab: (t: TabId) => void;
  region: string;
  setRegion: (v: string) => void;
  therapy: string;
  setTherapy: (v: string) => void;
  brand: string;
  setBrand: (v: string) => void;
}) {
  const { tab, setTab, region, setRegion, therapy, setTherapy, brand, setBrand } = props;
  return (
    <div className="sticky top-0 z-20 bg-slate-950/80 backdrop-blur border-b border-slate-900">
      <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center font-bold">A</div>
          <div>
            <div className="text-sm text-slate-300">Ampera Demo</div>
            <div className="text-lg font-semibold leading-tight">Data Quality Control Plane (J&J)</div>
          </div>
        </div>
        <div className="hidden md:flex items-end gap-3">
          <Select label="Therapy" value={therapy} onChange={setTherapy} options={therapies} />
          <Select label="Brand" value={brand} onChange={setBrand} options={brands} />
          <Select label="Region" value={region} onChange={setRegion} options={regions} />
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 pb-3 flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={
              "px-3 py-2 rounded-xl text-sm border transition whitespace-nowrap " +
              (tab === t.id
                ? "bg-slate-100 text-slate-950 border-white"
                : "bg-slate-950/40 text-slate-200 border-slate-800 hover:bg-slate-900/50")
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="md:hidden max-w-7xl mx-auto px-4 pb-4 grid grid-cols-3 gap-3">
        <Select label="Therapy" value={therapy} onChange={setTherapy} options={therapies} />
        <Select label="Brand" value={brand} onChange={setBrand} options={brands} />
        <Select label="Region" value={region} onChange={setRegion} options={regions} />
      </div>
    </div>
  );
}

export function App() {
  const [tab, setTab] = useState<TabId>("snapshot");
  const [region, setRegion] = useState<string>("NE");
  const [therapy, setTherapy] = useState<string>("Oncology");
  const [brand, setBrand] = useState<string>("Brand-A");

  const sliceRecon = useMemo(() => sliceFilter(recon, region, therapy, brand), [region, therapy, brand]);
  const sliceAnomalies = useMemo(
    () => anomalies.filter((a) => (region === ALL || a.region === region) && (therapy === ALL || a.therapy === therapy) && (brand === ALL || a.brand === brand)),
    [region, therapy, brand]
  );
  const sliceIntegrity = useMemo(() => sliceFilter(integrityEvents as any, region, therapy, brand) as IntegrityEvent[], [region, therapy, brand]);

  const last = useMemo(() => latestDate(sliceRecon), [sliceRecon]);
  const week = useMemo(() => sliceRecon.filter((r) => r.date <= last).slice(-14), [sliceRecon, last]);

  const kpis = useMemo(() => {
    const rows = sliceRecon.filter((r) => r.date <= last).slice(-14);
    const a = rows.slice(0, 7);
    const b = rows.slice(7);

    const sum = (arr: ReconRow[], k: keyof ReconRow) => arr.reduce((s, r) => s + (r[k] as any), 0);
    const avg = (arr: ReconRow[], k: keyof ReconRow) => arr.reduce((s, r) => s + (r[k] as any), 0) / Math.max(1, arr.length);
    const delta = (cur: number, prev: number) => (prev === 0 ? 0 : (cur - prev) / prev);

    const clinical = sum(b, "clinical_starts"),
      clinicalPrev = sum(a, "clinical_starts");
    const nrx = sum(b, "commercial_nrx"),
      nrxPrev = sum(a, "commercial_nrx");
    const claims = sum(b, "rwd_claims"),
      claimsPrev = sum(a, "rwd_claims");
    const fill = avg(b, "supply_fill_rate"),
      fillPrev = avg(a, "supply_fill_rate");

    return {
      clinical,
      clinicalDelta: delta(clinical, clinicalPrev),
      nrx,
      nrxDelta: delta(nrx, nrxPrev),
      claims,
      claimsDelta: delta(claims, claimsPrev),
      fill,
      fillDelta: delta(fill, fillPrev),
    };
  }, [sliceRecon, last]);

  const topAnomaly = useMemo(() => [...sliceAnomalies].sort((a, b) => b.score - a.score)[0] ?? null, [sliceAnomalies]);

  const rca = useMemo(() => {
    const date = topAnomaly?.date ?? last;
    const reconRow = sliceRecon.find((r) => r.date === date) ?? null;
    const integrity = sliceIntegrity.filter((e) => e.date === date);
    const dq = dqScores.filter((d) => d.date === date);
    return generateRcaNarrative({ region, therapy, brand, date, reconRow, anomaly: topAnomaly, integrity, dq, lineage });
  }, [region, therapy, brand, last, topAnomaly, sliceRecon, sliceIntegrity]);

  // --- Governance score (enterprise-grade composite) ---
  const governanceScore = useMemo(() => {
    // 1) Alignment score from latest day: Clinical vs RWD delta
    const latest = week[week.length - 1];
    const delta = latest ? (latest.clinical_starts - latest.rwd_claims) / Math.max(1, latest.rwd_claims) : 0;
    const alignment = latest ? clamp(100 - Math.abs(delta) * 220, 0, 100) : 80;

    // 2) DQ: average overall for the relevant date (top anomaly date else last)
    const date = topAnomaly?.date ?? last;
    const dqOnDate = dqScores.filter((d) => d.date === date);
    const dqAvg = dqOnDate.length ? dqOnDate.reduce((s, d) => s + (d.overall ?? 0), 0) / dqOnDate.length : 82;

    // 3) Stability: inverse of anomaly severity
    const stability = topAnomaly ? clamp(100 - topAnomaly.score, 0, 100) : 92;

    const composite = Math.round(dqAvg * 0.4 + alignment * 0.3 + stability * 0.3);
    return clamp(composite, 0, 100);
  }, [week, topAnomaly, last]);

  const safeVerdict = topAnomaly?.verdict ?? "Needs Review";
  const safeConfidence = (rca as any)?.confidence ?? (topAnomaly ? clamp(55 + (100 - topAnomaly.score) * 0.35, 40, 90) : 74);

  return (
    <div className="min-h-screen">
      <Topbar tab={tab} setTab={setTab} region={region} setRegion={setRegion} therapy={therapy} setTherapy={setTherapy} brand={brand} setBrand={setBrand} />
      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-12 gap-4">
        <div className="col-span-12 xl:col-span-8">
          {tab === "snapshot" && <Snapshot last={last} kpis={kpis} week={week} topAnomaly={topAnomaly} governanceScore={governanceScore} />}
          {tab === "anomalies" && <AnomalyRadar anomalies={sliceAnomalies} />}
          {tab === "reconcile" && <ReconciliationView rows={week} />}
          {tab === "integrity" && <IntegrityView events={sliceIntegrity} />}
          {tab === "rca" && <RootCauseView rca={rca} anomaly={topAnomaly} />}
          {tab === "scorelineage" && <ScoreAndLineage dq={dqScores} lineage={lineage} />}
        </div>

        <div className="col-span-12 xl:col-span-4">
          <Card title="Executive Watch - Top insight for today">
            <div className="text-sm text-slate-200 leading-relaxed">
              Commercial reports a rise in <b>{therapy}</b> demand in the <b>{region}</b> for <b>{brand}</b>. The Control Plane evaluates whether this represents{" "}
              <b>true demand growth</b> or a <b>data integrity artifact</b> before leadership acts on the signal.
            </div>
            <Divider />
            <div className="flex flex-wrap gap-2">
              <Pill tone="default">Cross-Domain Reconciliation</Pill>
              <Pill tone="default">OMOP-Aligned Clinical</Pill>
              <Pill tone="default">Metric Integrity Monitoring</Pill>
              <Pill tone="default">Explainable RCA</Pill>
            </div>
          </Card>

          <div className="h-4" />

          <Card title="AI-Driven Decision Verdict" right={<Pill tone={verdictTone(safeVerdict) as any}>{safeVerdict}</Pill>}>
            <div className="space-y-3 text-sm text-slate-200 leading-relaxed">
              <div>
                <span className="font-semibold">Executive Summary:</span>
                <br />
                {(rca as any)?.summary ?? "No RCA available for this slice yet. Try expanding filters or opening Anomaly Radar to select a flagged date."}
              </div>

              <Divider />

              <div>
                <span className="font-semibold">Confidence Level:</span>{" "}
                <Pill tone="warn">{Math.round(safeConfidence)}%</Pill>
              </div>

              <div>
                <span className="font-semibold">Decision Risk Assessment:</span>{" "}
                {safeVerdict === "Likely Data Artifact"
                  ? "High risk of misinformed business action if not validated."
                  : "Low structural data risk detected. Signal appears stable."}
              </div>

              <Divider />

              <div className="text-xs text-slate-400">
                Derived from anomaly scoring, cross-domain reconciliation, integrity signals, DQ score variance, and lineage analysis.
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Snapshot({
  last,
  kpis,
  week,
  topAnomaly,
  governanceScore,
}: {
  last: string;
  kpis: any;
  week: ReconRow[];
  topAnomaly: Anomaly | null;
  governanceScore: number;
}) {
  return (
    <div className="space-y-4">
      <SectionTitle title="Executive Snapshot" subtitle={`Latest date in slice: ${last} • Focus: Patient Starts integrity before democratization`} />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi
          label="Governance Health Index"
          value={`${governanceScore}/100`}
          delta="Composite of DQ, reconciliation & anomaly stability"
          tone={governanceScore > 85 ? "good" : governanceScore > 70 ? "warn" : "bad"}
        />
        <Kpi
          label="Clinical Patient Starts (7d)"
          value={kpis.clinical.toLocaleString()}
          delta={`${(kpis.clinicalDelta * 100).toFixed(1)}% vs prior 7d`}
          tone={kpis.clinicalDelta > 0.08 ? "warn" : "good"}
        />
        <Kpi
          label="Commercial NRx (7d)"
          value={kpis.nrx.toLocaleString()}
          delta={`${(kpis.nrxDelta * 100).toFixed(1)}% vs prior 7d`}
          tone={kpis.nrxDelta > 0.08 ? "good" : undefined}
        />
        <Kpi
          label="RWD Claims (7d)"
          value={kpis.claims.toLocaleString()}
          delta={`${(kpis.claimsDelta * 100).toFixed(1)}% vs prior 7d`}
          tone={kpis.claimsDelta < 0.03 && kpis.clinicalDelta > 0.1 ? "warn" : undefined}
        />
        <Kpi
          label="Supply Fill Rate (avg)"
          value={formatPct01(kpis.fill)}
          delta={`${(kpis.fillDelta * 100).toFixed(1)}% vs prior`}
          tone={Math.abs(kpis.fillDelta) < 0.01 ? "good" : undefined}
        />
      </div>

      <Card
        title="Trend (last 14 days)"
        right={
          topAnomaly ? (
            <Pill tone={verdictTone(topAnomaly.verdict) as any}>Top anomaly score {topAnomaly.score}/100</Pill>
          ) : (
            <Pill>No major anomalies</Pill>
          )
        }
      >
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={week}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fill: "#cbd5e1", fontSize: 11 }} />
              <YAxis tick={{ fill: "#cbd5e1", fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="clinical_starts" name="Clinical Starts" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="commercial_nrx" name="Commercial NRx" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="rwd_claims" name="RWD Claims" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="text-xs text-slate-400 mt-2">
          In the hero scenario, Clinical starts spike more than RWD claims and supply stays stable — a classic integrity signal.
        </div>
      </Card>
    </div>
  );
}

function AnomalyRadar({ anomalies }: { anomalies: Anomaly[] }) {
  const top = useMemo(() => [...anomalies].sort((a, b) => b.score - a.score).slice(0, 20), [anomalies]);
  return (
    <div className="space-y-4">
      <SectionTitle title="Anomaly Radar" subtitle="AI-driven detection across the slice (z-score + cross-domain mismatch cues)." />
      <Card title="Top anomalies">
        {top.length === 0 ? (
          <div className="text-sm text-slate-300">
            No anomalies detected for this slice. Try expanding filters (All Region / All Brand / All Therapy) or regenerate anomalies from reconciliation.
          </div>
        ) : (
          <div className="overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="text-xs text-slate-400">
                <tr>
                  <th className="text-left py-2 pr-3">Date</th>
                  <th className="text-left py-2 pr-3">Metric</th>
                  <th className="text-left py-2 pr-3">Score</th>
                  <th className="text-left py-2 pr-3">Verdict</th>
                  <th className="text-left py-2 pr-3">Evidence</th>
                </tr>
              </thead>
              <tbody>
                {top.map((a) => (
                  <tr key={a.id} className="border-t border-slate-800">
                    <td className="py-2 pr-3 text-slate-200">{a.date}</td>
                    <td className="py-2 pr-3 text-slate-200">{a.metric}</td>
                    <td className="py-2 pr-3">
                      <Pill tone={a.score >= 85 ? "bad" : "warn"}>{a.score}/100</Pill>
                    </td>
                    <td className="py-2 pr-3">
                      <Pill tone={verdictTone(a.verdict) as any}>{a.verdict}</Pill>
                    </td>
                    <td className="py-2 pr-3 text-slate-300">{a.evidence?.[0] ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function ReconciliationView({ rows }: { rows: ReconRow[] }) {
  const data = rows.map((r) => ({ date: r.date, "Clinical Starts": r.clinical_starts, "RWD Claims": r.rwd_claims, "Commercial NRx": r.commercial_nrx }));
  const latest = rows[rows.length - 1];
  const delta = latest ? (latest.clinical_starts - latest.rwd_claims) / Math.max(1, latest.rwd_claims) : 0;
  const alignScore = latest ? Math.max(0, 100 - Math.abs(delta) * 220) : 0;

  return (
    <div className="space-y-4">
      <SectionTitle title="Cross-Domain Reconciliation" subtitle="Do Clinical starts agree with RWD claims and Commercial demand?" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Kpi
          label="Alignment score"
          value={`${alignScore.toFixed(0)}/100`}
          delta={`Clinical vs RWD delta ${(delta * 100).toFixed(1)}%`}
          tone={alignScore >= 85 ? "good" : alignScore >= 70 ? "warn" : "bad"}
        />
        <Kpi label="Latest Clinical Starts" value={latest?.clinical_starts?.toLocaleString() ?? "—"} />
        <Kpi label="Latest RWD Claims" value={latest?.rwd_claims?.toLocaleString() ?? "—"} />
      </div>

      <Card title="Comparison trend (last 14 days)">
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fill: "#cbd5e1", fontSize: 11 }} />
              <YAxis tick={{ fill: "#cbd5e1", fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Clinical Starts" />
              <Bar dataKey="RWD Claims" />
              <Bar dataKey="Commercial NRx" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

function IntegrityView({ events }: { events: IntegrityEvent[] }) {
  const sorted = useMemo(() => [...events].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30), [events]);
  return (
    <div className="space-y-4">
      <SectionTitle title="Metric Integrity" subtitle="Why did this number change? Is the spike real?" />
      <Card title="Integrity signals">
        <div className="space-y-3">
          {sorted.map((e, idx) => (
            <div key={idx} className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-slate-100">{e.signal}</div>
                <div className="flex items-center gap-2">
                  <Pill tone={e.severity === "high" ? "bad" : e.severity === "medium" ? "warn" : "default"}>{e.severity.toUpperCase()}</Pill>
                  <span className="text-xs text-slate-400">{e.date}</span>
                </div>
              </div>
              <ul className="mt-2 text-sm text-slate-300 list-disc pl-5">{e.details.map((d, i) => (<li key={i}>{d}</li>))}</ul>
            </div>
          ))}
          {!sorted.length && <div className="text-sm text-slate-300">No integrity events for this slice.</div>}
        </div>
      </Card>
    </div>
  );
}

function RootCauseView({ rca, anomaly }: { rca: any; anomaly: Anomaly | null }) {
  return (
    <div className="space-y-4">
      <SectionTitle title="Root Cause Explainability" subtitle="Evidence-backed narrative before outliers propagate into decisions." />

      <Card title="RCA narrative" right={anomaly ? <Pill tone={verdictTone(anomaly.verdict) as any}>{anomaly.verdict}</Pill> : <Pill>—</Pill>}>
        <div className="text-sm text-slate-200 leading-relaxed">{rca?.headline ?? "No RCA headline available."}</div>
        <Divider />
        <div className="text-sm text-slate-200 leading-relaxed">{rca?.summary ?? "No RCA summary available."}</div>
      </Card>

      <Card title="Audit Trail Snapshot" right={<Pill tone="default">Governed</Pill>}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-xs text-slate-400 mb-2">Pipeline & freshness</div>
            <div className="text-slate-200">• Upstream job rerun detected: <b>ETL_PATIENT_STARTS</b></div>
            <div className="text-slate-200">• SLA variance: <b>+3.2 hours</b> (late-arriving feed)</div>
            <div className="text-slate-200">• Source lag: <b>Claims feed T+2</b> vs Clinical T+0</div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-xs text-slate-400 mb-2">Governance & ownership</div>
            <div className="text-slate-200">• Mapping revision: <b>CONCEPT_MAP_v12</b></div>
            <div className="text-slate-200">• Metric owner: <b>Clinical Data Products</b></div>
            <div className="text-slate-200">• Auto-alert sent to: <b>Data Steward + Domain Lead</b></div>
          </div>
        </div>

        <Divider />

        <div className="flex flex-wrap gap-2">
          <Pill tone="default">Lineage Verified</Pill>
          <Pill tone="default">DQ Checks Passed/Failed Logged</Pill>
          <Pill tone="default">Audit-ready Evidence</Pill>
          <Pill tone="default">Actionable Owner Routing</Pill>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Evidence">
          <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1">
            {(rca?.evidence ?? []).map((e: string, i: number) => (<li key={i}>{e}</li>))}
          </ul>
        </Card>

        <Card title="Likely causes (with confidence)">
          <div className="space-y-2">
            {(rca?.likely_causes ?? []).map((c: any, i: number) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <div className="text-sm text-slate-200">{c.label}</div>
                <Pill tone={c.confidence >= 70 ? "warn" : "default"}>{c.confidence}%</Pill>
              </div>
            ))}
          </div>

          <Divider />

          <Card title="Blast radius">
            <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1">
              {(rca?.blast_radius ?? []).map((b: string, i: number) => (<li key={i}>{b}</li>))}
            </ul>
          </Card>
        </Card>
      </div>

      <Card title="Recommended actions">
        <ul className="text-sm text-slate-300 list-disc pl-5 space-y-1">
          {(rca?.recommended_actions ?? []).map((a: string, i: number) => (<li key={i}>{a}</li>))}
        </ul>
        <Divider />
        <div className="text-xs text-slate-400">{rca?.disclaimer ?? "AI-generated based on synthetic, governed demo data. Not for clinical or commercial decision-making."}</div>
      </Card>
    </div>
  );
}

function ScoreAndLineage({ dq, lineage }: { dq: DQScore[]; lineage: LineageNode }) {
  const last = useMemo(() => latestDate(dq), [dq]);
  const lastScores = useMemo(() => dq.filter((d) => d.date === last).sort((a, b) => a.overall - b.overall), [dq, last]);
  return (
    <div className="space-y-4">
      <SectionTitle title="Automated DQ Scoring & Lineage" subtitle={`Latest DQ snapshot: ${last} • Trusted, traceable, AI-ready data.`} />
      <Card title="DQ scorecard (latest)">
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                <th className="text-left py-2 pr-3">Domain</th>
                <th className="text-left py-2 pr-3">Dataset</th>
                <th className="text-left py-2 pr-3">Overall</th>
                <th className="text-left py-2 pr-3">Completeness</th>
                <th className="text-left py-2 pr-3">Consistency</th>
                <th className="text-left py-2 pr-3">Top failure</th>
              </tr>
            </thead>
            <tbody>
              {lastScores.map((d, i) => (
                <tr key={i} className="border-t border-slate-800">
                  <td className="py-2 pr-3 text-slate-200">{d.domain}</td>
                  <td className="py-2 pr-3 text-slate-200">{d.dataset}</td>
                  <td className="py-2 pr-3">
                    <Pill tone={dqTone(d.overall) as any}>{d.overall}/100</Pill>
                  </td>
                  <td className="py-2 pr-3 text-slate-300">{d.completeness}</td>
                  <td className="py-2 pr-3 text-slate-300">{d.consistency}</td>
                  <td className="py-2 pr-3 text-slate-300">{d.top_failures?.[0] ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Lineage (hero metric: Patient Starts)">
        <div className="text-sm text-slate-200">
          <div className="font-semibold">{lineage.metric}</div>
          <div className="text-slate-300 mt-1">{lineage.semantic_definition}</div>
        </div>

        <Divider />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-xs text-slate-400 mb-2">Upstream datasets</div>
            <ul className="list-disc pl-5 text-slate-300 space-y-1">{lineage.upstream_datasets.map((u, i) => (<li key={i}>{u}</li>))}</ul>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-xs text-slate-400 mb-2">Jobs</div>
            <ul className="list-disc pl-5 text-slate-300 space-y-1">
              {lineage.jobs.map((j, i) => (
                <li key={i}>
                  <span className="text-slate-200 font-semibold">{j.name}</span> — {j.schedule} — last run: {j.last_run}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Divider />

        <div className="flex flex-wrap gap-2 text-sm">
          <Pill>Owner: {lineage.owner.team}</Pill>
          <Pill>SLA: {lineage.sla}</Pill>
          <Pill>Last refresh: {lineage.last_refresh}</Pill>
        </div>
      </Card>
    </div>
  );
}