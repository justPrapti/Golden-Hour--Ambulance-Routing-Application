// Predicts P(a reported free bed is STILL free when the ambulance arrives).
// Logistic regression trained in-process by gradient descent on a SIMULATED admissions process
// (competing patients arrive as a Poisson stream during "data age + travel time").
// Replace `simulate` with real admission logs to retrain; the interface stays the same.

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function poisson(lambda, rand) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rand(); } while (p > L);
  return k - 1;
}
function simulate(n, seed) {
  const rand = rng(seed);
  return Array.from({ length: n }, () => {
    const x = { beds: 1 + Math.floor(rand() * rand() * 8), load: rand(), etaMin: 3 + rand() * 57, ageMin: rand() * rand() * 240, peak: rand() };
    const perHour = (0.1 + 0.9 * x.load) * (1 + 0.6 * x.peak); // competing admissions needing this bed
    const taken = poisson(perHour * ((x.etaMin + x.ageMin) / 60), rand);
    return { x, y: taken < x.beds ? 1 : 0 };
  });
}
const features = ({ beds, load, etaMin, ageMin, peak }) => {
  const h = (Math.max(0, etaMin) + Math.max(0, ageMin)) / 60;
  return [1, Math.log(beds), load, Math.sqrt(h), load * h, peak * h, h / beds];
};
const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const dot = (w, f) => f.reduce((a, v, i) => a + v * w[i], 0);

function train(data, epochs = 600, lr = 0.25) {
  const X = data.map((d) => features(d.x));
  const w = new Array(X[0].length).fill(0);
  for (let e = 0; e < epochs; e++) {
    const g = new Array(w.length).fill(0);
    X.forEach((f, i) => { const err = sigmoid(dot(w, f)) - data[i].y; for (let j = 0; j < w.length; j++) g[j] += err * f[j]; });
    for (let j = 0; j < w.length; j++) w[j] -= (lr * g[j]) / X.length;
  }
  return w;
}

function evaluate(w, data) {
  const scored = data.map((d) => ({ p: sigmoid(dot(w, features(d.x))), y: d.y }));
  const accuracy = scored.filter((s) => (s.p >= 0.5 ? 1 : 0) === s.y).length / scored.length;
  const brier = scored.reduce((a, s) => a + (s.p - s.y) ** 2, 0) / scored.length;
  const sorted = [...scored].sort((a, b) => a.p - b.p);
  let pos = 0, rankSum = 0;
  sorted.forEach((s, i) => { if (s.y) { pos++; rankSum += i + 1; } });
  const auc = (rankSum - (pos * (pos + 1)) / 2) / (pos * (sorted.length - pos));
  const baseRate = pos / sorted.length;
  return { accuracy, auc, brier, baseline: Math.max(baseRate, 1 - baseRate) };
}

const MAX_AGE_MIN = 240;
let cache = null;
export function availabilityModel() {
  if (!cache) {
    const weights = train(simulate(4000, 7));
    cache = { weights, metrics: evaluate(weights, simulate(1500, 99)), trainSize: 4000, testSize: 1500 };
  }
  return cache;
}

/** @returns probability 0..1, or null when there is nothing trustworthy to predict from. */
export function predictBedAtArrival({ beds, edLoad, edCapacity, etaMin, ageMin, peak = 0.5 }) {
  // Unknown/zero beds, or data older than anything the model was trained on: no prediction.
  if (beds == null || beds <= 0 || ageMin > MAX_AGE_MIN) return null;
  const load = edCapacity > 0 && edLoad != null ? Math.min(1, edLoad / edCapacity) : 0.8; // unknown load: assume busy
  return sigmoid(dot(availabilityModel().weights, features({ beds: Math.min(beds, 12), load, etaMin, ageMin, peak })));
}
