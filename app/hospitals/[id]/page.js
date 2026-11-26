"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Input, Label, Select, SimBadge } from "@/components/ui";
import { Gauge } from "@/components/analytics";
import { PreAlertList } from "@/components/prealert-list";
import { DEPARTMENTS, EQUIPMENT, SPECIALISTS } from "@/lib/engine/requirements";
import { ageLabel } from "@/lib/utils";

const specState = (s) => (s.onDuty == null ? "U" : !s.onDuty ? "O" : s.available ? "A" : "B");
const fromState = (v) => ({ U: { onDuty: null, available: null }, O: { onDuty: false, available: false }, A: { onDuty: true, available: true }, B: { onDuty: true, available: false } })[v];
const num = (v) => (v === null || v === undefined ? "" : v);

export default function HospitalPage({ params }) {
  const { id } = use(params);
  const [h, setH] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = () => fetch(`/api/hospitals/${id}`, { cache: "no-store" }).then((r) => r.json()).then(setH);
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!h) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (h.error) return <p className="text-sm text-danger">Hospital not found.</p>;
  const set = (k, v) => setH((p) => ({ ...p, [k]: v }));
  const setEq = (k, f, v) => setH((p) => ({ ...p, equipment: { ...p.equipment, [k]: { ...(p.equipment[k] || {}), [f]: v } } }));

  async function save() {
    setSaving(true); setMsg(null);
    const body = {
      icuTotal: h.icuTotal, icuAvailable: h.icuAvailable, genTotal: h.genTotal, genAvailable: h.genAvailable, edCapacity: h.edCapacity, edLoad: h.edLoad,
      readiness: h.readiness, equipment: h.equipment, specialists: h.specialists.map((s) => ({ id: s.id, onDuty: s.onDuty, available: s.available })),
    };
    const r = await fetch(`/api/hospitals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    setSaving(false);
    if (!r.ok) return setMsg({ bad: true, text: j.error || "Save failed" });
    setH(j); setMsg({ text: "Saved. Dispatch recommendations will use this on the next matching run." });
  }

  const nf = (k) => (e) => set(k, e.target.value === "" ? null : Number(e.target.value));
  const Field = ({ label, k }) => <div><Label>{label}</Label><Input type="number" min="0" placeholder="unknown" value={num(h[k])} onChange={nf(k)} /></div>;
  const groups = {};
  h.specialists.forEach((s) => (groups[s.specialty] ||= []).push(s));

  return (
    <div className="space-y-4">
      <Link href="/hospitals" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ArrowLeft size={14} /> All hospitals</Link>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{h.name}</h1>
          <p className="text-sm text-muted-foreground">{h.area} · {h.ownership} · {["", "Basic", "Secondary", "Tertiary"][h.level]} care · updated {ageLabel((Date.now() - new Date(h.lastUpdated).getTime()) / 60000)}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {h.departments.map((d) => <Badge key={d}>{DEPARTMENTS[d] || d}</Badge>)}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {h.dataSource === "MANUAL_UPDATE" ? <Badge tone="info"><ShieldCheck size={12} /> Manually updated · not independently verified</Badge> : <SimBadge>Simulated data – not real availability</SimBadge>}
          <Button onClick={save} disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save readiness update"}</Button>
        </div>
      </div>
      {msg && <div className={`rounded-md px-3 py-2 text-sm ${msg.bad ? "bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200" : "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"}`}>{msg.text}</div>}
      <Card><CardBody className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Gauge value={h.icuTotal ? Math.round(((h.icuTotal - (h.icuAvailable ?? 0)) / h.icuTotal) * 100) : null} label="ICU occupancy" sub={h.icuAvailable == null ? "unknown" : `${h.icuAvailable} free`} />
        <Gauge value={h.genTotal ? Math.round(((h.genTotal - (h.genAvailable ?? 0)) / h.genTotal) * 100) : null} label="Ward occupancy" sub={h.genAvailable == null ? "unknown" : `${h.genAvailable} free`} />
        <Gauge value={h.edCapacity ? Math.round(((h.edLoad ?? 0) / h.edCapacity) * 100) : null} label="ED load" sub={h.edLoad == null ? "unknown" : `${h.edLoad}/${h.edCapacity}`} />
        <Gauge value={h.specialists.length ? Math.round((h.specialists.filter((s) => s.onDuty && s.available).length / h.specialists.length) * 100) : null} label="Specialists ready" sub={`${h.specialists.filter((s) => s.onDuty && s.available).length}/${h.specialists.length}`} invert />
      </CardBody></Card>
      <p className="text-xs text-muted-foreground">Leave a number blank to mark it <b>unknown</b>. Unknown is never treated as available by the matching engine.</p>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Readiness status</CardTitle></CardHeader>
          <CardBody className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Label>Emergency department status</Label>
              <Select value={h.readiness ?? ""} onChange={(e) => set("readiness", e.target.value || null)}>
                <option value="">Unknown</option><option value="READY">Ready</option><option value="LIMITED">Limited capacity</option><option value="FULL">At full capacity</option><option value="UNAVAILABLE">Temporarily unavailable</option>
              </Select>
            </div>
            <Field label="ED capacity (patients)" k="edCapacity" />
            <Field label="ED current load" k="edLoad" />
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle>Beds</CardTitle></CardHeader>
          <CardBody className="grid grid-cols-2 gap-3">
            <Field label="Total ICU beds" k="icuTotal" /><Field label="Available ICU beds" k="icuAvailable" />
            <Field label="Total general beds" k="genTotal" /><Field label="Available general beds" k="genAvailable" />
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle>Medical staff</CardTitle></CardHeader>
          <CardBody className="space-y-3">
            {Object.entries(groups).map(([sp, rows]) => (
              <div key={sp}>
                <div className="mb-1 text-xs font-semibold">{SPECIALISTS[sp] || sp}</div>
                {rows.map((s) => (
                  <div key={s.id} className="mb-1 flex items-center gap-2">
                    <span className="w-36 shrink-0 text-xs text-muted-foreground">{s.label}</span>
                    <Select className="h-8 py-1 text-xs" value={specState(s)} onChange={(e) => setH((p) => ({ ...p, specialists: p.specialists.map((x) => (x.id === s.id ? { ...x, ...fromState(e.target.value) } : x)) }))}>
                      <option value="A">On duty · available</option><option value="B">On duty · busy</option><option value="O">Off duty</option><option value="U">Unknown</option>
                    </Select>
                  </div>
                ))}
              </div>
            ))}
            {Object.keys(groups).length === 0 && <p className="text-sm text-muted-foreground">No specialist roster on record – treated as unknown.</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle>Equipment & critical resources</CardTitle></CardHeader>
          <CardBody className="space-y-2">
            <div className="grid grid-cols-[1fr_5rem_5rem] gap-2 text-[11px] text-muted-foreground"><span /><span>Total</span><span>Available</span></div>
            {Object.entries(EQUIPMENT).map(([k, label]) => (
              <div key={k} className="grid grid-cols-[1fr_5rem_5rem] items-center gap-2">
                <span className="text-sm">{label}</span>
                <Input className="h-8" type="number" min="0" placeholder="?" value={num(h.equipment[k]?.total)} onChange={(e) => setEq(k, "total", e.target.value === "" ? null : Number(e.target.value))} />
                <Input className="h-8" type="number" min="0" placeholder="?" value={num(h.equipment[k]?.available)} onChange={(e) => setEq(k, "available", e.target.value === "" ? null : Number(e.target.value))} />
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Incoming pre-alerts for this hospital</CardTitle></CardHeader>
        <CardBody><PreAlertList hospitalId={id} /></CardBody>
      </Card>
    </div>
  );
}
