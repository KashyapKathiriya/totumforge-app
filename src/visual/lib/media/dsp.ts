/** Plain sample arithmetic for the sound tools. No browser objects, so it can be tested. */
export interface Sound {
  rate: number;
  channels: Float32Array[];
}

export const lengthOf = (s: Sound) => s.channels[0]?.length ?? 0;
export const durationOf = (s: Sound) => lengthOf(s) / s.rate;
export const toDb = (value: number) => (value > 0 ? 20 * Math.log10(value) : -Infinity);
export const fromDb = (db: number) => 10 ** (db / 20);
const map = (s: Sound, change: (data: Float32Array, channel: number) => Float32Array): Sound => ({ rate: s.rate, channels: s.channels.map(change) });
const index = (s: Sound, seconds: number) => Math.min(lengthOf(s), Math.max(0, Math.round(seconds * s.rate)));

export const slice = (s: Sound, from: number, to: number) => map(s, (d) => d.slice(index(s, from), index(s, to)));

export function remove(s: Sound, from: number, to: number): Sound {
  const a = index(s, from);
  const b = Math.max(a, index(s, to));
  return map(s, (d) => {
    const out = new Float32Array(d.length - (b - a));
    out.set(d.subarray(0, a));
    out.set(d.subarray(b), a);
    return out;
  });
}

/** Multiplies the samples between two times by a factor that may move along the way. `at` runs from 0 to 1. */
function shape(s: Sound, from: number, to: number, factor: (at: number) => number): Sound {
  const a = index(s, from);
  const b = index(s, to);
  return map(s, (d) => {
    const out = d.slice();
    for (let i = a; i < b; i++) out[i] *= factor(b - a > 1 ? (i - a) / (b - a - 1) : 1);
    return out;
  });
}
export const gain = (s: Sound, db: number, from = 0, to = durationOf(s)) => shape(s, from, to, () => fromDb(db));
export const fade = (s: Sound, direction: "in" | "out", from: number, to: number) =>
  shape(s, from, to, direction === "in" ? (at) => at : (at) => 1 - at);

/** Gives the sound a number of channels. Mono is the average of all. Extra channels repeat the last one. */
export function withChannels(s: Sound, count: number): Sound {
  if (s.channels.length === count) return s;
  if (count === 1) {
    const out = new Float32Array(lengthOf(s));
    for (const d of s.channels) for (let i = 0; i < out.length; i++) out[i] += d[i] / s.channels.length;
    return { rate: s.rate, channels: [out] };
  }
  return { rate: s.rate, channels: Array.from({ length: count }, (_, i) => s.channels[Math.min(i, s.channels.length - 1)]) };
}

/** Puts sounds one after another, with silence between them or a crossfade over the seam. All must share one rate. */
export function join(sounds: Sound[], gap = 0, crossfade = 0): Sound {
  if (!sounds.length) return { rate: 48000, channels: [new Float32Array(0)] };
  const rate = sounds[0].rate;
  const count = Math.max(...sounds.map((s) => s.channels.length));
  const parts = sounds.map((s) => withChannels(s, count));
  const silence = crossfade > 0 ? 0 : Math.round(gap * rate);
  const overlaps = parts
    .slice(1)
    .map((s, i) => (crossfade > 0 ? Math.min(Math.round(crossfade * rate), Math.floor(lengthOf(s) / 2), Math.floor(lengthOf(parts[i]) / 2)) : 0));
  const total = parts.reduce((sum, s) => sum + lengthOf(s), 0) + silence * (parts.length - 1) - overlaps.reduce((a, b) => a + b, 0);
  const channels = Array.from({ length: count }, () => new Float32Array(total));
  let at = 0;
  parts.forEach((part, p) => {
    const lead = p ? overlaps[p - 1] : 0;
    if (p) at += silence - lead;
    part.channels.forEach((d, c) => {
      const out = channels[c];
      for (let i = 0; i < d.length; i++) {
        if (i < lead) {
          const t = (i + 0.5) / lead;
          // Equal power, so the level holds steady through the seam.
          out[at + i] = out[at + i] * Math.cos((t * Math.PI) / 2) + d[i] * Math.sin((t * Math.PI) / 2);
        } else out[at + i] = d[i];
      }
    });
    at += lengthOf(part);
  });
  return { rate, channels };
}

export function peakOf(s: Sound): number {
  let peak = 0;
  for (const d of s.channels) for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > peak) peak = Math.abs(d[i]);
  return peak;
}

/** Lowest and highest sample in each of `count` columns, for drawing a waveform. */
export function peaks(s: Sound, count: number, from = 0, to = lengthOf(s)): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const a = from + Math.floor(((to - from) * i) / count);
    const b = Math.max(a + 1, from + Math.floor(((to - from) * (i + 1)) / count));
    let low = 0;
    let high = 0;
    for (const d of s.channels)
      for (let j = a; j < b && j < d.length; j++) {
        if (d[j] < low) low = d[j];
        if (d[j] > high) high = d[j];
      }
    return [low, high];
  });
}

