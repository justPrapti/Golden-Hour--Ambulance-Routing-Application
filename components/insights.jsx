"use client";
// Reusable insight panels fed by /api/dashboard (`analytics`). Styled to the shared chart kit.
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Ambulance, Droplets, HeartPulse, Stethoscope, Wind, Clock, Database, WifiOff, ShieldCheck, BellRing, Siren, Flame, CloudRain } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle, Badge, SimBadge } from "@/components/ui";
import { ChartHeader, INK, ORANGE, axisProps, gridProps, tooltipProps } from "@/components/chart-kit";
import { ageLabel, cn } from "@/lib/utils";
import { Sparkline } from "@/components/analytics";

export function MiniStat({ icon: Icon, label, value, sub, tone, spark, sparkKey }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3.5 shadow-[0_2px_10px_-4px_rgba(16,60,38,0.12)]">
      <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", tone === "bad" ? "bg-red-100 text-red-700" : tone === "warn" ? "bg-amber-100 text-amber-800" : "bg-primary/10 text-primary")}><Icon size={17} /></div>
      <div className="min-w-0">
        <div className="text-xl font-semibold leading-none tracking-tight">{value}</div>
        <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{label}</div>
        {sub && <div className="truncate text-[10px] text-muted-foreground">{sub}</div>}
      </div>
      {spark && <div className="ml-auto w-16 shrink-0"><Sparkline data={spark} dataKey={sparkKey} height={32} /></div>}
    </div>
  );
}

/** Row of city-wide resource stats. */
export function ResourceStrip({ a, history = [] }) {
  const eq = (k) => a.equipment.find((e) => e.key === k);
  const vent = eq("VENTILATOR"), blood = eq("BLOOD"), ct = eq("CT_SCAN");
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <MiniStat icon={HeartPulse} label="City ICU occupancy" value={a.icuOccupancy == null ? "—" : `${a.icuOccupancy}%`} spark={history} sparkKey="icuOcc" sub={`${a.icuFree} free of ${a.icuTot} beds`} tone={a.icuOccupancy > 90 ? "warn" : undefined} />
      <MiniStat icon={Wind} label="Ventilators free" value={vent.avail} sub={`of ${vent.total} · ${vent.unknown} unknown`} />
      <MiniStat icon={Droplets} label="Blood units (reported)" value={blood.avail} sub={`${blood.unknown} hospitals unknown`} />
      <MiniStat icon={Stethoscope} label="Specialists on duty" value={a.specialistsOnDuty} sub="across all hospitals" />
      <MiniStat icon={Clock} label="Stale feeds (>1 h)" value={a.staleFeeds} sub="discounted by engine" tone={a.staleFeeds ? "warn" : undefined} />
      <MiniStat icon={WifiOff} label="Hospitals with no feed" value={a.noFeed} sub="treated as unknown" tone={a.noFeed ? "warn" : undefined} />
    </div>
  );
}

export function RegionCapacity({ a }) {
  const data = a.regions.map((r) => ({ name: r.name, Free: r.icuFree, Occupied: r.icuTotal - r.icuFree }));
  return (
    <Card>
      <CardHeader><CardTitle>ICU capacity by region</CardTitle><SimBadge /></CardHeader>
      <CardBody>
        <ChartHeader title="Where critical-care beds are" subtitle="Specialist capacity concentrates in south and central Mumbai" legend={[["Free", ORANGE], ["Occupied", INK]]} />
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -20 }} barCategoryGap="30%">
              <CartesianGrid {...gridProps} /><XAxis dataKey="name" {...axisProps} /><YAxis {...axisProps} /><Tooltip {...tooltipProps} />
              <Bar dataKey="Free" stackId="r" fill={ORANGE} /><Bar dataKey="Occupied" stackId="r" fill={INK} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted-foreground sm:grid-cols-3">
          {a.regions.map((r) => <div key={r.name}><b className="text-foreground">{r.name}</b>: {r.hospitals} hosp · {r.full} full{r.noFeed ? ` · ${r.noFeed} no feed` : ""}</div>)}
        </div>
      </CardBody>
    </Card>
  );
}

