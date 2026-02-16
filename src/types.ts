export type Domain = "Clinical (OMOP)" | "Commercial" | "Supply Chain" | "RWD";
export type TabId = "snapshot" | "anomalies" | "reconcile" | "integrity" | "rca" | "scorelineage";
export type Severity = "low" | "medium" | "high";
export type Anomaly = { id: string; date: string; domain: Domain; metric: string; region: string; therapy: string; brand: string; score: number; z: number;
  verdict: "Likely Real" | "Likely Data Artifact" | "Needs Review"; evidence: string[]; likely_causes: { label: string; confidence: number }[]; };
export type ReconRow = { date: string; region: string; therapy: string; brand: string; commercial_nrx: number; clinical_starts: number; rwd_claims: number; supply_fill_rate: number; };
export type IntegrityEvent = { date: string; region: string; therapy: string; brand: string; signal: string; severity: Severity; details: string[]; };
export type DQScore = { date: string; domain: Domain; dataset: string; completeness: number; validity: number; uniqueness: number; timeliness: number; consistency: number; overall: number; top_failures: string[]; };
export type LineageNode = { metric: string; semantic_definition: string; upstream_datasets: string[]; jobs: { name: string; schedule: string; last_run: string }[]; owner: { team: string; email: string }; sla: string; last_refresh: string; };
