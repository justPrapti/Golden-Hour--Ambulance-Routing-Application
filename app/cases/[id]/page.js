"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BellRing, Check, ChevronDown, ChevronUp, Clock, Phone, RefreshCw, Route as RouteIcon, ShieldAlert, X, HelpCircle, Navigation } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CaseEtaWhatIf } from "@/components/analytics";
import { ChartHeader, PALETTE, axisProps, gridProps, tooltipProps } from "@/components/chart-kit";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, SimBadge } from "@/components/ui";
import { MapView, MapLegend } from "@/components/map-view";
import { usePoll } from "@/lib/use-poll";
import { EQUIPMENT, SPECIALISTS } from "@/lib/engine/requirements";
import { ageLabel, cn, fmtMin, SEVERITY_STYLE } from "@/lib/utils";

const RANK_COLORS = ["#0f4d31", "#2f9e6b", "#8fd0b0"];
const COMP_COLORS = { medicalCapability: PALETTE[0], bedAvailability: PALETTE[1], specialistAvailability: PALETTE[2], equipmentAvailability: PALETTE[3], readiness: PALETTE[4], travelTime: PALETTE[5], trafficRoad: PALETTE[6] };
const STATUS_ICON = { ok: <Check size={13} className="text-ok" />, warn: <AlertTriangle size={13} className="text-warn" />, bad: <X size={13} className="text-danger" />, unknown: <HelpCircle size={13} className="text-muted-foreground" /> };
const CONF_TONE = { HIGH: "ok", MEDIUM: "warn", LOW: "bad" };

function Breakdown({ r }) {
  return (
    <div className="mt-2 space-y-1.5 rounded-md bg-muted/60 p-2">
      {r.components.map((c) => (
        <div key={c.key} className="text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 font-medium">{STATUS_ICON[c.status]} {c.label} <span className="font-normal text-muted-foreground">({c.weight}%)</span></span>
            <span className="tabular-nums">{c.points.toFixed(1)} pts</span>
          </div>
          <div className="my-0.5 h-1.5 overflow-hidden rounded bg-border"><div className="h-full" style={{ width: `${c.value * 100}%`, background: COMP_COLORS[c.key] }} /></div>
          <div className="text-muted-foreground">{c.detail}</div>
        </div>
      ))}
    </div>
  );
}

