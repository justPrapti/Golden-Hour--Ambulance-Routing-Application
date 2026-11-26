"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ambulance, AlertTriangle, Building2, Clock, Siren, Activity, Play, Pause, Plus, CloudRain, Gauge, Ban } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartHeader, INK, ORANGE, axisProps, gridProps, tooltipProps } from "@/components/chart-kit";
import { HeroBanner, TrendChart, DemandChart, EtaCurve, ReadinessDonut } from "@/components/analytics";
import { ResourceStrip, RegionCapacity, SpecialistCoverage, FleetStatus, EquipmentBoard, CaseMix, ActivityFeed, Hotspots, DataTrust } from "@/components/insights";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, SimBadge } from "@/components/ui";
import { MapView, MapLegend } from "@/components/map-view";
import { usePoll } from "@/lib/use-poll";
import { EMERGENCY_TYPES } from "@/lib/engine/requirements";
import { ageLabel, fmtMin, SEVERITY_STYLE, cn } from "@/lib/utils";

function Stat({ icon: Icon, label, value, sub, tone, hero }) {
  return (
    <Card className={hero ? "hero-card" : undefined}>
      <CardBody className="flex items-start gap-3">
        <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-md", hero ? "bg-white/20 text-white" : tone === "bad" ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" : "bg-muted")}>
          <Icon size={18} />
        </div>
        <div className="min-w-0">
          <div className="text-3xl font-semibold leading-none tracking-tight">{value}</div>
          <div className={cn("mt-1 text-xs", hero ? "text-white/80" : "text-muted-foreground")}>{label}</div>
          {sub && <div className={cn("text-[11px]", hero ? "text-emerald-200" : "text-muted-foreground")}>{sub}</div>}
        </div>
      </CardBody>
    </Card>
  );
}