/* ---------- Loudness, ITU-R BS.1770-4 ---------- */

type Biquad = [b0: number, b1: number, b2: number, a1: number, a2: number];
/** The two K-weighting filters, worked out for any sample rate. */
export function kWeighting(rate: number): [Biquad, Biquad] {
  const shelf = (): Biquad => {
    const K = Math.tan((Math.PI * 1681.974450955533) / rate);
    const Q = 0.7071752369554196;
    const Vh = 10 ** (3.999843853973347 / 20);
    const Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    return [
      (Vh + (Vb * K) / Q + K * K) / a0,
      (2 * (K * K - Vh)) / a0,
      (Vh - (Vb * K) / Q + K * K) / a0,
      (2 * (K * K - 1)) / a0,
      (1 - K / Q + K * K) / a0,
    ];
  };
  const high = (): Biquad => {
    const K = Math.tan((Math.PI * 38.13547087602444) / rate);
    const Q = 0.5003270373238773;
    const a0 = 1 + K / Q + K * K;
    return [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  };
  return [shelf(), high()];
}

function filter(input: Float32Array, [b0, b1, b2, a1, a2]: Biquad): Float32Array {
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** Integrated loudness in LUFS, or -Infinity for silence. Channels 5 and 6 of a surround file get their 1.41 weight. */
export function loudness(s: Sound): number {
  const [first, second] = kWeighting(s.rate);
  const filtered = s.channels.map((d) => filter(filter(d, first), second));
  const weights = s.channels.map((_, i) => (s.channels.length === 6 ? [1, 1, 1, 0, 1.41, 1.41][i] : 1));
  const total = lengthOf(s);
  const block = Math.min(total, Math.round(0.4 * s.rate));
  const step = Math.round(0.1 * s.rate);
  if (!block) return -Infinity;
  const powers: number[] = [];
  for (let start = 0; start + block <= total; start += step) {
    let power = 0;
    filtered.forEach((d, c) => {
      let sum = 0;
      for (let i = start; i < start + block; i++) sum += d[i] * d[i];
      power += (weights[c] * sum) / block;
    });
    powers.push(power);
  }
  const level = (power: number) => -0.691 + 10 * Math.log10(power);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const loud = powers.filter((p) => level(p) > -70);
  if (!loud.length) return -Infinity;
  const gate = level(mean(loud)) - 10;
  return level(mean(loud.filter((p) => level(p) > gate)));
}

/** Brings a sound to a target. Gain is held back where it would push the peak above `ceiling` dBFS. */
export function normalize(s: Sound, mode: "peak" | "loudness", target: number, ceiling = -1) {
  const peak = toDb(peakOf(s));
  const lufs = loudness(s);
  const measured = mode === "peak" ? peak : lufs;
  if (!Number.isFinite(measured)) return { sound: s, applied: 0, limited: false, before: { peak, lufs }, after: { peak, lufs } };
  const wanted = target - measured;
  const applied = mode === "loudness" ? Math.min(wanted, ceiling - peak) : wanted;
  return {
    sound: gain(s, applied),
    applied,
    limited: applied < wanted - 0.005,
    before: { peak, lufs },
    after: { peak: peak + applied, lufs: lufs + applied },
  };
}

/* ---------- Silence ---------- */

export interface Span {
  from: number;
  to: number;
}
/** Stretches quieter than `threshold` dBFS for at least `minimum` seconds, shortened by `padding` on each side that touches sound. */
export function findSilence(s: Sound, threshold: number, minimum: number, padding: number): Span[] {
  const window = Math.max(1, Math.round(s.rate * 0.01));
  const limit = fromDb(threshold);
  const total = lengthOf(s);
  const quiet: Span[] = [];
  let start = -1;
  for (let at = 0; at <= total; at += window) {
    let loud = at >= total;
    for (const d of s.channels) {
      if (loud) break;
      for (let i = at; i < at + window && i < total; i++)
        if (Math.abs(d[i]) > limit) {
          loud = true;
          break;
        }
    }
    if (!loud && start < 0) start = at;
    if (loud && start >= 0) {
      quiet.push({ from: start / s.rate, to: Math.min(at, total) / s.rate });
      start = -1;
    }
  }
  const end = total / s.rate;
  return quiet
    .filter((span) => span.to - span.from >= minimum)
    .map((span) => ({ from: span.from > 0 ? span.from + padding : 0, to: span.to < end ? span.to - padding : end }))
    .filter((span) => span.to > span.from);
}
/** The sound without the given stretches, which must be in order and apart. */
export const cut = (s: Sound, spans: Span[]) => spans.reduceRight((sound, span) => remove(sound, span.from, span.to), s);

/* ---------- Pitch ---------- */

/** Changes the length without changing the pitch, by overlapping short grains where they match best (WSOLA). */
export function stretch(s: Sound, factor: number): Sound {
  const total = lengthOf(s);
  const size = Math.round(s.rate * 0.05) & ~1;
  if (factor === 1 || total < size * 2) return s;
  const hop = size / 2;
  const seek = Math.round(s.rate * 0.012);
  const out = Math.round(total * factor);
  const mono = withChannels(s, 1).channels[0];
  const window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const channels = s.channels.map(() => new Float32Array(out));
  const weight = new Float32Array(out);
  let previous = 0;
  for (let at = 0; at < out; at += hop) {
    const ideal = Math.min(total - size, Math.round(at / factor));
    let best = ideal;
    if (at) {
      // The grain that would follow naturally is the one to resemble.
      const follow = previous + hop;
      let score = -Infinity;
      const scoreAt = (start: number) => {
        let dot = 0;
        let energy = 1e-9;
        for (let i = 0; i < hop; i += 4) {
          const x = mono[start + i] ?? 0;
          dot += x * (mono[follow + i] ?? 0);
          energy += x * x;
        }
        return dot / Math.sqrt(energy);
      };
      const low = Math.max(0, ideal - seek);
      const high = Math.min(total - size, ideal + seek);
      for (let start = low; start <= high; start += 4) {
        const value = scoreAt(start);
        if (value > score) [score, best] = [value, start];
      }
      const coarse = best;
      for (let start = Math.max(low, coarse - 3); start <= Math.min(high, coarse + 3); start++) {
        const value = scoreAt(start);
        if (value > score) [score, best] = [value, start];
      }
    }
    previous = best;
    for (let i = 0; i < size && at + i < out; i++) {
      // The very start has nothing to overlap, so it keeps its full level.
      const w = at === 0 && i < hop ? 1 : window[i];
      weight[at + i] += w;
      s.channels.forEach((d, c) => (channels[c][at + i] += d[best + i] * w));
    }
  }
  for (const d of channels) for (let i = 0; i < out; i++) if (weight[i] > 1e-6) d[i] /= weight[i];
  return { rate: s.rate, channels };
}

/** Reads the samples `step` times faster, with a windowed sinc so that nothing folds back. */
export function resample(s: Sound, step: number, length = Math.floor(lengthOf(s) / step)): Sound {
  if (step === 1) return s;
  const taps = 12;
  const cutoff = Math.min(1, 1 / step);
  return map(s, (d) => {
    const out = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const x = i * step;
      const centre = Math.floor(x);
      let sum = 0;
      let weights = 0;
      for (let j = centre - taps + 1; j <= centre + taps; j++) {
        if (j < 0 || j >= d.length) continue;
        const t = x - j;
        const sinc = t === 0 ? 1 : Math.sin(Math.PI * t * cutoff) / (Math.PI * t * cutoff);
        const w = sinc * (0.5 + 0.5 * Math.cos((Math.PI * t) / taps));
        sum += d[j] * w;
        weights += w;
      }
      out[i] = weights ? sum / weights : 0;
    }
    return out;
  });
}

/** Moves the pitch by semitones and keeps the length. */
export function pitchShift(s: Sound, semitones: number): Sound {
  const ratio = 2 ** (semitones / 12);
  return ratio === 1 ? s : resample(stretch(s, ratio), ratio, lengthOf(s));
}

/* ---------- Spectrum ---------- */

/** In-place radix-2 transform. The length must be a power of two. */
export function fft(re: Float32Array | Float64Array, im: Float32Array | Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const step = (-2 * Math.PI) / size;
    const half = size / 2;
    for (let k = 0; k < half; k++) {
      const cos = Math.cos(step * k);
      const sin = Math.sin(step * k);
      for (let a = k; a < n; a += size) {
        const b = a + half;
        const x = re[b] * cos - im[b] * sin;
        const y = re[b] * sin + im[b] * cos;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
}

/** Levels in dB, one column for each of `columns` moments and `size / 2` bins in each. A full-scale sine reads 0 dB. */
export function spectrogram(s: Sound, size: number, columns: number): Float32Array[] {
  const mono = withChannels(s, 1).channels[0];
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  return Array.from({ length: columns }, (_, column) => {
    const start = columns > 1 ? Math.round((Math.max(0, mono.length - size) * column) / (columns - 1)) : 0;
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    for (let i = 0; i < size; i++) re[i] = (mono[start + i] ?? 0) * window[i];
    fft(re, im);
    return Float32Array.from({ length: size / 2 }, (_, bin) => toDb((Math.hypot(re[bin], im[bin]) * 4) / size));
  });
}

/* ---------- Tempo ---------- */

/** Beats per minute between 60 and 200, or null when there is no steady pulse to find. */
export function detectTempo(s: Sound): number | null {
  const hop = Math.round(s.rate / 200);
  const mono = withChannels(s, 1).channels[0];
  const frames = Math.floor(mono.length / hop);
  if (frames < 600) return null;
  const energy = Float32Array.from({ length: frames }, (_, f) => {
    let sum = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) sum += mono[i] * mono[i];
    return Math.log1p(1000 * Math.sqrt(sum / hop));
  });
  // Only rises in level count, which is where beats begin. A little smoothing forgives uneven timing.
  const rise = Float32Array.from(energy, (value, i) => Math.max(0, value - (energy[i - 1] ?? value)));
  const onset = Float32Array.from(rise, (v, i) => v + 0.5 * ((rise[i - 1] ?? 0) + (rise[i + 1] ?? 0)));
  const mean = onset.reduce((a, b) => a + b, 0) / frames;
  if (mean < 1e-4) return null;
  const rate = s.rate / hop;
  const at = (lag: number) => {
    let sum = 0;
    for (let i = 0; i + lag < frames; i++) sum += (onset[i] - mean) * (onset[i + lag] - mean);
    return sum / (frames - lag);
  };
  const zero = at(0);
  const low = Math.floor((rate * 60) / 200);
  const high = Math.ceil((rate * 60) / 60);
  let best = 0;
  let bestScore = 0;
  const values = new Map<number, number>();
  for (let lag = low - 1; lag <= high + 1; lag++) values.set(lag, at(lag));
  for (let lag = low; lag <= high; lag++) {
    // A lean toward 120 settles the choice between a tempo and its half or double.
    const lean = Math.exp(-0.5 * (Math.log2((rate * 60) / lag / 120) / 1.2) ** 2);
    const score = values.get(lag)! * lean;
    if (score > bestScore) [bestScore, best] = [score, lag];
  }
  if (!best || values.get(best)! < zero * 0.1) return null;
  const [a, b, c] = [values.get(best - 1)!, values.get(best)!, values.get(best + 1)!];
  const bend = a - 2 * b + c;
  const exact = best + (bend ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / bend)) : 0);
  return Math.round(((rate * 60) / exact) * 10) / 10;
}