export function SpecialistCoverage({ a }) {
  const data = a.specialists.map((s) => ({ name: s.name, Available: s.available, Busy: s.busy, "Off duty": s.off, Unknown: s.unknown }));
  return (
    <Card>
      <CardHeader><CardTitle>Specialist coverage</CardTitle><SimBadge /></CardHeader>
      <CardBody>
        <ChartHeader title="Doctors by status, city-wide" subtitle="Unknown is never counted as available" legend={[["Available", ORANGE], ["Busy", INK], ["Off duty", "#a8a8ae"], ["Unknown", "#e9e2da"]]} />
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ left: 10 }} barCategoryGap="28%">
              <CartesianGrid {...gridProps} horizontal={false} vertical /><XAxis type="number" {...axisProps} />
              <YAxis type="category" dataKey="name" width={100} {...axisProps} tick={{ fontSize: 11, fill: "#55555b" }} /><Tooltip {...tooltipProps} />
              <Bar dataKey="Available" stackId="s" fill={ORANGE} stroke="#fff" strokeWidth={2} /><Bar dataKey="Busy" stackId="s" fill={INK} stroke="#fff" strokeWidth={2} />
              <Bar dataKey="Off duty" stackId="s" fill="#a8a8ae" stroke="#fff" strokeWidth={2} /><Bar dataKey="Unknown" stackId="s" fill="#e9e2da" stroke="#fff" strokeWidth={2} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardBody>
    </Card>
  );
}

export function FleetStatus({ a }) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-1"><Ambulance size={14} /> Fleet by operator</CardTitle><SimBadge /></CardHeader>
      <CardBody className="space-y-4">
        {a.fleet.map((f) => {
          const total = f.available + f.busy;
          return (
            <div key={f.operator}>
              <div className="mb-1 flex justify-between text-sm"><b>{{ "108": "108 government", BMC: "BMC", PRIVATE: "Private operators" }[f.operator] || f.operator}</b><span className="text-muted-foreground">{f.available} free · {f.busy} busy</span></div>
              <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                <div className="bg-primary" style={{ width: `${(f.busy / total) * 100}%` }} />
                <div className="hatch flex-1" />
              </div>
            </div>
          );
        })}
        <div className="flex gap-4 text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-primary" /> On a case</span><span className="flex items-center gap-1"><i className="hatch inline-block h-2 w-2 rounded-full" /> Free</span></div>
        <p className="text-[11px] text-muted-foreground">No operator currently shares a live view of hospital readiness; this panel shows what a unified 108 + BMC + private picture would look like.</p>
      </CardBody>
    </Card>
  );
}

