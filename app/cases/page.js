"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge, Button, Card, CardBody } from "@/components/ui";
import { CaseMix, ActivityFeed, MiniStat } from "@/components/insights";
import { Siren, CheckCircle2, Hourglass, Timer } from "lucide-react";
import { usePoll } from "@/lib/use-poll";
import { EMERGENCY_TYPES } from "@/lib/engine/requirements";
import { fmtMin, SEVERITY_STYLE, cn } from "@/lib/utils";

const STATUS = { AWAITING_DISPATCH: ["warn", "Awaiting dispatch"], DISPATCHED: ["info", "En route"], COMPLETED: ["ok", "Completed"], CANCELLED: ["neutral", "Cancelled"] };

export default function Cases() {
  const { data } = usePoll("/api/cases", 5000);
  const { data: dash } = usePoll("/api/dashboard", 6000);
  const n = (s) => (data || []).filter((c) => c.status === s).length;
  const withTop = (data || []).filter((c) => c.topHospital);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Emergency cases</h1>
        <Link href="/cases/new"><Button size="sm"><Plus size={14} /> New emergency</Button></Link>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat icon={Hourglass} label="Awaiting dispatch" value={n("AWAITING_DISPATCH")} tone={n("AWAITING_DISPATCH") ? "warn" : undefined} />
        <MiniStat icon={Siren} label="En route" value={n("DISPATCHED")} />
        <MiniStat icon={CheckCircle2} label="Completed" value={n("COMPLETED")} />
        <MiniStat icon={Timer} label="Avg. top-hospital ETA" value={withTop.length ? Math.round(withTop.reduce((a, c) => a + c.topHospital.etaMin, 0) / withTop.length) + " min" : "—"} sub="simulated traffic" />
      </div>
      <Card>
        <CardBody className="overflow-x-auto">
          {!data ? "Loading…" : data.length === 0 ? <p className="text-sm text-muted-foreground">No cases yet.</p> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="pb-2">Patient ID</th><th>Type</th><th>Severity</th><th>Status</th><th>Top hospital</th><th>Registered</th></tr></thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c.id} className="border-t border-border">
                    <td className="py-2"><Link className="font-medium hover:underline" href={`/cases/${c.id}`}>{c.patientCode}</Link></td>
                    <td>{EMERGENCY_TYPES[c.type]?.label}</td>
                    <td><span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", SEVERITY_STYLE[c.severity])}>{c.severity}</span></td>
                    <td><Badge tone={STATUS[c.status][0]}>{STATUS[c.status][1]}</Badge></td>
                    <td>{c.topHospital ? `${c.topHospital.name} (${fmtMin(c.topHospital.etaMin)})` : "—"}</td>
                    <td className="text-xs text-muted-foreground">{new Date(c.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>
      {dash && (
        <div className="grid gap-4 lg:grid-cols-2"><CaseMix a={dash.analytics} /><ActivityFeed a={dash.analytics} /></div>
      )}
    </div>
  );
}
