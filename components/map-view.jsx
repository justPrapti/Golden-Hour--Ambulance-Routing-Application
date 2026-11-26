"use client";
import dynamic from "next/dynamic";

// Leaflet touches `window`, so it must be client-only.
const MapInner = dynamic(() => import("./map-inner"), {
  ssr: false,
  loading: () => <div className="grid h-[420px] place-items-center rounded-lg border border-border bg-muted text-sm text-muted-foreground">Loading map…</div>,
});

export function MapView(props) {
  return <MapInner {...props} />;
}

export function MapLegend() {
  const dot = (c, r = "6px") => <span className="inline-block h-3 w-3" style={{ background: c, borderRadius: r }} />;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span className="flex items-center gap-1">{dot("#059669")} Ready</span>
      <span className="flex items-center gap-1">{dot("#d97706")} Limited</span>
      <span className="flex items-center gap-1">{dot("#dc2626")} Full</span>
      <span className="flex items-center gap-1">{dot("#6b7280")} Unknown</span>
      <span className="flex items-center gap-1">{dot("#2563eb", "50%")} Ambulance (free)</span>
      <span className="flex items-center gap-1">{dot("#7c3aed", "50%")} Ambulance (busy)</span>
      <span className="flex items-center gap-1">{dot("#ea580c", "50%")} Simulated congestion</span>
      <span className="flex items-center gap-1">{dot("#2563eb", "50%")} Simulated flooding</span>
    </div>
  );
}