export default function Dashboard() {
  const { data, error, reload } = usePoll("/api/dashboard", 4000);
  const [auto, setAuto] = useState(false);

  // Simulated "live feed": nudges hospital availability so the dashboard visibly updates.
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => fetch("/api/simulate", { method: "POST" }).then(reload), 6000);
    return () => clearInterval(t);
  }, [auto, reload]);

  const routes = useMemo(
    () => (data?.cases || []).filter((c) => c.route).map((c) => ({ coords: c.route, color: "#1f7a4d", weight: 5, label: `${c.patientCode} → ${c.destination?.name}` })),
    [data],
  );
  const recommendedIds = useMemo(() => (data?.cases || []).map((c) => c.destination?.id ?? c.recommended?.id).filter(Boolean), [data]);
  const chart = useMemo(
    () => (data?.hospitals || []).filter((h) => h.icuTotal != null).map((h) => ({ name: h.name.replace(/ Hospital.*| Super.*/, ""), "ICU free": h.icuAvailable ?? 0, "ICU occupied": Math.max(0, h.icuTotal - (h.icuAvailable ?? 0)) })).sort((a, b) => b["ICU free"] - a["ICU free"]),
    [data],
  );

  if (!data) return <div className="text-sm text-muted-foreground">{error ? `Could not load dashboard: ${error}` : "Loading dashboard…"}</div>;
  const { stats, alerts, hospitals, ambulances, cases, hazards, trafficZones, context } = data;
  const noFeed = hospitals.filter((h) => h.icuTotal == null).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Emergency dispatch dashboard</h1>
          <p className="text-sm text-muted-foreground">Mumbai · refreshes every 4 s{error && <span className="ml-2 text-danger">· connection lost, showing last data</span>}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info"><Gauge size={12} /> {context.peakLabel} (simulated)</Badge>
          {context.monsoonMode && <Badge tone="info"><CloudRain size={12} /> Monsoon scenario</Badge>}
          {context.closureMode && <Badge tone="neutral"><Ban size={12} /> Closure scenario</Badge>}
          <Button variant="outline" size="sm" onClick={() => setAuto((a) => !a)}>
            {auto ? <Pause size={14} /> : <Play size={14} />} {auto ? "Stop simulated feed" : "Run simulated hospital feed"}
          </Button>
          <Link href="/cases/new"><Button size="sm"><Plus size={14} /> New emergency</Button></Link>
        </div>
      </div>

      <HeroBanner data={data} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat hero icon={Ambulance} label="Active ambulances" value={`${stats.activeAmbulances}/${stats.totalAmbulances}`} sub={`${stats.availableAmbulances} free`} />
        <Stat icon={Siren} label="Active emergencies" value={stats.activeCases} sub={`${stats.criticalCases} critical`} tone={stats.criticalCases ? "bad" : undefined} />
        <Stat icon={Building2} label="Hospitals available" value={stats.availableHospitals} sub={`of ${hospitals.length}`} />
        <Stat icon={Building2} label="At full capacity" value={stats.fullHospitals} tone={stats.fullHospitals ? "bad" : undefined} />
        <Stat icon={Clock} label="Avg. est. response time" value={stats.avgResponseMin == null ? "—" : fmtMin(stats.avgResponseMin)} sub="simulated estimate" />
        <Stat icon={AlertTriangle} label="Critical alerts" value={alerts.filter((a) => a.level === "critical").length} tone={alerts.some((a) => a.level === "critical") ? "bad" : undefined} />
      </div>

      <ResourceStrip a={data.analytics} history={data.history} />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Live map</CardTitle>
            <div className="flex gap-1"><SimBadge>Traffic simulated</SimBadge><SimBadge>Ambulances simulated</SimBadge></div>
          </CardHeader>
          <CardBody className="space-y-2">
            <MapView hospitals={hospitals} ambulances={ambulances} cases={cases} hazards={hazards} zones={trafficZones} routes={routes} recommendedIds={recommendedIds} peak={context.peakFactor} height={540} />
            <MapLegend />
            <p className="text-[11px] text-muted-foreground">Blue-outlined hospitals are the current recommended / selected destinations. Congestion and flooding overlays are simulated, not live traffic.</p>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-1"><AlertTriangle size={14} /> Alerts</CardTitle></CardHeader>
            <CardBody className="max-h-52 space-y-2 overflow-auto">
              {alerts.length === 0 && <p className="text-sm text-muted-foreground">No active alerts.</p>}
              {alerts.map((a, i) => (
                <div key={i} className={cn("rounded-md border-l-4 px-3 py-2 text-sm", a.level === "critical" ? "border-red-600 bg-red-50 dark:bg-red-950/40" : a.level === "warning" ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40" : "border-primary bg-primary/10")}>
                  {a.caseId ? <Link href={`/cases/${a.caseId}`} className="hover:underline">{a.text}</Link> : a.text}
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-1"><Activity size={14} /> Active emergencies</CardTitle></CardHeader>
            <CardBody className="max-h-64 space-y-2 overflow-auto">
              {cases.length === 0 && <p className="text-sm text-muted-foreground">No active cases. Register one to see hospital matching.</p>}
              {cases.map((c) => (
                <Link key={c.id} href={`/cases/${c.id}`} className="block rounded-md border border-border p-2 text-sm hover:bg-muted">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{c.patientCode}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", SEVERITY_STYLE[c.severity])}>{c.severity}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{EMERGENCY_TYPES[c.type]?.label} · {c.locationText}</div>
                  <div className="mt-1 text-xs">
                    {c.destination ? <>→ <b>{c.destination.name}</b> · ETA {fmtMin(c.destination.etaMin)}</> : c.recommended ? <>Recommended: <b>{c.recommended.name}</b> · ETA {fmtMin(c.recommended.etaMin)} <span className="text-warn">(not dispatched)</span></> : <span className="text-danger">No eligible hospital</span>}
                  </div>
                </Link>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>ICU capacity by hospital</CardTitle><SimBadge /></CardHeader>
          <CardBody>
            <ChartHeader title="Free vs occupied ICU beds" subtitle="Hospitals with a bed feed, most free beds first" legend={[["Free", ORANGE], ["Occupied", INK]]} />
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: -20, bottom: 40 }} barCategoryGap="28%">
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="name" interval={0} angle={-40} textAnchor="end" height={70} {...axisProps} />
                  <YAxis {...axisProps} />
                  <Tooltip {...tooltipProps} />
                  <Bar dataKey="ICU free" stackId="a" fill={ORANGE} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="ICU occupied" stackId="a" fill={INK} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {noFeed > 0 && <p className="text-xs text-muted-foreground">{noFeed} hospital(s) have no ICU feed and are not shown; the engine treats their availability as unknown, not available.</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader><CardTitle>Hospital data freshness</CardTitle><SimBadge /></CardHeader>
          <CardBody className="max-h-80 overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="pb-1">Hospital</th><th>Status</th><th>ICU</th><th>Updated</th></tr></thead>
              <tbody>
                {hospitals.map((h) => (
                  <tr key={h.id} className="border-t border-border">
                    <td className="py-1.5 pr-2"><Link href={`/hospitals/${h.id}`} className="hover:underline">{h.name}</Link></td>
                    <td><Badge tone={h.readiness == null ? "neutral" : h.full ? "bad" : h.readiness === "LIMITED" ? "warn" : "ok"}>{h.readiness ?? "unknown"}</Badge></td>
                    <td>{h.icuAvailable ?? "?"}/{h.icuTotal ?? "?"}</td>
                    <td className={cn("text-xs", h.ageMin > 60 && "font-medium text-warn")}>{ageLabel(h.ageMin)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2"><TrendChart history={data.history} fleet={stats.totalAmbulances} /></div>
        <ReadinessDonut a={data.analytics} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DemandChart history={data.history} />
        <EtaCurve />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <RegionCapacity a={data.analytics} />
        <SpecialistCoverage a={data.analytics} />
        <FleetStatus a={data.analytics} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <CaseMix a={data.analytics} />
        <ActivityFeed a={data.analytics} />
        <Hotspots a={data.analytics} context={context} hazards={hazards} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <EquipmentBoard a={data.analytics} />
        <DataTrust a={data.analytics} total={hospitals.length} />
        <Card>
          <CardHeader><CardTitle>How a recommendation is made</CardTitle></CardHeader>
          <CardBody className="space-y-1.5 text-xs text-muted-foreground">
            {["1. Reject hospitals that cannot treat: no department, no ICU bed, no on-duty specialist, essential kit gone, no passable route.", "2. Score the rest: capability 25, beds 20, specialist 15, equipment 10, readiness 10, travel 15, traffic 5 (editable).", "3. Treat unknown as unavailable; discount stale data; flag a phone check.", "4. Send a privacy-minimised pre-alert; if declined, re-rank and redirect instantly.", "Decision support only: crews and dispatchers stay in control."].map((t) => <p key={t}>{t}</p>)}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
