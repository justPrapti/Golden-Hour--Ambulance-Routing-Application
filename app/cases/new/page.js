"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin, Send, Sparkles } from "lucide-react";
import { usePoll } from "@/lib/use-poll";
import { CitySnapshot, Hotspots } from "@/components/insights";
import { Button, Card, CardBody, CardHeader, CardTitle, Input, Label, Select, Textarea } from "@/components/ui";
import { MapView } from "@/components/map-view";
import { EMERGENCY_TYPES, EQUIPMENT, SEVERITIES, SPECIALISTS } from "@/lib/engine/requirements";

const LANDMARKS = [
  ["Dadar Station", 19.0186, 72.8438], ["Kurla Station (LBS Marg)", 19.0726, 72.8795], ["Andheri Station (W)", 19.1197, 72.8464],
  ["Bandra Station (W)", 19.0544, 72.84], ["Ghatkopar Station", 19.0863, 72.9081], ["Powai Lake", 19.1273, 72.9048],
  ["Thane Station", 19.1863, 72.9753], ["Colaba Causeway", 18.9145, 72.8258], ["Borivali Station", 19.2307, 72.8567], ["Vashi Station", 19.0634, 72.9988],
];

export default function NewCase() {
  const router = useRouter();
  const [f, setF] = useState({ patientName: "", age: "", gender: "", locationText: "", lat: "", lng: "", type: "CARDIAC_ARREST", severity: "CRITICAL", description: "", requiredSpecialist: "AUTO", extraRequirements: [] });
  const { data: dash } = usePoll("/api/dashboard", 8000);
  const [ai, setAi] = useState(null);
  // AI triage assist: debounced; only ever SUGGESTS. Nothing changes until the dispatcher clicks Apply.
  useEffect(() => {
    if (f.description.trim().length < 6) { setAi(null); return; }
    let live = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/ai/triage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: f.description }) });
        const d = await r.json();
        if (live) setAi(d);
      } catch { if (live) setAi(null); }
    }, 450);
    return () => { live = false; clearTimeout(t); };
  }, [f.description]);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState([]);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const pin = f.lat !== "" && f.lng !== "" ? { lat: Number(f.lat), lng: Number(f.lng) } : null;

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors([]);
    try {
      const r = await fetch("/api/cases", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = await r.json();
      if (!r.ok) { setErrors(j.errors || ["Could not register case"]); return; }
      router.push(`/cases/${j.id}`);
    } catch {
      setErrors(["Network error. Case not saved – retry."]);
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Register emergency</h1>
        <p className="text-sm text-muted-foreground">Submitting runs hospital matching immediately. Only collect what the receiving team needs; the patient name is optional and is never sent in the pre-alert.</p>
      </div>
      <form onSubmit={submit} className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Patient</CardTitle><span className="text-xs text-muted-foreground">Patient ID is generated on save</span></CardHeader>
            <CardBody className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3"><Label>Name (optional)</Label><Input value={f.patientName} onChange={(e) => set("patientName", e.target.value)} placeholder="Leave blank if unknown" /></div>
              <div><Label>Age *</Label><Input type="number" min="0" max="120" required value={f.age} onChange={(e) => set("age", e.target.value)} /></div>
              <div><Label>Gender (optional)</Label>
                <Select value={f.gender} onChange={(e) => set("gender", e.target.value)}><option value="">Not recorded</option><option>Female</option><option>Male</option><option>Other</option></Select>
              </div>
              <div className="sm:col-span-3"><Label>Emergency location (description)</Label><Input value={f.locationText} onChange={(e) => set("locationText", e.target.value)} placeholder="e.g. Near Dadar flyover" /></div>
              <div><Label>Quick landmark</Label>
                <Select value="" onChange={(e) => { const l = LANDMARKS.find((x) => x[0] === e.target.value); if (l) setF((p) => ({ ...p, locationText: p.locationText || l[0], lat: l[1], lng: l[2] })); }}>
                  <option value="">Choose…</option>{LANDMARKS.map((l) => <option key={l[0]}>{l[0]}</option>)}
                </Select>
              </div>
              <div><Label>Latitude *</Label><Input type="number" step="any" required value={f.lat} onChange={(e) => set("lat", e.target.value)} /></div>
              <div><Label>Longitude *</Label><Input type="number" step="any" required value={f.lng} onChange={(e) => set("lng", e.target.value)} /></div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground sm:col-span-3"><MapPin size={13} /> Click the map to drop the pin, pick a landmark, or type coordinates.</div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader><CardTitle>Medical information</CardTitle></CardHeader>
            <CardBody className="grid gap-3 sm:grid-cols-2">
              <div><Label>Emergency type *</Label>
                <Select value={f.type} onChange={(e) => set("type", e.target.value)}>{Object.entries(EMERGENCY_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
              </div>
              <div><Label>Severity *</Label>
                <Select value={f.severity} onChange={(e) => set("severity", e.target.value)}>{SEVERITIES.map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}</Select>
              </div>
              <div className="sm:col-span-2"><Label>Brief condition</Label><Textarea rows={3} maxLength={500} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Symptoms / vitals relevant to the receiving team" />
                {ai?.ok && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-primary/10 px-3 py-2 text-xs">
                    <Sparkles size={14} className="text-primary" />
                    <span><b>AI suggests:</b> {EMERGENCY_TYPES[ai.type].label} ({Math.round(ai.typeConfidence * 100)}%) · {ai.severity.toLowerCase()}{ai.redFlags.length ? ` · red flag: ${ai.redFlags.join(", ")}` : ""}</span>
                    {ai.unsure && <span className="text-warn">low confidence, please check</span>}
                    <Button type="button" size="sm" className="ml-auto" onClick={() => setF((p) => ({ ...p, type: ai.type, severity: ai.severity }))}>Apply</Button>
                  </div>
                )}
                {ai && !ai.ok && <p className="mt-1 text-[11px] text-muted-foreground">{ai.reason}</p>}
              </div>
              <div className="sm:col-span-2"><Label>Required specialist</Label>
                <Select value={f.requiredSpecialist} onChange={(e) => set("requiredSpecialist", e.target.value)}>
                  <option value="AUTO">Auto (from emergency type)</option>{Object.entries(SPECIALISTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-2"><Label>Additional medical requirements</Label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(EQUIPMENT).map(([k, v]) => {
                    const on = f.extraRequirements.includes(k);
                    return (
                      <button type="button" key={k} onClick={() => set("extraRequirements", on ? f.extraRequirements.filter((x) => x !== k) : [...f.extraRequirements, k])}
                        className={`rounded-full border px-3 py-1 text-xs ${on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}>{v}</button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">Selected items are treated as essential: hospitals that report none available are rejected.</p>
              </div>
            </CardBody>
          </Card>

          {errors.length > 0 && <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">{errors.map((e) => <div key={e}>{e}</div>)}</div>}
          <Button type="submit" size="lg" disabled={busy} className="w-full">{busy ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />} Register & find best hospital</Button>
        </div>

        <div className="space-y-4">
        <Card className="h-fit">
          <CardHeader><CardTitle>Emergency location</CardTitle></CardHeader>
          <CardBody>
            <MapView hospitals={[]} pin={pin} fit={pin ? [[pin.lat, pin.lng]] : undefined} onPick={({ lat, lng }) => setF((p) => ({ ...p, lat: lat.toFixed(5), lng: lng.toFixed(5) }))} height={560} showAmbulances={false} />
          </CardBody>
        </Card>
        {dash && <><CitySnapshot data={dash} /><Hotspots a={dash.analytics} context={dash.context} hazards={dash.hazards} /></>}
        </div>
      </form>
    </div>
  );
}
