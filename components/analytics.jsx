"use client";
// Area / line / gauge / donut visuals + hero banner. All styled to the dark + soft-orange chart kit.
import { useEffect, useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, ComposedChart, Line, Pie, PieChart, Cell, ReferenceLine, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Clock, CloudRain, Gauge as GaugeIcon, Sparkles } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle, SimBadge, Badge } from "@/components/ui";
import { ChartHeader, INK, ORANGE, axisProps, gridProps, tooltipProps } from "@/components/chart-kit";
import { peakAtHour } from "@/lib/traffic";
import { cn } from "@/lib/utils";

const GREEN = "#1f7a4d";
const istTime = (t) => new Date(t).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
const istHour = () => { const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })); return { h: d.getHours() + d.getMinutes() / 60, sunday: d.getDay() === 0 }; };

/** Animated number (count-up). Non-numeric values render as-is. */
export function CountUp({ value, suffix = "", duration = 700 }) {
  const [v, setV] = useState(typeof value === "number" ? 0 : value);
  const prev = useRef(0);
  useEffect(() => {
    if (typeof value !== "number") return setV(value);
    const from = prev.current, start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      setV(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick); else prev.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{v}{suffix}</>;
}

/** Semicircle gauge, 0-100. */
export function Gauge({ value, label, sub, color = GREEN, size = 150, invert = false }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  const warn = invert ? pct < 25 : pct > 90;
  const c = warn ? INK : color;
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 70" width={size} height={size * 0.58} aria-label={`${label} ${value ?? "unknown"}%`}>
        <defs><linearGradient id={`g-${label}`} x1="0" x2="1"><stop offset="0%" stopColor={ORANGE} /><stop offset="100%" stopColor={c} /></linearGradient></defs>
        <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="#e7ece8" strokeWidth="11" strokeLinecap="round" />
        <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke={`url(#g-${label})`} strokeWidth="11" strokeLinecap="round" pathLength="100" strokeDasharray={`${pct} 100`} style={{ transition: "stroke-dasharray .8s ease" }} />
        <text x="60" y="52" textAnchor="middle" fontSize="20" fontWeight="700" fill="currentColor">{value == null ? "?" : `${Math.round(pct)}%`}</text>
      </svg>
      <div className="-mt-1 text-xs font-medium">{label}</div>
      {sub && <div className="text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function Sparkline({ data, dataKey, color = ORANGE, height = 36 }) {
  const id = `sp-${dataKey}-${color.replace("#", "")}`;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, bottom: 0, left: 0, right: 0 }}>
          <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.5} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
          <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function HatchBar({ label, pct, text }) {
  const p = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11px] text-white/80"><span>{label}</span><span>{text ?? `${Math.round(p)}%`}</span></div>
      <div className="flex h-8 overflow-hidden rounded-full bg-white/10">
        <div className="grid min-w-9 place-items-center rounded-full bg-[#f6d36b] px-3 text-[11px] font-semibold text-[#2b2300]" style={{ width: `${Math.max(p, 12)}%`, transition: "width .8s ease" }}>{Math.round(p)}%</div>
        <div className="hatch-light flex-1" />
      </div>
    </div>
  );
}

/** Top-of-dashboard banner: greeting, live clock, hatched utilisation bars, big numbers. */
export function HeroBanner({ data }) {
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 20000); return () => clearInterval(t); }, []);
  const { stats, analytics: a, hospitals, context } = data;
  const hr = now ? Number(now.toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" })) : 12;
  const greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  const util = stats.totalAmbulances ? (stats.activeAmbulances / stats.totalAmbulances) * 100 : 0;
  return (
    <div className="hero-banner rise relative overflow-hidden rounded-3xl p-6 text-white md:p-8">
      <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl" />
      <div className="relative grid gap-6 lg:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2 text-xs text-emerald-200"><Sparkles size={14} /> {now ? now.toLocaleString("en-IN", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }) : "…"} IST</div>
          <h2 className="mt-1 text-3xl font-bold leading-tight tracking-tight md:text-4xl">{greet}, dispatch.<br /><span className="text-emerald-200">Send them to the hospital that is ready.</span></h2>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/15 px-3 py-1"><GaugeIcon size={12} className="mr-1 inline" />{context.peakLabel} · simulated traffic</span>
            {context.monsoonMode && <span className="rounded-full bg-white/15 px-3 py-1"><CloudRain size={12} className="mr-1 inline" />Monsoon scenario</span>}
            <span className="rounded-full bg-white/15 px-3 py-1"><Activity size={12} className="mr-1 inline" />{stats.criticalCases} critical in flight</span>
          </div>
        </div>
        <div className="space-y-3">
          <HatchBar label="ICU occupancy (city)" pct={a.icuOccupancy} />
          <HatchBar label="Ambulances on cases" pct={util} />
          <HatchBar label="Hospitals open" pct={(stats.availableHospitals / hospitals.length) * 100} text={`${stats.availableHospitals}/${hospitals.length}`} />
          <HatchBar label="Feeds fresh (≤1 h)" pct={a.freshPct} />
        </div>
        <div className="grid grid-cols-3 content-center gap-2 text-center lg:grid-cols-1 lg:text-right">
          {[[stats.activeCases, "Active emergencies"], [stats.availableAmbulances, "Ambulances free"], [a.caseMix.total, "Cases logged"]].map(([v, l]) => (
            <div key={l}><div className="text-5xl font-bold leading-none tracking-tight md:text-6xl"><CountUp value={v} /></div><div className="text-[11px] text-emerald-200">{l}</div></div>
          ))}
        </div>
      </div>
    </div>
  );
}

