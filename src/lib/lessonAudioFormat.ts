// Par de supabase/functions/lesson-voice/logic.ts (pack). Sem dependências, para testar no node.
export interface Pcm { samples: Int16Array; rate: number }

const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const SHIFT = [-1, -1, -1, -1, 2, 4, 6, 8];

const LIVE = 0xffffffff;

/** Abre o áudio à medida que chega: cada pedaço vira som na hora, sem esperar o arquivo inteiro. */
export class Unpacker {
  rate = 0;
  samples = new Int16Array(0);
  length = 0;
  /** Volume a cada 20 ms: é nele que as pausas aparecem. */
  readonly loud: number[] = [];
  private head: number[] = []; private expected = LIVE; private guess = 0; private index = 0; private sum = 0; private inFrame = 0;

  /** false quando o arquivo não é um áudio de aula. */
  push(chunk: Uint8Array): boolean {
    let from = 0;
    while (this.head.length < 12 && from < chunk.length) this.head.push(chunk[from++]);
    if (this.head.length < 12) return true;
    if (!this.rate) {
      const view = new DataView(Uint8Array.from(this.head).buffer);
      const rate = view.getUint32(4, true);
      if (String.fromCharCode(...this.head.slice(0, 4)) !== "LBA1" || rate < 8000 || rate > 48000) return false;
      this.rate = rate; this.expected = view.getUint32(8, true);
      this.samples = new Int16Array(rate * 30);
    }
    const room = this.length + (chunk.length - from) * 2;
    if (room > this.samples.length) { const bigger = new Int16Array(Math.max(room, this.samples.length * 2)); bigger.set(this.samples.subarray(0, this.length)); this.samples = bigger; }
    const frame = Math.round(this.rate * 0.02);
    for (let b = from; b < chunk.length; b++) for (const code of [chunk[b] & 15, chunk[b] >> 4]) {
      if (this.length >= this.expected) break;
      const step = STEPS[this.index], delta = (step >> 3) + (code & 4 ? step : 0) + (code & 2 ? step >> 1 : 0) + (code & 1 ? step >> 2 : 0);
      this.guess = Math.max(-32768, Math.min(32767, this.guess + (code & 8 ? -delta : delta)));
      this.index = Math.max(0, Math.min(88, this.index + SHIFT[code & 7]));
      this.samples[this.length++] = this.guess;
      this.sum += this.guess * this.guess;
      if (++this.inFrame === frame) { this.loud.push(Math.sqrt(this.sum / frame)); this.sum = 0; this.inFrame = 0; }
    }
    return true;
  }
  /** O arquivo guardado diz quantas amostras tem; menos que isso é download cortado. */
  get whole() { return this.rate > 0 && this.length > 0 && (this.expected === LIVE || this.length >= this.expected); }
  get seconds() { return this.rate ? this.length / this.rate : 0; }
}

export function decode(bytes: Uint8Array): Pcm | null {
  const u = new Unpacker();
  return bytes.length > 12 && u.push(bytes) && u.whole ? { samples: u.samples.slice(0, u.length), rate: u.rate } : null;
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

export interface Gap { from: number; to: number }
/** Trechos de silêncio, em segundos, a partir do volume a cada 20 ms. */
export function silences(loud: number[]): Gap[] {
  const limit = Math.max(60, ([...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.8)] ?? 0) * 0.08);
  const out: Gap[] = [];
  let start = -1;
  loud.concat(Infinity).forEach((x, i) => {
    if (x < limit) { if (start < 0) start = i; return; }
    if (start > 0 && i < loud.length && (i - start) * 0.02 >= 0.18) out.push({ from: start * 0.02, to: i * 0.02 });
    start = -1;
  });
  return out;
}

function loudness({ samples, rate }: Pcm): number[] {
  const size = Math.round(rate * 0.02), loud: number[] = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    let sum = 0;
    for (let i = at; i < at + size; i++) sum += samples[i] * samples[i];
    loud.push(Math.sqrt(sum / size));
  }
  return loud;
}

const cutAt = (g: Gap) => Math.max(g.from, g.to - 0.12);

/**
 * Começo das cenas já narradas, com o áudio ainda chegando. Só decide uma cena quando já dá para ver
 * que a pausa dela é a maior por perto; as seguintes ficam para o próximo pedaço.
 */
export function liveStarts(gaps: Gap[], heard: number, weights: number[]): number[] {
  const starts = [0];
  let pace = 15; // letras por segundo, corrigido pela própria narração
  for (let i = 0; i < weights.length - 1; i++) {
    const last = starts[i], length = weights[i] / pace, near = last + length * 0.55, far = last + length * 1.6 + 1;
    const options = gaps.filter((g) => g.from >= near && g.from <= far);
    const best = options.sort((a, b) => score(b) - score(a))[0];
    function score(g: Gap) { return Math.min(1.6, g.to - g.from) * 3 - Math.abs(g.from - (last + length)) * 0.25; }
    // Uma pausa bem longa decide logo; as outras esperam o fim do trecho onde ela poderia estar.
    if (!best || (heard < far && best.to - best.from < 0.75)) break;
    starts.push(cutAt(best));
    const spoken = weights.slice(0, i + 1).reduce((a, b) => a + b, 0);
    pace = Math.max(9, Math.min(22, spoken / best.from));
  }
  return starts;
}

/**
 * Onde cada cena começa. As cenas são separadas por pausas longas: escolhe, em ordem, as pausas
 * mais longas que caem perto do lugar esperado pelo tamanho de cada fala.
 */
export function sceneStarts(pcm: Pcm, weights: number[]): number[] {
  const total = pcm.samples.length / pcm.rate, sum = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const expected = weights.slice(0, -1).map((w) => ((acc += w) / sum) * total);
  const gaps = silences(loudness(pcm)), n = expected.length, m = gaps.length;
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
  for (let i = n - 1, j = m - 1; i >= 0; j--) if (took[i][j]) { cuts.unshift(cutAt(gaps[j])); i--; }
  return [0, ...cuts];
}
