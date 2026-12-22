// Par de supabase/functions/lesson-voice/logic.ts (pack). Sem dependências, para testar no node.
export interface Pcm { samples: Int16Array; rate: number }

const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const SHIFT = [-1, -1, -1, -1, 2, 4, 6, 8];

export function decode(bytes: Uint8Array): Pcm | null {
  if (bytes.length < 13 || String.fromCharCode(...bytes.subarray(0, 4)) !== "LBA1") return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rate = view.getUint32(4, true), count = view.getUint32(8, true);
  if (rate < 8000 || rate > 48000 || count > (bytes.length - 12) * 2) return null;
  const samples = new Int16Array(count);
  let guess = 0, index = 0;
  for (let i = 0; i < count; i++) {
    const code = i & 1 ? bytes[12 + (i >> 1)] >> 4 : bytes[12 + (i >> 1)] & 15, step = STEPS[index];
    const delta = (step >> 3) + (code & 4 ? step : 0) + (code & 2 ? step >> 1 : 0) + (code & 1 ? step >> 2 : 0);
    guess = Math.max(-32768, Math.min(32767, guess + (code & 8 ? -delta : delta)));
    index = Math.max(0, Math.min(88, index + SHIFT[code & 7]));
    samples[i] = guess;
  }
  return { samples, rate };
}

export function toWav({ samples, rate }: Pcm): ArrayBuffer {
  const out = new ArrayBuffer(44 + samples.length * 2), v = new DataView(out);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, samples[i], true);
  return out;
}

/** Trechos de silêncio, em segundos. */
function silences({ samples, rate }: Pcm): { from: number; to: number }[] {
  const size = Math.round(rate * 0.02), loud: number[] = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    let sum = 0;
    for (let i = at; i < at + size; i++) sum += samples[i] * samples[i];
    loud.push(Math.sqrt(sum / size));
  }
  const limit = Math.max(60, ([...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.8)] ?? 0) * 0.08);
  const out: { from: number; to: number }[] = [];
  let start = -1;
  loud.concat(Infinity).forEach((x, i) => {
    if (x < limit) { if (start < 0) start = i; return; }
    if (start > 0 && i < loud.length && (i - start) * 0.02 >= 0.18) out.push({ from: start * 0.02, to: i * 0.02 });
    start = -1;
  });
  return out;
}

/**
 * Onde cada cena começa. As cenas são separadas por pausas longas: escolhe, em ordem, as pausas
 * mais longas que caem perto do lugar esperado pelo tamanho de cada fala.
 */
export function sceneStarts(pcm: Pcm, weights: number[]): number[] {
  const total = pcm.samples.length / pcm.rate, sum = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const expected = weights.slice(0, -1).map((w) => ((acc += w) / sum) * total);
  const gaps = silences(pcm), n = expected.length, m = gaps.length;
  if (!n) return [0];
  if (m < n) return [0, ...expected];
  const cost = (i: number, j: number) => Math.abs((gaps[j].from + gaps[j].to) / 2 - expected[i]) * 0.25 - Math.min(1.6, gaps[j].to - gaps[j].from) * 3;
  // best[i][j]: menor custo com a fronteira i em alguma pausa até j.
  const best: number[][] = [], took: boolean[][] = [];
  for (let i = 0; i < n; i++) {
    best.push(new Array(m).fill(Infinity)); took.push(new Array(m).fill(false));
    for (let j = i; j < m; j++) {
      const use = (i ? (j ? best[i - 1][j - 1] : Infinity) : 0) + cost(i, j), skip = j ? best[i][j - 1] : Infinity;
      took[i][j] = use < skip;
      best[i][j] = Math.min(use, skip);
    }
  }
  const cuts: number[] = [];
  for (let i = n - 1, j = m - 1; i >= 0; j--) if (took[i][j]) { cuts.unshift(Math.max(gaps[j].from, gaps[j].to - 0.12)); i--; }
  return [0, ...cuts];
}
