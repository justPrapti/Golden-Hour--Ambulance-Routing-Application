"use client";
import { useEffect, useState } from "react";
import { CloudRain, Ban, RotateCcw, Save } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Select } from "@/components/ui";
import { DEFAULT_WEIGHTS, WEIGHT_LABELS } from "@/lib/engine/scoring";

const SOURCES = [
  ["Hospital names & locations", "Real (public)", "Approximate coordinates of real Mumbai hospitals; verify against BMC / MCGM open data and OSM before use."],
  ["Road network & travel time", "Real (OSRM)", "OpenStreetMap roads via OSRM. Free-flow durations; falls back to a labelled straight-line estimate if OSRM is unreachable."],
  ["Map tiles", "Real (OSM)", "© OpenStreetMap contributors."],
  ["Beds, ICU, ED load, equipment, specialist rosters", "Simulated", "Invented to a documented schema. Hospitals update it manually here; production would use hospital HIS / API feeds."],
  ["Traffic congestion", "Simulated", "Hotspot model (Sion–Panvel, WEH, EEH, LBS, JVLR…) scaled by time of day in IST. Not live traffic."],
  ["Waterlogging & road closures", "Simulated", "Scenario toggles at Hindmata, Kurla, Milan Subway, Andheri Subway, Sion Circle, Mahim Causeway."],
  ["Ambulances", "Simulated", "12 invented units across 108 / BMC / private operators."],
];

export default function Settings() {
  const [s, setS] = useState(null);
  const [w, setW] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ai, setAi] = useState(null);
  useEffect(() => { fetch("/api/ai/info").then((r) => r.json()).then(setAi).catch(() => {}); }, []);
  const load = () => fetch("/api/settings", { cache: "no-store" }).then((r) => r.json()).then((d) => { setS(d); setW(d.weights); });
  useEffect(() => { load(); }, []);
  if (!s) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const total = Object.values(w).reduce((a, b) => a + Number(b || 0), 0) || 1;

  const patch = async (body, text) => {
    const r = await fetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setMsg(r.ok ? text : "Update failed");
    load();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Engine weights & scenarios</h1>
        <p className="text-sm text-muted-foreground">Tune the suitability score and switch simulated conditions to demonstrate how recommendations adapt.</p>
      </div>
      {msg && <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">{msg}</div>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Scoring weights</CardTitle><span className="text-xs text-muted-foreground">Normalised to 100% automatically</span></CardHeader>
          <CardBody className="space-y-3">
            {Object.keys(DEFAULT_WEIGHTS).map((k) => (
              <div key={k}>
                <div className="flex justify-between text-sm"><span>{WEIGHT_LABELS[k]}</span><span className="tabular-nums">{w[k]} <span className="text-xs text-muted-foreground">→ {((w[k] / total) * 100).toFixed(1)}%</span></span></div>
                <input type="range" min="0" max="50" value={w[k]} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })} className="w-full" />
              </div>
            ))}
            <div className="flex gap-2">
              <Button onClick={() => patch({ weights: w }, "Weights saved. New and re-run cases use them.")}><Save size={14} /> Save weights</Button>
              <Button variant="outline" onClick={() => setW(DEFAULT_WEIGHTS)}><RotateCcw size={14} /> Reset to defaults</Button>
            </div>
            <p className="text-xs text-muted-foreground">Elimination rules (missing department, no on-duty specialist, no ICU bed for severe cases, essential equipment gone, unavailable hospital, no safe route) apply regardless of weights. The scorer sits behind a single function so a trained model can replace it later.</p>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Simulated scenarios</CardTitle><Badge tone="sim">Simulated</Badge></CardHeader>
            <CardBody className="space-y-4">
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={s.monsoonMode} onChange={(e) => patch({ monsoonMode: e.target.checked }, `Monsoon scenario ${e.target.checked ? "ON" : "OFF"}`)} />
                <span><b className="flex items-center gap-1"><CloudRain size={14} /> Monsoon waterlogging</b><span className="text-muted-foreground">Floods Hindmata, Kurla, Milan Subway, Andheri Subway (impassable) and slows Sion Circle. Routes through them are rejected or re-routed.</span></span></label>
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={s.closureMode} onChange={(e) => patch({ closureMode: e.target.checked }, `Road closure scenario ${e.target.checked ? "ON" : "OFF"}`)} />
                <span><b className="flex items-center gap-1"><Ban size={14} /> Road closure</b><span className="text-muted-foreground">Closes Mahim Causeway.</span></span></label>
              <div><div className="mb-1 text-sm font-medium">Traffic profile (simulated)</div>
                <Select value={s.trafficProfile} onChange={(e) => patch({ trafficProfile: e.target.value }, "Traffic profile updated")}>
                  <option value="AUTO">Automatic by time of day (IST)</option><option value="PEAK">Force peak hour</option><option value="OFFPEAK">Force off-peak</option>
                </Select>
              </div>
              <Button variant="outline" onClick={async () => { if (!window.confirm("Reset all demo data (cases, pre-alerts, hospital edits)?")) return; const r = await fetch("/api/admin/reset", { method: "POST" }); setMsg(r.ok ? "Demo data reset." : "Reset is disabled on this deployment."); load(); }}><RotateCcw size={14} /> Reset demo data</Button>
            </CardBody>
          </Card>
        </div>
      </div>

      {ai && (
        <Card>
          <CardHeader><CardTitle>AI model card</CardTitle><Badge tone="sim">Trained on synthetic data</Badge></CardHeader>
          <CardBody className="grid gap-4 text-sm md:grid-cols-2">
            <div>
              <b>Bed-on-arrival predictor</b> (logistic regression)
              <div className="mt-1 text-muted-foreground">Accuracy {(ai.availability.accuracy * 100).toFixed(1)}% vs {(ai.availability.baseline * 100).toFixed(1)}% baseline · AUC {ai.availability.auc.toFixed(2)} · Brier {ai.availability.brier.toFixed(3)}</div>
              <div className="text-xs text-muted-foreground">{ai.availability.trainSize} simulated training cases, {ai.availability.testSize} held out.</div>
            </div>
            <div>
              <b>Triage assist</b> (Naive Bayes text classifier)
              <div className="mt-1 text-muted-foreground">{ai.triage.trainSize} synthetic phrases. Suggests type and severity; the dispatcher decides.</div>
            </div>
            <p className="text-xs text-muted-foreground md:col-span-2">These scores show the models learned the simulated data. They are not evidence of clinical or real-world accuracy.</p>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Data provenance: what is real vs simulated</CardTitle></CardHeader>
        <CardBody className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="pb-2">Data</th><th>Status</th><th>Notes</th></tr></thead>
            <tbody>
              {SOURCES.map(([a, b, c]) => (
                <tr key={a} className="border-t border-border"><td className="py-2 pr-3 font-medium">{a}</td><td className="pr-3"><Badge tone={b.startsWith("Real") ? "ok" : "sim"}>{b}</Badge></td><td className="text-muted-foreground">{c}</td></tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}
