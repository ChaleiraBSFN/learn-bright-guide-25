// Partes puras da narração da videoaula: validação, roteiro para a voz e formato do áudio.

export const MAX_SCENES = 30;
export const MAX_CHARS = 4500;

/** Uma fala por cena, já sem símbolos de matemática. Qualquer coisa fora disso é recusada. */
export function parseLines(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_SCENES) return null;
  const lines: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") return null;
    // Sem < > nem colchetes: o aluno não pode mandar comandos para a voz.
    const line = item.replace(/[<>[\]{}|]/g, " ").replace(/\s+/g, " ").trim();
    if (!line) return null;
    lines.push(line);
  }
  return lines.join("").length <= MAX_CHARS ? lines : null;
}

/** A pausa longa entre as cenas é o que permite ao player achar onde cada uma começa. */
export const transcript = (lines: string[], tags: boolean) => lines.map((l) => (/[.!?…。！？]$/.test(l) ? l : `${l}.`)).join(tags ? "\n<long pause>\n" : "\n\n\n");

export interface Pcm { samples: Int16Array; rate: number }

/** Aceita o WAV dos modelos novos e o PCM cru dos antigos. */
export function readPcm(bytes: Uint8Array, mime: string): Pcm | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));
  let from = 0, size = bytes.length, rate = Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000);
  if (bytes.length > 44 && tag(0) === "RIFF") {
    let at = 12, found = false;
    while (at + 8 <= bytes.length) {
      const len = view.getUint32(at + 4, true);
      if (tag(at) === "fmt ") {
        if (view.getUint16(at + 8, true) !== 1 || view.getUint16(at + 10, true) !== 1 || view.getUint16(at + 22, true) !== 16) return null;
        rate = view.getUint32(at + 12, true);
      }
      if (tag(at) === "data") { from = at + 8; size = Math.min(len, bytes.length - from); found = true; break; }
      at += 8 + len + (len % 2);
    }
    if (!found) return null;
  } else if (!/l16|pcm/i.test(mime)) return null;
  const samples = new Int16Array(size >> 1);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(from + i * 2, true);
  return samples.length && rate >= 8000 && rate <= 48000 ? { samples, rate } : null;
}

const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const SHIFT = [-1, -1, -1, -1, 2, 4, 6, 8];

/**
 * IMA ADPCM: um quarto do tamanho do WAV (uma aula de 90 s cai de 4,3 MB para 1,1 MB) sem perda
 * que se ouça na fala. Cabeçalho: "LBA1", taxa e número de amostras. O par está em src/lib/lessonAudio.ts.
 */
export function pack({ samples, rate }: Pcm): Uint8Array {
  const out = new Uint8Array(12 + Math.ceil(samples.length / 2));
  out.set([76, 66, 65, 49]);
  const view = new DataView(out.buffer);
  view.setUint32(4, rate, true);
  view.setUint32(8, samples.length, true);
  let guess = 0, index = 0;
  for (let i = 0; i < samples.length; i++) {
    const step = STEPS[index];
    let diff = samples[i] - guess, code = 0, delta = step >> 3;
    if (diff < 0) { code = 8; diff = -diff; }
    if (diff >= step) { code |= 4; diff -= step; delta += step; }
    if (diff >= step >> 1) { code |= 2; diff -= step >> 1; delta += step >> 1; }
    if (diff >= step >> 2) { code |= 1; delta += step >> 2; }
    guess = Math.max(-32768, Math.min(32767, guess + (code & 8 ? -delta : delta)));
    index = Math.max(0, Math.min(88, index + SHIFT[code & 7]));
    out[12 + (i >> 1)] |= i & 1 ? code << 4 : code;
  }
  return out;
}
