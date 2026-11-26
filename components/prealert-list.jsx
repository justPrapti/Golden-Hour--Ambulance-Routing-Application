"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Clock, EyeOff, X } from "lucide-react";
import { Badge, Button, Input, SimBadge } from "@/components/ui";
import { usePoll } from "@/lib/use-poll";
import { fmtMin, SEVERITY_STYLE, cn } from "@/lib/utils";

const TONE = { SENT: "warn", ACCEPTED: "ok", ARRIVED: "ok", DECLINED: "bad" };

export function PreAlertList({ hospitalId, showHospital = false }) {
  const { data, reload } = usePoll(`/api/prealerts${hospitalId ? `?hospitalId=${hospitalId}` : ""}`, 4000);
  const [reason, setReason] = useState({});
  const [msg, setMsg] = useState(null);

  async function respond(id, action) {
    const r = await fetch(`/api/prealerts/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, reason: reason[id] }) });
    const j = await r.json();
    if (j.redirected) setMsg(`Declined. Ambulance auto-redirected to ${j.redirected.name} (ETA ${fmtMin(j.redirected.etaMin)}).`);
    else if (j.noneAvailable) setMsg("Declined. No other eligible hospital – dispatcher must choose manually.");
    else setMsg(null);
    reload();
  }

  if (!data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!data.length) return <p className="text-sm text-muted-foreground">No pre-alerts yet. They appear when a dispatcher selects this hospital for a case.</p>;
  return (
    <div className="space-y-3">
      {msg && <div className="rounded-md bg-primary/10 p-2 text-sm text-primary">{msg}</div>}
      {data.map((a) => (
        <div key={a.id} className="rounded-lg border border-border p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <b>{a.payload.patientCode}</b>
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", SEVERITY_STYLE[a.payload.severity])}>{a.payload.severity}</span>
              {showHospital && <Link className="text-xs text-primary hover:underline" href={`/hospitals/${a.hospitalId}`}>{a.hospitalName}</Link>}
            </div>
            <Badge tone={TONE[a.status]}>{a.status}</Badge>
          </div>
          <div className="mt-1 grid gap-x-6 gap-y-0.5 text-xs sm:grid-cols-2">
            <div><span className="text-muted-foreground">Emergency:</span> {a.payload.emergencyType}</div>
            <div><span className="text-muted-foreground">Patient:</span> {a.payload.ageBand} · {a.payload.sex}</div>
            <div className="sm:col-span-2"><span className="text-muted-foreground">Condition:</span> {a.payload.condition}</div>
            <div><span className="text-muted-foreground">Prepare:</span> {[a.payload.requiredSpecialist?.replace("_", " ").toLowerCase(), ...(a.payload.equipmentNeeded || []).map((e) => e.replace("_", " ").toLowerCase())].filter(Boolean).join(", ") || "—"}</div>
            <div><span className="text-muted-foreground">Ambulance:</span> {a.payload.ambulance}</div>
          </div>
          {(a.status === "SENT" || a.status === "ACCEPTED") && (
            <div className="mt-1 flex items-center gap-1 text-sm font-medium"><Clock size={14} /> ETA ~{fmtMin(a.remainingMin)} <span className="text-xs font-normal text-muted-foreground">(updated each refresh; production target every 30–60 s)</span></div>
          )}
          {a.declineReason && <div className="text-xs text-danger">Declined: {a.declineReason}</div>}
          <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><EyeOff size={11} /> Withheld from this alert: {a.payload.withheld.join(", ")}</div>
          {a.status === "SENT" && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => respond(a.id, "ACCEPT")}><Check size={14} /> Accept – team preparing</Button>
              <Input className="h-8 max-w-56 text-xs" placeholder="Decline reason (e.g. ICU full)" value={reason[a.id] || ""} onChange={(e) => setReason((p) => ({ ...p, [a.id]: e.target.value }))} />
              <Button size="sm" variant="danger" onClick={() => respond(a.id, "DECLINE")}><X size={14} /> Cannot accept</Button>
            </div>
          )}
          {a.status === "ACCEPTED" && <div className="mt-2"><Button size="sm" variant="outline" onClick={() => respond(a.id, "ARRIVED")}>Patient arrived</Button></div>}
          <div className="mt-1 text-[11px] text-muted-foreground">Sent {new Date(a.createdAt).toLocaleTimeString()} <SimBadge>Simulated hospital response</SimBadge></div>
        </div>
      ))}
    </div>
  );
}
