import React from "react";
export function Card({ title, children, right }: { title?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-900/60 border border-slate-800 shadow-soft p-4">
      {(title || right) && (
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>{title && <div className="text-sm font-semibold text-slate-100">{title}</div>}</div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}
export function Pill({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "good" | "warn" | "bad" }) {
  const cls =
    tone === "good" ? "bg-emerald-500/15 text-emerald-200 border-emerald-500/30"
    : tone === "warn" ? "bg-amber-500/15 text-amber-200 border-amber-500/30"
    : tone === "bad" ? "bg-rose-500/15 text-rose-200 border-rose-500/30"
    : "bg-slate-700/30 text-slate-200 border-slate-600/30";
  return <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs border ${cls}`}>{children}</span>;
}
export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[]; }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-slate-300">{label}</span>
      <select className="bg-slate-950/40 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-600" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (<option key={o} value={o} className="bg-slate-950">{o}</option>))}
      </select>
    </label>
  );
}
export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-3">
      <div className="text-lg font-semibold">{title}</div>
      {subtitle && <div className="text-sm text-slate-300 mt-1">{subtitle}</div>}
    </div>
  );
}
export function Kpi({ label, value, delta, tone }: { label: string; value: string; delta?: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
      {delta && <div className="mt-2"><Pill tone={tone ?? "default"}>{delta}</Pill></div>}
    </div>
  );
}
export function Divider(){ return <div className="h-px bg-slate-800 my-3" />; }
