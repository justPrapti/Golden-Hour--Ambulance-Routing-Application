// SIMULATED seed data. Hospital names/locations are real Mumbai facilities (coordinates approximate,
// from public knowledge / OSM-style lookups). ALL bed, equipment and specialist figures are INVENTED
// for the prototype and must never be read as real-world availability.

const eq = (o) =>
  JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { total: v[0], available: v[1] }])));

// spec codes: A = on duty & available, B = on duty but busy, O = off duty, U = unknown
const ALL = ["CARDIOLOGY", "NEUROLOGY", "NEUROSURGERY", "TRAUMA", "OBSTETRICS", "PULMONOLOGY", "EMERGENCY"];

export const HOSPITALS = [
  { name: "KEM Hospital", area: "Parel", lat: 18.9987, lng: 72.8412, ownership: "BMC", level: 3, departments: ALL,
    icu: [60, 4], gen: [1800, 120], ed: [40, 34], readiness: "LIMITED", age: 6,
    eq: { VENTILATOR: [40, 6], BLOOD: [null, 14], DEFIBRILLATOR: [8, 6], CT_SCAN: [3, 2], OT: [12, 2], NICU: [30, 3], CATH_LAB: [1, 1] },
    spec: { CARDIOLOGIST: "AB", NEUROLOGIST: "AA", NEUROSURGEON: "AO", TRAUMA_SURGEON: "AAB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "LTMG Sion Hospital", area: "Sion", lat: 19.0373, lng: 72.8602, ownership: "BMC", level: 3, departments: ALL,
    icu: [45, 0], gen: [1400, 40], ed: [35, 35], readiness: "FULL", age: 9,
    eq: { VENTILATOR: [30, 0], BLOOD: [null, 8], DEFIBRILLATOR: [6, 2], CT_SCAN: [2, 1], OT: [10, 0], NICU: [24, 0], CATH_LAB: [1, 0] },
    spec: { CARDIOLOGIST: "AB", NEUROLOGIST: "A", NEUROSURGEON: "B", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "BYL Nair Hospital", area: "Mumbai Central", lat: 18.9704, lng: 72.8286, ownership: "BMC", level: 3,
    departments: ["CARDIOLOGY", "NEUROLOGY", "TRAUMA", "OBSTETRICS", "PULMONOLOGY", "EMERGENCY"],
    icu: [28, 3], gen: [900, 70], ed: [25, 14], readiness: "READY", age: 12,
    eq: { VENTILATOR: [18, 4], BLOOD: [null, 20], DEFIBRILLATOR: [5, 4], CT_SCAN: [2, 2], OT: [8, 2], NICU: [16, 2], CATH_LAB: [0, 0] },
    spec: { CARDIOLOGIST: "AO", NEUROLOGIST: "A", TRAUMA_SURGEON: "AA", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "Sir J.J. Hospital", area: "Byculla", lat: 18.963, lng: 72.8328, ownership: "GOVT", level: 3, departments: ALL,
    icu: [50, 5], gen: [1500, 90], ed: [38, 25], readiness: "READY", age: 4,
    eq: { VENTILATOR: [34, 7], BLOOD: [null, 30], DEFIBRILLATOR: [8, 6], CT_SCAN: [3, 2], OT: [14, 4], NICU: [28, 4], CATH_LAB: [1, 1] },
    spec: { CARDIOLOGIST: "AAB", NEUROLOGIST: "AA", NEUROSURGEON: "AA", TRAUMA_SURGEON: "AAB", OBSTETRICIAN: "AA", PULMONOLOGIST: "AO" } },
  { name: "Lilavati Hospital", area: "Bandra West", lat: 19.051, lng: 72.829, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [40, 2], gen: [300, 22], ed: [20, 11], readiness: "READY", age: 3,
    eq: { VENTILATOR: [26, 5], BLOOD: [null, 18], DEFIBRILLATOR: [6, 5], CT_SCAN: [2, 1], OT: [9, 3], NICU: [20, 3], CATH_LAB: [2, 1] },
    spec: { CARDIOLOGIST: "AAB", NEUROLOGIST: "AB", NEUROSURGEON: "A", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "Kokilaben Dhirubhai Ambani Hospital", area: "Andheri West", lat: 19.1311, lng: 72.8258, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [70, 6], gen: [450, 40], ed: [30, 13], readiness: "READY", age: 2,
    eq: { VENTILATOR: [45, 11], BLOOD: [null, 26], DEFIBRILLATOR: [10, 8], CT_SCAN: [3, 3], OT: [16, 5], NICU: [30, 6], CATH_LAB: [3, 2] },
    spec: { CARDIOLOGIST: "AAA", NEUROLOGIST: "AA", NEUROSURGEON: "AB", TRAUMA_SURGEON: "AAB", OBSTETRICIAN: "AAA", PULMONOLOGIST: "AA" } },
  { name: "P.D. Hinduja Hospital", area: "Mahim", lat: 19.033, lng: 72.84, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [48, 0], gen: [350, 18], ed: [24, 22], readiness: "LIMITED", age: 7,
    eq: { VENTILATOR: [30, 1], BLOOD: [null, 9], DEFIBRILLATOR: [6, 3], CT_SCAN: [2, 1], OT: [9, 1], NICU: [18, 1], CATH_LAB: [2, 0] },
    spec: { CARDIOLOGIST: "AB", NEUROLOGIST: "AA", NEUROSURGEON: "A", TRAUMA_SURGEON: "B", OBSTETRICIAN: "A", PULMONOLOGIST: "A" } },
  { name: "Breach Candy Hospital", area: "Cumballa Hill", lat: 18.9715, lng: 72.8049, ownership: "PRIVATE", level: 2,
    departments: ["CARDIOLOGY", "OBSTETRICS", "PULMONOLOGY", "EMERGENCY"],
    icu: [20, 2], gen: [150, 14], ed: [10, 4], readiness: "READY", age: 15,
    eq: { VENTILATOR: [10, 3], BLOOD: [null, 6], DEFIBRILLATOR: [3, 2], CT_SCAN: [1, 1], OT: [5, 2], NICU: [8, 2], CATH_LAB: [1, 1] },
    spec: { CARDIOLOGIST: "AA", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "H.B.T. Cooper Hospital", area: "Vile Parle West", lat: 19.1066, lng: 72.8365, ownership: "BMC", level: 2,
    departments: ["CARDIOLOGY", "TRAUMA", "OBSTETRICS", "PULMONOLOGY", "EMERGENCY"],
    icu: [24, 4], gen: [600, 55], ed: [20, 9], readiness: "READY", age: 10,
    eq: { VENTILATOR: [14, 4], BLOOD: [null, 12], DEFIBRILLATOR: [4, 3], CT_SCAN: [1, 1], OT: [6, 2], NICU: [10, 2], CATH_LAB: [0, 0] },
    spec: { CARDIOLOGIST: "OO", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "Fortis Hospital Mulund", area: "Mulund West", lat: 19.165, lng: 72.954, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [36, 3], gen: [220, 19], ed: [18, 8], readiness: "READY", age: 5,
    eq: { VENTILATOR: [22, 5], BLOOD: [null, 15], DEFIBRILLATOR: [5, 4], CT_SCAN: [2, 2], OT: [8, 3], NICU: [14, 3], CATH_LAB: [2, 1] },
    spec: { CARDIOLOGIST: "AA", NEUROLOGIST: "A", NEUROSURGEON: "A", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "Rajawadi Hospital", area: "Ghatkopar East", lat: 19.081, lng: 72.908, ownership: "BMC", level: 2,
    departments: ["CARDIOLOGY", "TRAUMA", "OBSTETRICS", "PULMONOLOGY", "EMERGENCY"],
    icu: [18, 2], gen: [500, 35], ed: [16, 12], readiness: "LIMITED", age: 25,
    eq: { VENTILATOR: [10, 2], BLOOD: [null, 4], DEFIBRILLATOR: [3, 2], CT_SCAN: [1, 1], OT: [4, 1], NICU: [8, 1], CATH_LAB: [0, 0] },
    spec: { CARDIOLOGIST: "A", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "A", PULMONOLOGIST: "O" } },
  { name: "Bhabha Hospital", area: "Kurla West", lat: 19.0665, lng: 72.879, ownership: "BMC", level: 1,
    departments: ["OBSTETRICS", "PULMONOLOGY", "EMERGENCY"],
    icu: [8, 1], gen: [200, 20], ed: [8, 5], readiness: "LIMITED", age: 40,
    eq: { VENTILATOR: [4, 1], BLOOD: [null, 3], DEFIBRILLATOR: [2, 1], CT_SCAN: [0, 0], OT: [2, 1], NICU: [4, 1], CATH_LAB: [0, 0] },
    spec: { OBSTETRICIAN: "AB", PULMONOLOGIST: "A" } },
  // No live feed at all: ICU / specialist status unknown and stale. Must NOT be assumed available.
  { name: "Wockhardt Hospital", area: "Mumbai Central", lat: 18.974, lng: 72.8217, ownership: "PRIVATE", level: 3,
    departments: ["CARDIOLOGY", "NEUROLOGY", "TRAUMA", "PULMONOLOGY", "EMERGENCY"],
    icu: [null, null], gen: [null, null], ed: [null, null], readiness: null, age: 410,
    eq: { VENTILATOR: [null, null], BLOOD: [null, null], DEFIBRILLATOR: [null, null], CT_SCAN: [null, null], OT: [null, null], NICU: [null, null], CATH_LAB: [2, null] },
    spec: { CARDIOLOGIST: "UU", NEUROLOGIST: "U", TRAUMA_SURGEON: "U", PULMONOLOGIST: "U" } },
  { name: "Nanavati Max Super Speciality Hospital", area: "Vile Parle West", lat: 19.099, lng: 72.842, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [42, 3], gen: [280, 21], ed: [20, 10], readiness: "READY", age: 8,
    eq: { VENTILATOR: [28, 6], BLOOD: [null, 17], DEFIBRILLATOR: [6, 5], CT_SCAN: [2, 2], OT: [9, 3], NICU: [16, 3], CATH_LAB: [2, 2] },
    spec: { CARDIOLOGIST: "AA", NEUROLOGIST: "AB", NEUROSURGEON: "AO", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "Jupiter Hospital", area: "Thane West", lat: 19.2018, lng: 72.9719, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [38, 5], gen: [260, 30], ed: [22, 9], readiness: "READY", age: 11,
    eq: { VENTILATOR: [24, 8], BLOOD: [null, 16], DEFIBRILLATOR: [6, 5], CT_SCAN: [2, 2], OT: [8, 3], NICU: [14, 4], CATH_LAB: [2, 1] },
    spec: { CARDIOLOGIST: "AA", NEUROLOGIST: "A", NEUROSURGEON: "A", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AA", PULMONOLOGIST: "A" } },
  { name: "Apollo Hospitals Navi Mumbai", area: "CBD Belapur", lat: 19.017, lng: 73.036, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [44, 6], gen: [300, 35], ed: [24, 10], readiness: "READY", age: 14,
    eq: { VENTILATOR: [30, 9], BLOOD: [null, 22], DEFIBRILLATOR: [7, 6], CT_SCAN: [2, 2], OT: [10, 4], NICU: [18, 4], CATH_LAB: [2, 2] },
    spec: { CARDIOLOGIST: "AAB", NEUROLOGIST: "AA", NEUROSURGEON: "AA", TRAUMA_SURGEON: "AAB", OBSTETRICIAN: "AA", PULMONOLOGIST: "AA" } },
  { name: "Seven Hills Hospital", area: "Andheri East", lat: 19.119, lng: 72.878, ownership: "PRIVATE", level: 3, departments: ALL,
    icu: [55, 1], gen: [350, 12], ed: [26, 20], readiness: "LIMITED", age: 18,
    eq: { VENTILATOR: [34, 2], BLOOD: [null, 7], DEFIBRILLATOR: [6, 3], CT_SCAN: [2, 1], OT: [10, 1], NICU: [20, 1], CATH_LAB: [2, 1] },
    spec: { CARDIOLOGIST: "AB", NEUROLOGIST: "AB", NEUROSURGEON: "B", TRAUMA_SURGEON: "AB", OBSTETRICIAN: "AB", PULMONOLOGIST: "A" } },
];

export const AMBULANCES = [
  ["108-M01", "108", 19.0176, 72.8562, "Dadar"], ["108-M02", "108", 19.1136, 72.8697, "Andheri East"],
  ["108-M03", "108", 19.0728, 72.8826, "Kurla"], ["108-M04", "108", 19.1663, 72.8526, "Goregaon"],
  ["BMC-A11", "BMC", 18.9388, 72.8354, "Colaba"], ["BMC-A12", "BMC", 19.0596, 72.8295, "Bandra"],
  ["BMC-A13", "BMC", 19.0863, 72.9081, "Ghatkopar"], ["PVT-P21", "PRIVATE", 19.1197, 72.9051, "Powai"],
  ["PVT-P22", "PRIVATE", 19.2307, 72.8567, "Borivali"], ["PVT-P23", "PRIVATE", 19.1726, 72.9425, "Mulund"],
  ["108-M05", "108", 19.0402, 72.8505, "Sion"], ["PVT-P24", "PRIVATE", 19.2183, 72.9781, "Thane"],
].map(([callSign, operator, lat, lng]) => ({ callSign, operator, lat, lng }));

// SIMULATED hazards. scenario MONSOON / CLOSURE can be toggled in Settings.
export const HAZARDS = [
  { name: "Hindmata Junction (simulated flooding)", kind: "WATERLOGGED", scenario: "MONSOON", lat: 19.0013, lng: 72.8447, radiusM: 450, severity: 0.92 },
  { name: "Kurla / LBS Marg (simulated flooding)", kind: "WATERLOGGED", scenario: "MONSOON", lat: 19.0726, lng: 72.8795, radiusM: 520, severity: 0.88 },
  { name: "Milan Subway, Santacruz (simulated flooding)", kind: "WATERLOGGED", scenario: "MONSOON", lat: 19.0788, lng: 72.8429, radiusM: 330, severity: 0.95 },
  { name: "Andheri Subway (simulated flooding)", kind: "WATERLOGGED", scenario: "MONSOON", lat: 19.1172, lng: 72.8467, radiusM: 330, severity: 0.9 },
  { name: "Sion Circle (simulated waterlogging)", kind: "WATERLOGGED", scenario: "MONSOON", lat: 19.0405, lng: 72.863, radiusM: 380, severity: 0.6 },
  { name: "Mahim Causeway (simulated closure)", kind: "CLOSED", scenario: "CLOSURE", lat: 19.0415, lng: 72.8405, radiusM: 260, severity: 1 },
];

// SIMULATED congestion hotspots (circles) – NOT live traffic.
export const TRAFFIC_ZONES = [
  { name: "Sion–Panvel corridor (Sion)", lat: 19.0405, lng: 72.862, radiusM: 1500, severity: 0.85 },
  { name: "WEH – Andheri", lat: 19.1195, lng: 72.857, radiusM: 1600, severity: 0.8 },
  { name: "EEH – Ghatkopar", lat: 19.0865, lng: 72.912, radiusM: 1500, severity: 0.75 },
  { name: "LBS Marg – Kurla", lat: 19.0705, lng: 72.886, radiusM: 1500, severity: 0.9 },
  { name: "JVLR – Powai", lat: 19.12, lng: 72.896, radiusM: 1500, severity: 0.7 },
  { name: "Dadar TT", lat: 19.018, lng: 72.844, radiusM: 1200, severity: 0.7 },
  { name: "Bandra – Kalanagar", lat: 19.0685, lng: 72.8475, radiusM: 1300, severity: 0.75 },
  { name: "Mulund Check Naka", lat: 19.172, lng: 72.956, radiusM: 1300, severity: 0.65 },
  { name: "Vashi Bridge approach", lat: 19.069, lng: 72.999, radiusM: 1500, severity: 0.6 },
];

export const DEFAULT_SETTINGS = {
  weights: JSON.stringify({
    medicalCapability: 25, bedAvailability: 20, specialistAvailability: 15, equipmentAvailability: 10,
    readiness: 10, travelTime: 15, trafficRoad: 5,
  }),
  monsoonMode: "false",
  closureMode: "false",
  trafficProfile: "AUTO", // AUTO | PEAK | OFFPEAK
};

const SPEC_LABEL = {
  CARDIOLOGIST: "Cardiologist", NEUROLOGIST: "Neurologist", NEUROSURGEON: "Neurosurgeon",
  TRAUMA_SURGEON: "Trauma specialist", OBSTETRICIAN: "Obstetrician", PULMONOLOGIST: "Pulmonologist",
};

export async function seedDatabase(prisma, { reset = false } = {}) {
  if (reset) {
    if ((process.env.DATABASE_URL || "").startsWith("postgres")) {
      // Postgres: wipe and restart id sequences so ids stay stable across resets
      await prisma.$executeRawUnsafe('TRUNCATE "PreAlert","EmergencyCase","Ambulance","Specialist","Hospital","RoadHazard","Setting" RESTART IDENTITY CASCADE');
    } else {
      await prisma.preAlert.deleteMany();
      await prisma.emergencyCase.deleteMany();
      await prisma.ambulance.deleteMany();
      await prisma.specialist.deleteMany();
      await prisma.hospital.deleteMany();
      await prisma.roadHazard.deleteMany();
      await prisma.setting.deleteMany();
      await prisma.$executeRawUnsafe("DELETE FROM sqlite_sequence"); // keep ids stable across resets
    }
  }
  if ((await prisma.hospital.count()) > 0) return false;

  for (const h of HOSPITALS) {
    const lastUpdated = new Date(Date.now() - h.age * 60_000);
    const created = await prisma.hospital.create({
      data: {
        name: h.name, area: h.area, lat: h.lat, lng: h.lng, ownership: h.ownership, level: h.level,
        departments: JSON.stringify(h.departments),
        icuTotal: h.icu[0], icuAvailable: h.icu[1], genTotal: h.gen[0], genAvailable: h.gen[1],
        edCapacity: h.ed[0], edLoad: h.ed[1], readiness: h.readiness,
        equipment: eq(h.eq), dataSource: "SIMULATED", feedType: h.icu[0] === null ? "NONE" : "MANUAL", lastUpdated,
      },
    });
    const rows = [];
    for (const [specialty, codes] of Object.entries(h.spec)) {
      [...codes].forEach((c, i) =>
        rows.push({
          hospitalId: created.id, specialty, label: `${SPEC_LABEL[specialty]} #${i + 1}`,
          onDuty: c === "U" ? null : c === "A" || c === "B",
          available: c === "U" ? null : c === "A",
        }),
      );
    }
    await prisma.specialist.createMany({ data: rows });
  }
  await prisma.ambulance.createMany({ data: AMBULANCES });
  await prisma.roadHazard.createMany({ data: HAZARDS });
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.create({ data: { key, value } });
  }
  return true;
}
