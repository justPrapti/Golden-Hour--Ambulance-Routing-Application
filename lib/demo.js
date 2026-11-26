// SYNTHETIC demo cases so a fresh install shows a populated dashboard. All patients are invented.
import { prisma } from "./db.js";
import { createCase, dispatchCase, respondPreAlert, rerunMatching } from "./cases.js";

const CASES = [
  { age: 58, gender: "Male", type: "CARDIAC_ARREST", severity: "CRITICAL", description: "Collapsed, chest pain, unresponsive", lat: 19.0405, lng: 72.859, locationText: "Sion Circle", plan: "dispatch" },
  { age: 67, gender: "Female", type: "STROKE", severity: "CRITICAL", description: "Facial droop, slurred speech, onset 25 min ago", lat: 19.1197, lng: 72.8464, locationText: "Andheri Station (W)", plan: "accept" },
  { age: 29, gender: "Male", type: "TRAUMA", severity: "CRITICAL", description: "Two-wheeler collision, heavy bleeding, GCS 9", lat: 19.0726, lng: 72.8795, locationText: "Kurla, LBS Marg", extraRequirements: ["VENTILATOR"], plan: "await" },
  { age: 26, gender: "Female", type: "OBSTETRIC", severity: "HIGH", description: "34 weeks, severe bleeding", lat: 19.0863, lng: 72.9081, locationText: "Ghatkopar Station", plan: "dispatch" },
  { age: 72, gender: "Male", type: "RESPIRATORY", severity: "HIGH", description: "Severe breathlessness, SpO2 84%", lat: 19.1863, lng: 72.9753, locationText: "Thane Station", plan: "decline" },
  { age: 41, gender: "Female", type: "OTHER", severity: "MODERATE", description: "Fall from height, suspected fracture, stable", lat: 18.9145, lng: 72.8258, locationText: "Colaba Causeway", plan: "await" },
];

let running = null;

export function ensureDemoData() {
  running ||= (async () => {
    const flag = await prisma.setting.findUnique({ where: { key: "demoSeeded" } });
    if (flag) return false;
    await prisma.setting.upsert({ where: { key: "demoSeeded" }, update: { value: "true" }, create: { key: "demoSeeded", value: "true" } });
    for (const { plan, ...input } of CASES) {
      const c = await createCase(input);
      const rec = JSON.parse((await prisma.emergencyCase.findUnique({ where: { id: c.id } })).recommendation);
      const top = rec.top[0];
      if (plan === "await" || !top) continue;
      const { alert } = await dispatchCase(c.id, top.hospitalId);
      if (plan === "accept") await respondPreAlert(alert.id, "ACCEPT");
      if (plan === "decline") await respondPreAlert(alert.id, "DECLINE", "ICU just filled");
    }
    return true;
  })().finally(() => { running = null; });
  return running;
}
