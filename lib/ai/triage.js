// AI triage assist: multinomial Naive Bayes over words + word pairs, trained in-process on SYNTHETIC
// dispatcher-style phrases. It SUGGESTS an emergency type and severity; a human always decides.
// Red-flag terms can only raise severity, never lower it.

// [phrase, severity]
const DATA = {
  CARDIAC_ARREST: [
    ["crushing chest pain spreading to left arm", "CRITICAL"], ["collapsed with no pulse", "CRITICAL"], ["unresponsive after chest pain", "CRITICAL"],
    ["cardiac arrest cpr in progress", "CRITICAL"], ["heart attack sweating and fainted", "CRITICAL"], ["severe chest tightness and sweating", "HIGH"],
    ["chest pain with irregular heartbeat", "HIGH"], ["known heart patient with pressure in chest", "HIGH"], ["palpitations and mild chest discomfort", "MODERATE"],
  ],
  STROKE: [
    ["face drooping and slurred speech", "CRITICAL"], ["sudden weakness one side of body cannot speak", "CRITICAL"], ["sudden severe headache then unconscious", "CRITICAL"],
    ["arm weakness and facial droop started recently", "CRITICAL"], ["slurred speech and confusion", "HIGH"], ["sudden loss of vision and numbness", "HIGH"],
    ["numbness in left side and dizziness", "HIGH"], ["brief tingling and speech difficulty now resolved", "MODERATE"],
  ],
  TRAUMA: [
    ["road accident heavy bleeding", "CRITICAL"], ["bike collision head injury unconscious", "CRITICAL"], ["hit by truck multiple fractures", "CRITICAL"],
    ["fell from building not moving", "CRITICAL"], ["car crash chest injury", "HIGH"], ["fall from height suspected broken leg", "HIGH"],
    ["deep cut bleeding from accident", "HIGH"], ["minor fall sprained ankle conscious and stable", "MODERATE"], ["scooter skid small wounds stable", "MODERATE"],
  ],
  RESPIRATORY: [
    ["severe breathlessness lips turning blue", "CRITICAL"], ["not breathing properly oxygen very low", "CRITICAL"], ["choking and unable to breathe", "CRITICAL"],
    ["asthma attack cannot complete sentences", "HIGH"], ["difficulty breathing spo2 low", "HIGH"], ["wheezing and shortness of breath", "HIGH"],
    ["copd patient breathless", "HIGH"], ["persistent cough mild breathing discomfort", "MODERATE"],
  ],
  OBSTETRIC: [
    ["pregnant with severe bleeding", "CRITICAL"], ["pregnancy seizure and high blood pressure", "CRITICAL"], ["baby coming head visible", "CRITICAL"],
    ["labour pains water broke", "HIGH"], ["34 weeks pregnant contractions", "HIGH"], ["pregnant woman abdominal pain", "HIGH"],
    ["reduced baby movement in third trimester", "HIGH"], ["early pregnancy nausea and mild cramps stable", "MODERATE"],
  ],
  OTHER: [
    ["high fever and body ache", "MODERATE"], ["vomiting and loose motions", "MODERATE"], ["allergic rash and swelling", "MODERATE"],
    ["snake bite on foot", "HIGH"], ["swallowed poison drowsy", "CRITICAL"], ["burns on hands from kitchen fire", "HIGH"],
    ["diabetic feeling weak and shaky", "MODERATE"], ["severe stomach pain", "MODERATE"],
  ],
};

const RED_FLAGS = ["unresponsive", "unconscious", "no pulse", "not breathing", "heavy bleeding", "severe bleeding", "seizure", "choking", "cpr", "turning blue"];
const STOP = new Set(["the", "a", "an", "and", "of", "with", "is", "has", "his", "her", "to", "in", "on", "for", "was", "are", "patient", "after", "then"]);
const NEGATORS = new Set(["no", "not", "without", "denies"]);

export function tokenize(text) {
  const words = String(text || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  const out = [];
  let negate = false;
  for (const w of words) {
    if (NEGATORS.has(w)) { negate = true; continue; }
    if (STOP.has(w)) continue;
    out.push(negate ? `not_${w}` : w);
    negate = false;
  }
  return [...out, ...out.slice(1).map((w, i) => `${out[i]}_${w}`)];
}

function train(examples) {
  const classes = {};
  const vocab = new Set();
  for (const [text, label] of examples) {
    const c = (classes[label] ||= { docs: 0, total: 0, counts: {} });
    c.docs++;
    for (const t of tokenize(text)) { c.counts[t] = (c.counts[t] || 0) + 1; c.total++; vocab.add(t); }
  }
  return { classes, vocab, docs: examples.length };
}

function predict(model, tokens) {
  const known = tokens.filter((t) => model.vocab.has(t));
  const scores = Object.entries(model.classes).map(([label, c]) => {
    let s = Math.log(c.docs / model.docs);
    for (const t of known) s += Math.log(((c.counts[t] || 0) + 0.3) / (c.total + 0.3 * model.vocab.size));
    return [label, s];
  });
  const max = Math.max(...scores.map((x) => x[1]));
  const sum = scores.reduce((a, [, s]) => a + Math.exp(s - max), 0);
  const probs = scores.map(([label, s]) => ({ label, p: Math.exp(s - max) / sum })).sort((a, b) => b.p - a.p);
  return { best: probs[0], probs, known };
}

const typeModel = train(Object.entries(DATA).flatMap(([type, rows]) => rows.map(([t]) => [t, type])));
const sevModel = train(Object.values(DATA).flat());

export const TRIAGE_TRAINING_SIZE = typeModel.docs;

export function triage(text) {
  const tokens = tokenize(text);
  const type = predict(typeModel, tokens);
  const sev = predict(sevModel, tokens);
  if (!type.known.length) return { ok: false, reason: "Not enough recognised clinical words to suggest anything." };
  const lower = ` ${String(text).toLowerCase()} `;
  const flags = RED_FLAGS.filter((f) => lower.includes(f));
  const severity = flags.length ? "CRITICAL" : sev.best.label;
  const top = type.best.label;
  const evidence = [...new Set(type.known.filter((t) => !t.includes("_")))]
    .map((t) => ({ t, w: (typeModel.classes[top].counts[t] || 0) / typeModel.classes[top].total }))
    .filter((x) => x.w > 0).sort((a, b) => b.w - a.w).slice(0, 4).map((x) => x.t);
  return {
    ok: true,
    type: top, typeConfidence: type.best.p,
    severity, severityConfidence: flags.length ? 1 : sev.best.p,
    redFlags: flags, evidence,
    alternatives: type.probs.slice(1, 3),
    unsure: type.best.p < 0.5,
  };
}
