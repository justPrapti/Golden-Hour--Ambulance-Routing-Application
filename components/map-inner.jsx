"use client";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, LayersControl, LayerGroup, useMap, useMapEvents, Tooltip } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Link from "next/link";

const MUMBAI = [19.07, 72.88];

const icon = (html, size = 26, cls = "") =>
  L.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });

const hospitalColor = (h) => (h.readiness == null ? "#6b7280" : h.full ? "#dc2626" : h.readiness === "LIMITED" ? "#d97706" : "#059669");
const hospitalIcon = (h, recommended) =>
  icon(`<div class="mk" style="width:26px;height:26px;border-radius:6px;background:${hospitalColor(h)};${recommended ? "outline:3px solid #2563eb;outline-offset:2px;" : ""}">H</div>`);
const ambIcon = (a) => icon(`<div class="mk" style="width:22px;height:22px;border-radius:50%;background:${a.status === "AVAILABLE" ? "#2563eb" : "#7c3aed"}">A</div>`, 22);
const caseIcon = (c) =>
  icon(`<div class="mk pulse-dot" style="width:22px;height:22px;border-radius:50%;background:${c.severity === "CRITICAL" ? "#dc2626" : c.severity === "HIGH" ? "#ea580c" : "#ca8a04"}">!</div>`, 22);
const pinIcon = icon(`<div class="mk" style="width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#dc2626"></div>`, 24);

function Fit({ points }) {
  const map = useMap();
  const key = JSON.stringify(points);
  useEffect(() => {
    if (points?.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 14 });
    else if (points?.length === 1) map.setView(points[0], 14);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function Picker({ onPick }) {
  useMapEvents({ click: (e) => onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

export default function MapInner({
  hospitals = [], ambulances = [], cases = [], hazards = [], zones = [], routes = [], recommendedIds = [],
  peak = 1, onPick, pin, fit, height = 520, onHospitalClick, showAmbulances = true,
}) {
  return (
    <MapContainer center={MUMBAI} zoom={11} style={{ height, width: "100%", borderRadius: 16 }} scrollWheelZoom>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {fit && <Fit points={fit} />}
      {onPick && <Picker onPick={onPick} />}
      <LayersControl position="topright">
        <LayersControl.Overlay checked name="Hospitals">
          <LayerGroup>
            {hospitals.map((h) => (
              <Marker key={h.id} position={[h.lat, h.lng]} icon={hospitalIcon(h, recommendedIds.includes(h.id))} eventHandlers={onHospitalClick ? { click: () => onHospitalClick(h) } : undefined}>
                <Popup>
                  <div className="text-sm">
                    <b>{h.name}</b>
                    <div>{h.area} · {h.ownership}</div>
                    <div>Status: {h.readiness ?? "unknown"}{h.full ? " (full)" : ""}</div>
                    <div>ICU: {h.icuAvailable ?? "?"}/{h.icuTotal ?? "?"} · General: {h.genAvailable ?? "?"}/{h.genTotal ?? "?"}</div>
                    <div style={{ color: "#7e22ce" }}>Simulated data</div>
                    <Link href={`/hospitals/${h.id}`} style={{ color: "#2563eb" }}>Open readiness →</Link>
                  </div>
                </Popup>
              </Marker>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
        {showAmbulances && (
          <LayersControl.Overlay checked name="Ambulances (simulated)">
            <LayerGroup>
              {ambulances.map((a) => (
                <Marker key={a.id} position={[a.lat, a.lng]} icon={ambIcon(a)}>
                  <Popup><b>{a.callSign}</b><div>{a.operator} · {a.status}</div></Popup>
                </Marker>
              ))}
            </LayerGroup>
          </LayersControl.Overlay>
        )}
        <LayersControl.Overlay checked name="Emergencies">
          <LayerGroup>
            {cases.map((c) => (
              <Marker key={c.id} position={[c.lat, c.lng]} icon={caseIcon(c)}>
                <Popup><b>{c.patientCode}</b><div>{c.severity} · {c.type}</div><Link href={`/cases/${c.id}`} style={{ color: "#2563eb" }}>Open case →</Link></Popup>
              </Marker>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
        <LayersControl.Overlay checked name="Simulated congestion">
          <LayerGroup>
            {zones.map((z) => (
              <Circle key={z.name} center={[z.lat, z.lng]} radius={z.radiusM} pathOptions={{ color: "#ea580c", weight: 1, fillColor: "#ea580c", fillOpacity: Math.max(0.06, 0.38 * z.severity * peak) }}>
                <Tooltip sticky>{z.name} · simulated congestion {Math.round(z.severity * peak * 100)}%</Tooltip>
              </Circle>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
        <LayersControl.Overlay checked name="Waterlogging / closures (simulated)">
          <LayerGroup>
            {hazards.map((h) => (
              <Circle key={h.id} center={[h.lat, h.lng]} radius={h.radiusM} pathOptions={h.kind === "CLOSED" ? { color: "#111827", fillColor: "#111827", fillOpacity: 0.45, dashArray: "4 4" } : { color: "#1d4ed8", fillColor: "#2563eb", fillOpacity: 0.45 }}>
                <Tooltip sticky>{h.name}{h.severity >= 0.8 ? " · impassable" : " · slow"}</Tooltip>
              </Circle>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
        <LayersControl.Overlay checked name="Routes">
          <LayerGroup>
            {routes.map((r, i) => (
              <Polyline key={i} positions={r.coords} pathOptions={{ color: r.color, weight: r.weight ?? 5, opacity: r.opacity ?? 0.85, dashArray: r.dashed ? "8 8" : undefined }}>
                {r.label && <Tooltip sticky>{r.label}</Tooltip>}
              </Polyline>
            ))}
          </LayerGroup>
        </LayersControl.Overlay>
      </LayersControl>
      {pin && <Marker position={[pin.lat, pin.lng]} icon={pinIcon} />}
    </MapContainer>
  );
}