function RecCard({ r, i, focused, onFocus, onDispatch, selected, busy, alert }) {
  const [open, setOpen] = useState(i === 0);
  return (
    <div className={cn("rounded-2xl border p-4", focused ? "border-primary ring-2 ring-primary/30" : "border-border", selected && "bg-primary/5")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white" style={{ background: RANK_COLORS[i] }}>{r.rank}</span>
            <span className="font-semibold">{r.name}</span>
            {selected && <Badge tone="info"><BellRing size={11} /> Pre-alerted</Badge>}
          </div>
          <div className="text-xs text-muted-foreground">{r.area} · {r.ownership} · data {ageLabel(r.dataAgeMin)} <SimBadge /></div>
        </div>
        <div className="text-right"><div className="text-2xl font-bold leading-none">{r.score.toFixed(0)}</div><div className="text-[10px] text-muted-foreground">/ 100</div></div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <span className="flex items-center gap-1 font-medium"><Clock size={14} /> {fmtMin(r.etaMin)}</span>
        <span className="text-muted-foreground">{r.distanceKm} km</span>
        {r.etaMin - r.baseEtaMin >= 1 && <span className="text-xs text-warn">+{(r.etaMin - r.baseEtaMin).toFixed(0)} min simulated congestion</span>}
        {r.routeSource === "ESTIMATE" && <Badge tone="warn">Estimated (no routing)</Badge>}
        <Badge tone={CONF_TONE[r.confidence]}>Confidence {r.confidence.toLowerCase()}</Badge>
        {r.bedAtArrival != null && <Badge tone={r.bedAtArrival >= 0.7 ? "ok" : r.bedAtArrival >= 0.5 ? "warn" : "bad"}>AI: bed free on arrival {Math.round(r.bedAtArrival * 100)}%</Badge>}
      </div>
      {r.verifyByPhone && <div className="mt-2 flex items-center gap-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><Phone size={12} /> Data incomplete or stale – confirm availability by phone before arrival.</div>}
      <ul className="mt-2 space-y-0.5 text-xs">
        {r.reasons.slice(0, 5).map((x) => <li key={x} className="flex gap-1"><Check size={12} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}
        {r.flags.map((x) => <li key={x} className="flex gap-1 text-warn"><AlertTriangle size={12} className="mt-0.5 shrink-0" />{x}</li>)}
      </ul>
      {alert && <div className="mt-2 text-xs">Pre-alert status: <b>{alert.status}</b></div>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant={i === 0 && !selected ? "default" : "outline"} disabled={busy || selected} onClick={() => onDispatch(r)}>
          <BellRing size={14} /> {selected ? "Pre-alert sent" : i === 0 ? "Dispatch & send pre-alert" : "Select this hospital instead"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onFocus}><RouteIcon size={14} /> Show route</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)}>{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Why this score</Button>
      </div>
      {open && <Breakdown r={r} />}
    </div>
  );
}

export default function CasePage({ params }) {
  const { id } = use(params);
  const { data: c, error, reload } = usePoll(`/api/cases/${id}`, 6000);
  const { data: hospitals } = usePoll("/api/dashboard", 15000);
  const [focusId, setFocusId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showOthers, setShowOthers] = useState(false);
  const [toast, setToast] = useState(null);

  const rec = c?.recommendation;
  const activeAlert = c?.preAlerts?.filter((p) => p.status === "SENT" || p.status === "ACCEPTED").at(-1);
  const selectedId = c?.selectedHospitalId;
  const focus = focusId ?? selectedId ?? rec?.top?.[0]?.hospitalId;
  const all = useMemo(() => (rec ? [...rec.ranked, ...rec.rejected] : []), [rec]);

  const routes = useMemo(() => {
    if (!rec) return [];
    const out = [];
    rec.top.forEach((r, i) => {
      const sel = r.routes?.find((x) => x.selected);
      if (sel && r.hospitalId !== focus) out.push({ coords: sel.coords, color: RANK_COLORS[i], weight: 3, opacity: 0.55, label: `#${r.rank} ${r.name} · ${fmtMin(r.etaMin)}` });
    });
    const f = all.find((x) => x.hospitalId === focus);
    f?.routes?.forEach((x) => {
      if (x.selected) out.push({ coords: x.coords, color: x.blocked ? "#dc2626" : "#1f7a4d", weight: 7, label: `Selected route: ${fmtMin(x.adjustedMin)} (${x.distanceKm.toFixed(1)} km) after simulated traffic` });
      else out.push({ coords: x.coords, color: x.blocked ? "#dc2626" : "#64748b", dashed: true, weight: 4, label: `Alternative: ${fmtMin(x.adjustedMin)} (${x.distanceKm.toFixed(1)} km)${x.blocked ? " · crosses impassable area" : ""}` });
    });
    const n = rec.nearest;
    if (n && !n.isTopChoice) {
      const nr = all.find((x) => x.hospitalId === n.hospitalId)?.routes?.find((x) => x.selected);
      if (nr && n.hospitalId !== focus) out.push({ coords: nr.coords, color: "#dc2626", dashed: true, weight: 3, opacity: 0.6, label: `Nearest (${n.name}) – ${n.outcome}` });
    }
    return out;
  }, [rec, focus, all]);

  const chart = useMemo(() => (rec?.top || []).map((r) => ({ name: r.name.replace(/ Hospital.*| Super.*/, ""), ...Object.fromEntries(r.components.map((x) => [x.label, x.points])) })), [rec]);

  if (!c) return <div className="text-sm text-muted-foreground">{error ? `Could not load case: ${error}` : "Loading case…"}</div>;
  if (!rec) return <div className="text-sm text-muted-foreground">Matching in progress…</div>;

  const act = async (body, msg) => {
    setBusy(true);
    try {
      const r = await fetch(`/api/cases/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error();
      setToast(msg);
      await reload();
    } catch { setToast("Action failed – check connection and retry."); } finally { setBusy(false); }
  };
  const dispatch = (r) => {
    if (!r.eligible && !window.confirm(`${r.name} was REJECTED by the engine:\n• ${r.rejectedReasons.join("\n• ")}\n\nOverride and send the pre-alert anyway? (dispatcher judgement)`)) return;
    act({ action: "dispatch", hospitalId: r.hospitalId }, `Pre-alert sent to ${r.name}`);
    setFocusId(r.hospitalId);
  };

  const req = rec.requirements;
  const done = c.status === "COMPLETED" || c.status === "CANCELLED";
  const hospList = (hospitals?.hospitals || []).map((h) => ({ ...h }));
  const others = [...rec.ranked.slice(3), ...rec.rejected];
  const near = rec.nearest;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold">{c.patientCode}</h1>
            <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", SEVERITY_STYLE[c.severity])}>{c.severity}</span>
            <Badge tone={done ? "neutral" : c.status === "DISPATCHED" ? "info" : "warn"}>{c.status.replace("_", " ")}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{req.label} · age {c.age}{c.gender ? ` · ${c.gender}` : ""} · {c.locationText}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={busy || done} onClick={() => act({ action: "recommend" }, "Recommendations refreshed with latest hospital data")}><RefreshCw size={14} /> Re-run matching</Button>
          {!done && c.status === "DISPATCHED" && <Button size="sm" disabled={busy} onClick={() => act({ action: "complete" }, "Case completed; ambulance released")}><Check size={14} /> Mark arrived / complete</Button>}
          {!done && <Button variant="ghost" size="sm" disabled={busy} onClick={() => window.confirm("Cancel this case?") && act({ action: "cancel" }, "Case cancelled")}>Cancel case</Button>}
        </div>
      </div>

      {toast && <div className="flex items-center justify-between rounded-md bg-primary/10 px-3 py-2 text-sm text-primary">{toast}<button onClick={() => setToast(null)}><X size={14} /></button></div>}

      <div className="flex flex-wrap gap-2 text-xs">
        <Badge tone="info">Traffic: {rec.context.peakLabel} · SIMULATED</Badge>
        <Badge tone={rec.context.routingSource === "OSRM" ? "ok" : "warn"}>Routing: {rec.context.routingSource === "OSRM" ? "OSRM road network (free-flow) + simulated congestion" : "Straight-line estimate (OSRM unreachable)"}</Badge>
        {rec.context.monsoonMode && <Badge tone="info">Monsoon scenario ON</Badge>}
        {rec.context.closureMode && <Badge>Closure scenario ON</Badge>}
        <Badge>Needs: {req.department.toLowerCase()}{req.specialist ? ` · ${SPECIALISTS[req.specialist]}` : ""} · {req.bed} bed{req.equipment.length ? ` · ${req.equipment.map((k) => EQUIPMENT[k]).join(", ")}` : ""}</Badge>
        {c.ambulance && <Badge>Ambulance {c.ambulance.callSign} · response ~{fmtMin(c.responseEtaMin)} (est.)</Badge>}
      </div>

      {rec.noEligible && (
        <div className="rounded-lg border border-red-400 bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-200">
          <b className="flex items-center gap-1"><ShieldAlert size={16} /> No hospital meets the essential requirements right now.</b>
          Use dispatcher and clinical judgement; the nearest facility may still be needed for stabilisation. Rejected hospitals and reasons are listed below, and any can be selected manually.
        </div>
      )}

      {near && (
        <Card className={near.isTopChoice ? "" : "border-amber-400"}>
          <CardBody className="flex gap-3 text-sm">
            <Navigation size={18} className="mt-0.5 shrink-0 text-warn" />
            <div>
              {near.isTopChoice ? (
                <><b>{near.name}</b> is both the nearest hospital ({near.distanceKm} km, {fmtMin(near.etaMin)}) and the best-ranked option.</>
              ) : (
                <>
                  <b>Nearest is not best:</b> {near.name} is closest ({near.distanceKm} km, {fmtMin(near.etaMin)}) but was <b>{near.outcome.toLowerCase()}</b>.
                  <ul className="ml-4 mt-1 list-disc text-xs text-muted-foreground">{near.why.map((w) => <li key={w}>{w}</li>)}</ul>
                  {rec.top[0] && <div className="mt-1 text-xs">Recommended {rec.top[0].name} takes {near.extraMinutesToTop > 0 ? `${near.extraMinutesToTop.toFixed(0)} min longer` : `${Math.abs(near.extraMinutesToTop).toFixed(0)} min less`} but is ready to treat this patient.</div>}
                </>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <Card>
            <CardHeader><CardTitle>Route & destinations</CardTitle><div className="flex gap-1"><SimBadge>Traffic simulated</SimBadge></div></CardHeader>
            <CardBody className="space-y-2">
              <MapView
                hospitals={hospList} cases={[{ id: c.id, lat: c.lat, lng: c.lng, severity: c.severity, patientCode: c.patientCode, type: c.type }]} ambulances={c.ambulance ? [c.ambulance] : []}
                hazards={hospitals?.hazards || []} zones={hospitals?.trafficZones || []} peak={rec.context.peakFactor} routes={routes} recommendedIds={rec.top.map((r) => r.hospitalId)}
                fit={[[c.lat, c.lng], ...(all.find((x) => x.hospitalId === focus) ? [[all.find((x) => x.hospitalId === focus).lat, all.find((x) => x.hospitalId === focus).lng]] : [])]}
                onHospitalClick={(h) => setFocusId(h.id)} height={460}
              />
              <MapLegend />
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span><b className="text-foreground">Thick</b> = selected route · <b className="text-foreground">dashed grey</b> = alternative · <b className="text-danger">red</b> = crosses simulated impassable area / nearest hospital</span>
              </div>
              {all.find((x) => x.hospitalId === focus)?.routes?.length > 1 && (
                <div className="rounded-md bg-muted/60 p-2 text-xs">
                  <b>Route options to {all.find((x) => x.hospitalId === focus).name}:</b>
                  {all.find((x) => x.hospitalId === focus).routes.map((x, k) => (
                    <div key={k} className={x.selected ? "font-medium" : "text-muted-foreground"}>{x.selected ? "● " : "○ "}{fmtMin(x.adjustedMin)} · {x.distanceKm.toFixed(1)} km{x.hazardsHit.length ? ` · ${x.hazardsHit.map((h) => h.name).join(", ")}` : ""}{x.blocked ? " · BLOCKED" : ""}</div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader><CardTitle>Score composition (top {rec.top.length})</CardTitle><span className="text-xs text-muted-foreground">Weights: {Object.entries(rec.weights).map(([k, v]) => `${v}%`).join(" / ")}</span></CardHeader>
            <CardBody>
              <ChartHeader title="Points contributed by each factor" subtitle="Out of 100 · weights set in Engine & scenarios" legend={Object.entries(COMP_COLORS).map(([k, color]) => [rec.top[0]?.components.find((x) => x.key === k)?.label, color])} />
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} layout="vertical" margin={{ left: 10 }} barCategoryGap="30%">
                    <CartesianGrid {...gridProps} horizontal={false} vertical />
                    <XAxis type="number" domain={[0, 100]} {...axisProps} />
                    <YAxis type="category" dataKey="name" width={110} {...axisProps} tick={{ fontSize: 11, fill: "#55555b" }} />
                    <Tooltip {...tooltipProps} />
                    {Object.entries(COMP_COLORS).map(([k, color]) => {
                      const label = rec.top[0]?.components.find((x) => x.key === k)?.label;
                      return <Bar key={k} dataKey={label} stackId="s" fill={color} stroke="#fff" strokeWidth={2} />;
                    })}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>
          {rec.top[0] && <CaseEtaWhatIf baseMin={rec.top[0].baseEtaMin} adjustedMin={rec.top[0].etaMin} peakNow={rec.context.peakFactor} name={rec.top[0].name} />}
        </div>

        <div className="space-y-4 xl:col-span-2">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold">Recommended hospitals</h2>
            {rec.top.length === 0 && <p className="text-sm text-muted-foreground">None eligible.</p>}
            {rec.top.map((r, i) => (
              <RecCard key={r.hospitalId} r={r} i={i} focused={focus === r.hospitalId} onFocus={() => setFocusId(r.hospitalId)} onDispatch={dispatch}
                selected={selectedId === r.hospitalId && !done && !!activeAlert} busy={busy || done} alert={activeAlert?.hospitalId === r.hospitalId ? activeAlert : null} />
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-1"><BellRing size={14} /> Pre-alert & transfer log</CardTitle></CardHeader>
            <CardBody className="space-y-2">
              {c.preAlerts.length === 0 && <p className="text-sm text-muted-foreground">No pre-alert sent yet. Dispatching sends the receiving team a privacy-minimised summary and live ETA.</p>}
              {c.preAlerts.map((p) => (
                <div key={p.id} className="rounded-md border border-border p-2 text-xs">
                  <div className="flex items-center justify-between"><b>{p.hospitalName}</b><Badge tone={p.status === "DECLINED" ? "bad" : p.status === "ACCEPTED" || p.status === "ARRIVED" ? "ok" : "info"}>{p.status}</Badge></div>
                  <div className="text-muted-foreground">Sent {new Date(p.createdAt).toLocaleTimeString()} · ETA at dispatch {fmtMin(p.etaMin)}{p.declineReason ? ` · ${p.declineReason}` : ""}</div>
                </div>
              ))}
              {c.preAlerts.some((p) => p.status === "DECLINED") && <p className="text-xs text-muted-foreground">Declined hospitals are excluded and the engine re-ranks immediately, auto-redirecting to the next best option.</p>}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Other hospitals considered ({others.length})</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setShowOthers((s) => !s)}>{showOthers ? "Hide" : "Show"} reasons</Button>
        </CardHeader>
        {showOthers && (
          <CardBody className="grid gap-2 md:grid-cols-2">
            {others.map((r) => (
              <div key={r.hospitalId} className="rounded-md border border-border p-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-sm">{r.name}</b>
                  {r.eligible ? <Badge tone="warn">Ranked #{r.rank} · {r.score.toFixed(0)}</Badge> : <Badge tone="bad">Rejected</Badge>}
                </div>
                <div className="text-muted-foreground">{r.area} · {r.distanceKm} km · {fmtMin(r.etaMin)}</div>
                <ul className="mt-1 list-disc pl-4">
                  {(r.eligible ? r.deprioritizedBecause : r.rejectedReasons).map((w) => <li key={w}>{w}</li>)}
                </ul>
                <Button className="mt-1" size="sm" variant="ghost" disabled={busy || done} onClick={() => dispatch(r)}>Select anyway</Button>
              </div>
            ))}
          </CardBody>
        )}
      </Card>

      <p className="text-xs text-muted-foreground">Decision support only. Crews and dispatchers retain full clinical and operational control; the system never delays or overrides an ambulance. Hospital figures are simulated, unverified data.</p>
    </div>
  );
}