const area = (id, color) => (
  <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.55} /><stop offset="100%" stopColor={color} stopOpacity={0.02} /></linearGradient></defs>
);
const dot = (color) => ({ r: 3, fill: "#fff", stroke: color, strokeWidth: 2 });

/** 24 h: ICU occupancy (area) vs ambulance utilisation (line). */
export function TrendChart({ history, fleet }) {
  const data = history.map((p) => ({ time: istTime(p.t), "ICU occupancy %": p.icuOcc, "Ambulances on cases %": Math.round((p.busyAmb / fleet) * 100), sim: p.sim }));
  const last = data[data.length - 1];
  return (
    <Card className="rise">
      <CardHeader><CardTitle>Capacity pressure · last 24 h</CardTitle><SimBadge>History simulated, live points real</SimBadge></CardHeader>
      <CardBody>
        <ChartHeader title="ICU occupancy vs ambulance utilisation" subtitle="Both climb together in peak hours: the window when readiness-first routing matters most" legend={[["ICU occupancy", ORANGE], ["Ambulances on cases", INK]]} />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ left: -18, right: 6 }}>
              {area("gIcu", ORANGE)}
              <CartesianGrid {...gridProps} /><XAxis dataKey="time" interval={Math.ceil(data.length / 8)} {...axisProps} /><YAxis domain={[0, 100]} {...axisProps} /><Tooltip {...tooltipProps} />
              <Area type="monotone" dataKey="ICU occupancy %" stroke={ORANGE} strokeWidth={2.5} fill="url(#gIcu)" dot={false} />
              <Line type="monotone" dataKey="Ambulances on cases %" stroke={INK} strokeWidth={2.5} dot={false} />
              {last && <ReferenceDot x={last.time} y={last["ICU occupancy %"]} r={5} fill="#fff" stroke={ORANGE} strokeWidth={3} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardBody>
    </Card>
  );
}

/** Demand (area) vs response time (line, right axis). */
export function DemandChart({ history }) {
  const data = history.map((p) => ({ time: istTime(p.t), "Active emergencies": p.activeCases, "Avg response (min)": p.avgResp }));
  return (
    <Card className="rise">
      <CardHeader><CardTitle>Demand vs response time</CardTitle><SimBadge /></CardHeader>
      <CardBody>
        <ChartHeader title="Active emergencies and estimated response" subtitle="Response estimates stretch as demand and congestion rise" legend={[["Active emergencies", ORANGE], ["Avg response (min)", INK]]} />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ left: -18, right: -10 }}>
              {area("gDem", ORANGE)}
              <CartesianGrid {...gridProps} /><XAxis dataKey="time" interval={Math.ceil(data.length / 8)} {...axisProps} />
              <YAxis yAxisId="l" allowDecimals={false} {...axisProps} /><YAxis yAxisId="r" orientation="right" {...axisProps} /><Tooltip {...tooltipProps} />
              <Area yAxisId="l" type="monotone" dataKey="Active emergencies" stroke={ORANGE} strokeWidth={2.5} fill="url(#gDem)" dot={false} />
              <Line yAxisId="r" type="monotone" dataKey="Avg response (min)" stroke={INK} strokeWidth={2.5} dot={dot(INK)} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardBody>
    </Card>
  );
}