/** The tempo from the times of taps in milliseconds. A pause of two seconds starts again. */
export function tapTempo(taps: number[]): number | null {
  let start = taps.length - 1;
  while (start > 0 && taps[start] - taps[start - 1] < 2000 && taps.length - start < 9) start--;
  const used = taps.slice(Math.max(0, start));
  if (used.length < 2) return null;
  return Math.round(600000 / ((used[used.length - 1] - used[0]) / (used.length - 1))) / 10;
}

/* ---------- Tones and noise ---------- */

export type Wave = "sine" | "square" | "triangle" | "sawtooth" | "sweep" | "white" | "pink";

export function makeTone(wave: Wave, rate: number, seconds: number, level: number, from: number, to: number, random = Math.random): Sound {
  const data = new Float32Array(Math.round(rate * seconds));
  let phase = 0;
  const b = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    let value: number;
    if (wave === "white") value = random() * 2 - 1;
    else if (wave === "pink") {
      // Paul Kellet's filter: white noise falling by 3 dB an octave.
      const w = random() * 2 - 1;
      b[0] = 0.99886 * b[0] + w * 0.0555179;
      b[1] = 0.99332 * b[1] + w * 0.0750759;
      b[2] = 0.969 * b[2] + w * 0.153852;
      b[3] = 0.8665 * b[3] + w * 0.3104856;
      b[4] = 0.55 * b[4] + w * 0.5329522;
      b[5] = -0.7616 * b[5] - w * 0.016898;
      value = Math.max(-1, Math.min(1, (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11));
      b[6] = w * 0.115926;
    } else {
      const frequency = wave === "sweep" ? from * (to / from) ** (i / data.length) : from;
      const p = phase % 1;
      value =
        wave === "square"
          ? p < 0.5
            ? 1
            : -1
          : wave === "sawtooth"
            ? 2 * ((p + 0.5) % 1) - 1
            : wave === "triangle"
              ? 1 - 4 * Math.abs(((p + 0.25) % 1) - 0.5)
              : Math.sin(2 * Math.PI * p);
      phase += frequency / rate;
    }
    // Ten milliseconds of fade at both ends, so that there is no click.
    const edge = Math.min(1, i / (rate * 0.01), (data.length - 1 - i) / (rate * 0.01));
    data[i] = value * level * edge;
  }
  return { rate, channels: [data] };
}
