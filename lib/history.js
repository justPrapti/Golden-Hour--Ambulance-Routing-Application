// Time-series for the trend charts. Stored in the Setting table (no schema change). Points recorded live
// by the dashboard are real for this session; the initial 24 h backfill is SIMULATED (flagged sim:true).
import { prisma, j } from "./db.js";
import { peakAtHour } from "./traffic.js";

const KEY = "history";
const MAX = 400;

const istHour = (d) => {
  const ist = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  return ist.getHours() + ist.getMinutes() / 60;
};

function backfill(now = new Date()) {
  const pts = [];
  for (let i = 47; i >= 1; i--) {
    const t = new Date(now.getTime() - i * 30 * 60000);
    const pf = peakAtHour(istHour(t));
    const wobble = Math.sin(i * 1.7) * 0.5 + Math.cos(i * 0.9) * 0.5;
    pts.push({
      t: t.toISOString(), sim: true,
      icuOcc: Math.round(80 + 11 * pf + 2.5 * wobble),
      activeCases: Math.max(0, Math.round(1.5 + 6.5 * pf + 1.6 * wobble)),
      busyAmb: Math.max(1, Math.round(2.5 + 6.5 * pf + 1.2 * wobble)),
      avgResp: +(3.8 + 5.2 * pf + 0.6 * wobble).toFixed(1),
      availHosp: Math.round(17 - 2.2 * pf + 0.6 * wobble),
    });
  }
  return pts;
}

export async function getHistory() {
  const row = await prisma.setting.findUnique({ where: { key: KEY } });
  return j(row?.value, null) || null;
}

/** Append a live point (max one per 45 s) and return the series. Creates the simulated backfill on first use. */
export async function recordSnapshot(point) {
  let h = (await getHistory()) || backfill();
  const last = h[h.length - 1];
  if (!last || Date.now() - new Date(last.t).getTime() > 45_000) {
    h = [...h, { t: new Date().toISOString(), sim: false, ...point }].slice(-MAX);
    await prisma.setting.upsert({ where: { key: KEY }, update: { value: JSON.stringify(h) }, create: { key: KEY, value: JSON.stringify(h) } });
  }
  return h;
}