/** Model curve: how a typical 14-minute ambulance journey stretches across the day. */
export function EtaCurve({ baseMin = 14, title = "Typical journey time across the day", subtitle = "Free-flow vs simulated Mumbai congestion model (IST)" }) {
  const { h: nowH, sunday } = istHour();
  const data = Array.from({ length: 24 }, (_, h) => {
    const mult = 1 + 0.45 * 2.2 * peakAtHour(h + 0.5, sunday);
    return { hour: `${String(h).padStart(2, "0")}:00`, "With congestion": +(baseMin * mult).toFixed(1), "Free-flow": baseMin };
  });
  const nowLabel = `${String(Math.floor(nowH)).padStart(2, "0")}:00`;
  const cur = data[Math.floor(nowH)];
  return (
    <Card className="rise">
      <CardHeader><CardTitle>Time-of-day ETA model</CardTitle><SimBadge /></CardHeader>
      <CardBody>
        <ChartHeader title={title} subtitle={subtitle} legend={[["With congestion", ORANGE], ["Free-flow", INK]]} />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: -18, right: 6 }}>
              {area("gEta", ORANGE)}
              <CartesianGrid {...gridProps} /><XAxis dataKey="hour" interval={2} {...axisProps} /><YAxis unit=" m" {...axisProps} /><Tooltip {...tooltipProps} />
              <Area type="monotone" dataKey="With congestion" stroke={ORANGE} strokeWidth={2.5} fill="url(#gEta)" dot={false} />
              <Line type="monotone" dataKey="Free-flow" stroke={INK} strokeWidth={2} strokeDasharray="5 5" dot={false} />
              <ReferenceLine x={nowLabel} stroke={INK} strokeDasharray="3 3" label={{ value: "now", fontSize: 10, position: "top" }} />
              {cur && <ReferenceDot x={nowLabel} y={cur["With congestion"]} r={5} fill="#fff" stroke={INK} strokeWidth={3} />}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardBody>
    </Card>
  );
}

/** Case-specific what-if: how THIS route's ETA changes if the same emergency happened at another hour. */
export function CaseEtaWhatIf({ baseMin, adjustedMin, peakNow, name }) {
  const { h: nowH, sunday } = istHour();
  const stretch = peakNow > 0.01 ? (adjustedMin / baseMin - 1) / peakNow : 0;
  const data = Array.from({ length: 24 }, (_, h) => ({ hour: `${String(h).padStart(2, "0")}:00`, "ETA (min)": +(baseMin * (1 + stretch * peakAtHour(h + 0.5, sunday))).toFixed(1), "Free-flow": +baseMin.toFixed(1) }));
  const nowLabel = `${String(Math.floor(nowH)).padStart(2, "0")}:00`;
  return (
    <Card className="rise">
      <CardHeader><CardTitle>What-if: same case at another hour</CardTitle><SimBadge /></CardHeader>
      <CardBody>
        <ChartHeader title={`ETA to ${name}`} subtitle="Same route re-scored with the time-of-day congestion model" legend={[["ETA", ORANGE], ["Free-flow", INK]]} />
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: -18, right: 6 }}>
              {area("gWi", ORANGE)}
              <CartesianGrid {...gridProps} /><XAxis dataKey="hour" interval={2} {...axisProps} /><YAxis unit=" m" {...axisProps} /><Tooltip {...tooltipProps} />
              <Area type="monotone" dataKey="ETA (min)" stroke={ORANGE} strokeWidth={2.5} fill="url(#gWi)" dot={false} />
              <Line type="monotone" dataKey="Free-flow" stroke={INK} strokeDasharray="5 5" strokeWidth={2} dot={false} />
              <ReferenceLine x={nowLabel} stroke={INK} strokeDasharray="3 3" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardBody>
    </Card>
  );
}

const RCOL = { READY: GREEN, LIMITED: ORANGE, FULL: INK, UNAVAILABLE: "#55555b", UNKNOWN: "#cfd6d1" };
export function ReadinessDonut({ a }) {
  const data = Object.entries(a.readiness).map(([k, v]) => ({ name: k[0] + k.slice(1).toLowerCase(), key: k, value: v }));
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <Card className="rise">
      <CardHeader><CardTitle>Hospital readiness mix</CardTitle><SimBadge /></CardHeader>
      <CardBody>
        <div className="relative h-44">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" startAngle={180} endAngle={0} cx="50%" cy="85%" innerRadius="95%" outerRadius="135%" paddingAngle={3} cornerRadius={8} stroke="none">
                {data.map((d) => <Cell key={d.key} fill={RCOL[d.key]} />)}
              </Pie>
              <Tooltip {...tooltipProps} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 text-center"><div className="text-3xl font-bold leading-none"><CountUp value={total} /></div><div className="text-[11px] text-muted-foreground">hospitals tracked</div></div>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
          {data.map((d) => <span key={d.key} className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full" style={{ background: RCOL[d.key] }} />{d.name} {d.value}</span>)}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-1">
          <Gauge value={a.icuOccupancy} label="ICU" sub="occupied" size={100} />
          <Gauge value={a.bedOccupancy} label="Ward" sub="occupied" size={100} />
          <Gauge value={a.edLoadPct} label="ED" sub="load" size={100} />
        </div>
      </CardBody>
    </Card>
  );
}
