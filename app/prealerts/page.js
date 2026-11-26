"use client";
import { BellRing, CheckCircle2, EyeOff, Lock, RefreshCw, ShieldCheck, XCircle, Timer } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { PreAlertList } from "@/components/prealert-list";
import { ActivityFeed, MiniStat } from "@/components/insights";
import { usePoll } from "@/lib/use-poll";

export default function PreAlerts() {
  const { data: alerts } = usePoll("/api/prealerts", 5000);
  const { data: dash } = usePoll("/api/dashboard", 6000);
  const c = (s) => (alerts || []).filter((a) => a.status === s).length;
  const live = (alerts || []).filter((a) => a.status === "SENT" || a.status === "ACCEPTED");
  const avgEta = live.length ? Math.round(live.reduce((s, a) => s + a.remainingMin, 0) / live.length) : null;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Hospital pre-alerts</h1>
        <p className="text-sm text-muted-foreground">What a receiving team sees before the ambulance arrives. Declining triggers instant re-matching and redirect.</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MiniStat icon={BellRing} label="Waiting for response" value={c("SENT")} tone={c("SENT") ? "warn" : undefined} />
        <MiniStat icon={CheckCircle2} label="Accepted" value={c("ACCEPTED")} />
        <MiniStat icon={XCircle} label="Declined / redirected" value={c("DECLINED")} tone={c("DECLINED") ? "bad" : undefined} />
        <MiniStat icon={CheckCircle2} label="Patients arrived" value={c("ARRIVED")} />
        <MiniStat icon={Timer} label="Avg. ETA remaining" value={avgEta == null ? "—" : avgEta + " min"} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><CardHeader><CardTitle>All pre-alerts</CardTitle></CardHeader><CardBody><PreAlertList showHospital /></CardBody></Card>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-1"><ShieldCheck size={14} /> What the hospital receives</CardTitle></CardHeader>
            <CardBody className="space-y-1.5 text-xs">
              {["Patient code (not name)", "Age band and sex", "Emergency type and severity", "Brief condition", "Specialist and equipment to prepare", "Ambulance call sign and live ETA"].map((t) => <div key={t}>✓ {t}</div>)}
              <div className="flex items-center gap-1 pt-2 font-medium"><EyeOff size={13} /> Always withheld</div>
              {["Patient name", "Exact address and coordinates", "Contact details"].map((t) => <div key={t} className="text-muted-foreground">✕ {t}</div>)}
              <p className="flex gap-1 pt-1 text-[11px] text-muted-foreground"><Lock size={12} className="mt-0.5 shrink-0" />Data minimisation in line with the Indian DPDP Act, 2023.</p>
            </CardBody>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-1"><RefreshCw size={14} /> Update cadence</CardTitle></CardHeader>
            <CardBody className="space-y-1 text-xs text-muted-foreground">
              <p><b className="text-foreground">On dispatch:</b> full summary + ETA.</p>
              <p><b className="text-foreground">Every 30–60 s (target):</b> refreshed ETA while en route.</p>
              <p><b className="text-foreground">On change:</b> severity or destination change pushes immediately.</p>
              <p><b className="text-foreground">If declined:</b> next best hospital pre-alerted automatically.</p>
              <p><b className="text-foreground">Offline in tunnels:</b> last ETA is kept; crew and dispatcher keep control.</p>
            </CardBody>
          </Card>
          {dash && <ActivityFeed a={dash.analytics} />}
        </div>
      </div>
    </div>
  );
}
