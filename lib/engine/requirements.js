// Clinical requirement profiles per emergency type. These are DECISION-SUPPORT heuristics, not clinical
// protocols; they are data so each city / clinical governance body can change them without code edits.

export const EMERGENCY_TYPES = {
  CARDIAC_ARREST: {
    label: "Cardiac arrest",
    department: "CARDIOLOGY",
    specialist: "CARDIOLOGIST",
    equipment: ["DEFIBRILLATOR"],
    essentialEquipment: ["DEFIBRILLATOR"],
    preferredEquipment: ["CATH_LAB", "VENTILATOR"],
    bed: "ICU",
  },
  STROKE: {
    label: "Stroke",
    department: "NEUROLOGY",
    specialist: "NEUROLOGIST",
    equipment: ["CT_SCAN"],
    essentialEquipment: ["CT_SCAN"],
    preferredEquipment: [],
    bed: "ICU",
  },
  TRAUMA: {
    label: "Road accident / Major trauma",
    department: "TRAUMA",
    specialist: "TRAUMA_SURGEON",
    equipment: ["BLOOD", "OT"],
    essentialEquipment: ["BLOOD"],
    preferredEquipment: ["CT_SCAN"],
    bed: "ICU",
  },
  RESPIRATORY: {
    label: "Respiratory emergency",
    department: "PULMONOLOGY",
    specialist: "PULMONOLOGIST",
    equipment: ["VENTILATOR"],
    essentialEquipment: ["VENTILATOR"],
    preferredEquipment: [],
    bed: "ICU",
  },
  OBSTETRIC: {
    label: "Obstetric emergency",
    department: "OBSTETRICS",
    specialist: "OBSTETRICIAN",
    equipment: ["BLOOD", "OT"],
    essentialEquipment: ["BLOOD"],
    preferredEquipment: ["NICU"],
    bed: "GENERAL",
  },
  OTHER: {
    label: "Other",
    department: "EMERGENCY",
    specialist: null,
    equipment: [],
    essentialEquipment: [],
    preferredEquipment: [],
    bed: "GENERAL",
  },
};

export const SEVERITIES = ["CRITICAL", "HIGH", "MODERATE"];

export const SPECIALISTS = {
  CARDIOLOGIST: "Cardiologist",
  NEUROLOGIST: "Neurologist",
  NEUROSURGEON: "Neurosurgeon",
  TRAUMA_SURGEON: "Trauma specialist",
  OBSTETRICIAN: "Obstetrician",
  PULMONOLOGIST: "Pulmonologist",
};

export const EQUIPMENT = {
  VENTILATOR: "Ventilator",
  BLOOD: "Blood units",
  DEFIBRILLATOR: "Defibrillator",
  CT_SCAN: "CT scan",
  OT: "Operation theatre",
  NICU: "NICU bed",
  CATH_LAB: "Cath lab",
};

export const DEPARTMENTS = {
  CARDIOLOGY: "Cardiology", NEUROLOGY: "Neurology", NEUROSURGERY: "Neurosurgery", TRAUMA: "Trauma",
  OBSTETRICS: "Obstetrics", PULMONOLOGY: "Pulmonology", EMERGENCY: "Emergency",
};

/** Resolve the effective requirement set for a case (type profile + dispatcher overrides). */
export function resolveRequirements(c) {
  const base = EMERGENCY_TYPES[c.type] || EMERGENCY_TYPES.OTHER;
  const severe = c.severity === "CRITICAL" || c.severity === "HIGH";
  const specialist = c.requiredSpecialist && c.requiredSpecialist !== "AUTO" ? c.requiredSpecialist : base.specialist;
  const extra = (c.extraRequirements || []).filter((k) => EQUIPMENT[k]);
  const equipment = [...new Set([...base.equipment, ...extra])];
  return {
    label: base.label,
    department: base.department,
    specialist,
    equipment,
    // Essential equipment is only hard-required for severe cases; dispatcher-added extras are essential too.
    essentialEquipment: severe ? [...new Set([...base.essentialEquipment, ...extra])] : [...extra],
    preferredEquipment: base.preferredEquipment.filter((k) => !equipment.includes(k)),
    bed: severe ? base.bed : "GENERAL",
    severe,
    specialistEssential: severe && !!specialist,
  };
}
