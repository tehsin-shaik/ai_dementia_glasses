import model from "./motionModel.json";

/**
 * Runs the activity classifier trained in research/motion on a 128-sample (2.56 s at 50 Hz) window of
 * total acceleration in g. Same features, same order, same arithmetic as research/motion/features.py.
 * It labels everyday movement; it is not fall detection and makes no medical claim.
 */

export const WINDOW_SAMPLES: number = model.window_samples;
export const SAMPLE_HZ: number = model.sample_hz;
export type ActivityClass = "still" | "walking" | "stairs" | "vigorous";

export type Prediction = { label: ActivityClass; probabilities: Record<ActivityClass, number> };

function magnitude(xyz: number[][]): number[] {
  return xyz.map(([x, y, z]) => Math.sqrt(x * x + y * y + z * z));
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function std(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(mean(values.map((value) => (value - m) ** 2)));
}

function percentile(sorted: number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

/** Real DFT magnitudes-squared for bins 0..n/2 (n is small, so O(n²) is fine on a phone). */
function powerSpectrum(values: number[]): number[] {
  const n = values.length;
  const bins = Math.floor(n / 2) + 1;
  const power = new Array<number>(bins);
  for (let k = 0; k < bins; k++) {
    let re = 0;
    let im = 0;
    for (let t = 0; t < n; t++) {
      const angle = (-2 * Math.PI * k * t) / n;
      re += values[t] * Math.cos(angle);
      im += values[t] * Math.sin(angle);
    }
    power[k] = re * re + im * im;
  }
  return power;
}

const BANDS: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 5], [5, 8], [8, 12]];

function rms(values: number[]): number {
  return Math.sqrt(mean(values.map((value) => value * value)));
}

function range(values: number[]): number {
  return Math.max(...values) - Math.min(...values);
}

function spectrumOf(values: number[]): { power: number[]; freqs: number[]; total: number; dominantHz: number } {
  const m = mean(values);
  const power = powerSpectrum(values.map((value) => value - m));
  const n = values.length;
  const freqs = power.map((_, k) => (k * SAMPLE_HZ) / n);
  let total = 1e-9;
  let dominantIndex = 1;
  for (let k = 1; k < power.length; k++) {
    total += power[k];
    if (power[k] > power[dominantIndex]) dominantIndex = k;
  }
  return { power, freqs, total, dominantHz: power.length > 1 ? freqs[dominantIndex] : 0 };
}

function bandFractions(spec: ReturnType<typeof spectrumOf>): number[] {
  return BANDS.map(([lo, hi]) => {
    let sum = 0;
    for (let k = 0; k < spec.power.length; k++) if (spec.freqs[k] > lo && spec.freqs[k] <= hi) sum += spec.power[k];
    return sum / spec.total;
  });
}

function autocorrPeak(values: number[]): [number, number] {
  const m = mean(values);
  const x = values.map((value) => value - m);
  const denom = x.reduce((sum, value) => sum + value * value, 0) + 1e-9;
  const lo = Math.floor(0.3 * SAMPLE_HZ);
  const hi = Math.floor(2.0 * SAMPLE_HZ);
  let best = -Infinity;
  let bestLag = lo;
  for (let lag = lo; lag < hi && lag < x.length; lag++) {
    let acc = 0;
    for (let t = 0; t + lag < x.length; t++) acc += x[t] * x[t + lag];
    const value = acc / denom;
    if (value > best) {
      best = value;
      bestLag = lag;
    }
  }
  return [best === -Infinity ? 0 : best, bestLag / SAMPLE_HZ];
}

export function windowFeatures(xyz: number[][]): number[] {
  const mag = magnitude(xyz);
  const magMean = mean(mag);
  const detrended = mag.map((value) => value - magMean);
  const sorted = [...mag].sort((a, b) => a - b);
  const q75 = percentile(sorted, 0.75);
  const q25 = percentile(sorted, 0.25);
  let zeroCrossings = 0;
  for (let i = 1; i < detrended.length; i++) {
    if (Math.sign(detrended[i]) * Math.sign(detrended[i - 1]) < 0) zeroCrossings++;
  }
  const magSpec = spectrumOf(mag);
  let bandLow = 0;
  let bandMid = 0;
  for (let k = 1; k < magSpec.power.length; k++) {
    if (magSpec.freqs[k] <= 3) bandLow += magSpec.power[k];
    else if (magSpec.freqs[k] <= 8) bandMid += magSpec.power[k];
  }
  const axisStd = [0, 1, 2].map((axis) => std(xyz.map((sample) => sample[axis])));
  const jerk = mag.slice(1).map((value, i) => (value - mag[i]) * SAMPLE_HZ);

  // v2: split along the window's own gravity direction, so pocket and waist look alike.
  const gravity = [0, 1, 2].map((axis) => mean(xyz.map((sample) => sample[axis])));
  const gNorm = Math.sqrt(gravity[0] ** 2 + gravity[1] ** 2 + gravity[2] ** 2) + 1e-9;
  const gDir = gravity.map((value) => value / gNorm);
  const vert = xyz.map(([x, y, z]) => x * gDir[0] + y * gDir[1] + z * gDir[2]);
  const horiz = xyz.map(([x, y, z], i) => {
    const hx = x - vert[i] * gDir[0];
    const hy = y - vert[i] * gDir[1];
    const hz = z - vert[i] * gDir[2];
    return Math.sqrt(hx * hx + hy * hy + hz * hz);
  });
  const vertMean = mean(vert);
  const vertD = vert.map((value) => value - vertMean);
  const vertStd = std(vert);
  const horizStd = std(horiz);
  const bands = bandFractions(magSpec);
  const vertDom = spectrumOf(vert).dominantHz;
  const horizDom = spectrumOf(horiz).dominantHz;
  const [acPeak, acLag] = autocorrPeak(mag);
  const s = std(detrended) + 1e-9;
  const skew = mean(detrended.map((value) => value ** 3)) / s ** 3;
  const kurt = mean(detrended.map((value) => value ** 4)) / s ** 4;

  return [
    magMean,
    std(mag),
    sorted[0],
    sorted[sorted.length - 1],
    sorted[sorted.length - 1] - sorted[0],
    q75 - q25,
    rms(detrended),
    zeroCrossings,
    magSpec.dominantHz,
    bandLow / magSpec.total,
    bandMid / magSpec.total,
    mean(axisStd),
    Math.max(...axisStd),
    rms(jerk),
    vertStd,
    range(vert),
    rms(vertD),
    horizStd,
    range(horiz),
    rms(horiz),
    vertStd / (horizStd + 1e-6),
    ...bands,
    vertDom,
    horizDom,
    acPeak,
    acLag,
    skew,
    kurt,
    percentile(sorted, 0.1),
    percentile(sorted, 0.9),
  ];
}

export function predictActivity(xyz: number[][]): Prediction {
  const features = windowFeatures(xyz);
  const scaled = features.map((value, i) => (value - model.mean[i]) / model.scale[i]);
  const logits = model.coef.map((row, c) => row.reduce((sum, weight, i) => sum + weight * scaled[i], model.intercept[c]));
  const maxLogit = Math.max(...logits);
  const exp = logits.map((value) => Math.exp(value - maxLogit));
  const sum = exp.reduce((a, b) => a + b, 0);
  const probabilities = {} as Record<ActivityClass, number>;
  model.classes.forEach((name, c) => {
    probabilities[name as ActivityClass] = exp[c] / sum;
  });
  const label = model.classes[logits.indexOf(maxLogit)] as ActivityClass;
  return { label, probabilities };
}
