"use client";
import Link from "next/link";
import { Badge, Card, CardBody, SimBadge } from "@/components/ui";
import { ResourceStrip, RegionCapacity, SpecialistCoverage, EquipmentBoard } from "@/components/insights";
import { usePoll } from "@/lib/use-poll";
import { ageLabel, cn } from "@/lib/utils";

const TONE = { READY: "ok", LIMITED: "warn", FULL: "bad", UNAVAILABLE: "bad" };

export default function Hospitals() {
  const { data } = usePoll("/api/dashboard", 5000);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Hospital readiness</h1>
        <p className="text-sm text-muted-foreground">Open a hospital to update beds, specialists, equipment and readiness. <SimBadge>All figures simulated / unverified</SimBadge></p>
      </div>
      {data && (
        <>
          <ResourceStrip a={data.analytics} />
          <div className="grid gap-4 xl:grid-cols-3">
            <RegionCapacity a={data.analytics} />
            <SpecialistCoverage a={data.analytics} />
            <EquipmentBoard a={data.analytics} />
          </div>
        </>
      )}
      <Card>
        <CardBody className="overflow-x-auto">
          {!data ? "Loading…" : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground"><tr><th className="pb-2">Hospital</th><th>Area</th><th>Readiness</th><th>ICU free</th><th>General free</th><th>ED load</th><th>Specialists on duty</th><th>Data</th><th>Updated</th></tr></thead>
              <tbody>
                {data.hospitals.map((h) => {
                  const onDuty = h.specialists.filter((s) => s.onDuty === true).length;
                  const unknown = h.specialists.filter((s) => s.onDuty == null).length;
                  return (
                    <tr key={h.id} className="border-t border-border">
                      <td className="py-2"><Link href={`/hospitals/${h.id}`} className="font-medium hover:underline">{h.name}</Link><div className="text-[11px] text-muted-foreground">{h.ownership}</div></td>
                      <td>{h.area}</td>
                      <td><Badge tone={h.readiness ? TONE[h.readiness] : "neutral"}>{h.readiness ?? "unknown"}</Badge></td>
                      <td>{h.icuAvailable ?? "?"}/{h.icuTotal ?? "?"}</td>
                      <td>{h.genAvailable ?? "?"}/{h.genTotal ?? "?"}</td>
                      <td>{h.edLoad ?? "?"}/{h.edCapacity ?? "?"}</td>
                      <td>{onDuty}/{h.specialists.length}{unknown ? <span className="text-xs text-muted-foreground"> ({unknown} unknown)</span> : ""}</td>
                      <td><Badge tone={h.dataSource === "MANUAL_UPDATE" ? "info" : "sim"}>{h.dataSource === "MANUAL_UPDATE" ? "Manual update" : "Simulated"}</Badge></td>
                      <td className={cn("text-xs", h.ageMin > 60 && "font-medium text-warn")}>{ageLabel(h.ageMin)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