export function EquipmentBoard({ a }) {
  return (
    <Card>
      <CardHeader><CardTitle>Critical resources, city-wide</CardTitle><SimBadge /></CardHeader>
      <CardBody className="space-y-2.5">
        {a.equipment.map((e) => (
          <div key={e.key}>
            <div className="flex justify-between text-xs"><span>{e.label}</span><span className="tabular-nums text-muted-foreground">{e.avail} / {e.total || "?"}{e.unknown ? ` · ${e.unknown} unknown` : ""}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${e.total ? Math.min(100, (e.avail / e.total) * 100) : 0}%` }} /></div>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

export function CaseMix({ a }) {
  const sev = a.caseMix.severity;
  return (
    <Card>
      <CardHeader><CardTitle>Case mix</CardTitle><Badge>{a.caseMix.total} total · {a.caseMix.completed} completed</Badge></CardHeader>
      <CardBody>
        <div className="mb-3 grid grid-cols-3 gap-2 text-center">
          {[["Critical", sev.CRITICAL, "bg-red-600 text-white"], ["High", sev.HIGH, "bg-orange-500 text-white"], ["Moderate", sev.MODERATE, "bg-amber-400 text-amber-950"]].map(([l, v, c]) => (
            <div key={l} className={cn("rounded-2xl py-2", c)}><div className="text-xl font-semibold leading-none">{v}</div><div className="text-[10px] opacity-90">{l}</div></div>
          ))}
        </div>
        <div className="h-36">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={a.caseMix.type} margin={{ left: -25 }} barCategoryGap="35%">
              <CartesianGrid {...gridProps} /><XAxis dataKey="name" {...axisProps} tick={{ fontSize: 9, fill: "#8b8b92" }} interval={0} tickFormatter={(v) => v.split(" ")[0]} /><YAxis allowDecimals={false} {...axisProps} /><Tooltip {...tooltipProps} />
              <Bar dataKey="value" name="Cases" fill={ORANGE} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardBody>
    </Card>
  );
}

export function ActivityFeed({ a }) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-1"><Activity size={14} /> Live activity</CardTitle></CardHeader>
      <CardBody className="max-h-72 space-y-2.5 overflow-auto">
        {a.activity.length === 0 && <p className="text-sm text-muted-foreground">Nothing yet.</p>}
        {a.activity.map((e, i) => (
          <div key={i} className="flex gap-2.5 text-xs">
            <div className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", e.kind === "case" ? "bg-red-100 text-red-700" : "bg-primary/10 text-primary")}>{e.kind === "case" ? <Siren size={12} /> : <BellRing size={12} />}</div>
            <div className="min-w-0"><div>{e.text}</div><div className="text-[10px] text-muted-foreground">{ageLabel((Date.now() - new Date(e.t).getTime()) / 60000)}</div></div>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

export function Hotspots({ a, context, hazards }) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-1"><Flame size={14} /> Congestion & road hazards</CardTitle><SimBadge>Simulated</SimBadge></CardHeader>
      <CardBody className="space-y-2.5">
        <div className="text-[11px] text-muted-foreground">{context.peakLabel} · profile {context.trafficProfile}</div>
        {a.hotspots.slice(0, 6).map((h) => (
          <div key={h.name}>
            <div className="flex justify-between text-xs"><span>{h.name}</span><span className="tabular-nums">{h.pct}%</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${h.pct}%`, background: h.pct > 60 ? INK : ORANGE }} /></div>
          </div>
        ))}
        <div className="border-t border-border pt-2 text-xs">
          <div className="mb-1 flex items-center gap-1 font-medium"><CloudRain size={12} /> Active hazards ({hazards.length})</div>
          {hazards.length === 0 ? <span className="text-muted-foreground">None. Turn on Monsoon or Closure in Engine &amp; scenarios.</span> : hazards.map((h) => <div key={h.id} className="text-muted-foreground">• {h.name}</div>)}
        </div>
      </CardBody>
    </Card>
  );
}

export function DataTrust({ a, total }) {
  const rows = [
    ["Hospitals with a bed feed", total - a.noFeed, `${total}`],
    ["Manually updated by hospital", a.manualUpdates, `${total}`],
    ["Verified against a real source", 0, `${total}`],
  ];
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-1"><ShieldCheck size={14} /> Data trust</CardTitle></CardHeader>
      <CardBody className="space-y-2 text-xs">
        {rows.map(([l, v, t]) => (<div key={l} className="flex justify-between"><span>{l}</span><b className="tabular-nums">{v}/{t}</b></div>))}
        <p className="text-[11px] text-muted-foreground"><Database size={11} className="mr-1 inline" />All availability figures are simulated. Hospitals without a live feed are scored as <b>unknown</b>, discounted when stale, and flagged for a phone check before arrival.</p>
      </CardBody>
    </Card>
  );
}

/** Compact snapshot used on side panels of other pages. */
export function CitySnapshot({ data }) {
  const top = [...data.hospitals].filter((h) => h.icuAvailable != null).sort((a, b) => b.icuAvailable - a.icuAvailable).slice(0, 4);
  return (
    <Card>
      <CardHeader><CardTitle>City snapshot</CardTitle><Badge tone="info">{data.context.peakLabel}</Badge></CardHeader>
      <CardBody className="space-y-3 text-sm">
        <div className="grid grid-cols-3 gap-2 text-center">
          {[[data.stats.availableAmbulances, "Free ambulances"], [data.stats.availableHospitals, "Hospitals open"], [data.stats.activeCases, "Active cases"]].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-muted py-2"><div className="text-xl font-semibold leading-none">{v}</div><div className="mt-0.5 text-[10px] text-muted-foreground">{l}</div></div>
          ))}
        </div>
        <div>
          <div className="mb-1 text-xs font-semibold">Most ICU beds free right now</div>
          {top.map((h) => (<Link key={h.id} href={`/hospitals/${h.id}`} className="flex justify-between border-t border-border py-1.5 text-xs hover:text-primary"><span>{h.name}</span><b>{h.icuAvailable} free</b></Link>))}
        </div>
        <p className="text-[11px] text-muted-foreground">Pin the patient on the map, pick severity, and the engine ranks hospitals by readiness, not distance.</p>
      </CardBody>
    </Card>
  );
}
