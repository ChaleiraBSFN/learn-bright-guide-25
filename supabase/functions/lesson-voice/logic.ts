// Partes puras da narração da videoaula: validação, roteiro para a voz e formato do áudio.

export const MAX_SCENES = 30;
export const MAX_CHARS = 4500;

/** Uma fala por cena, já sem símbolos de matemática. Qualquer coisa fora disso é recusada. */
export function parseLines(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_SCENES) return null;
  const lines: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") return null;
    // Só respiro e pausa curta passam: o aluno não pode mandar outros comandos para a voz.
    const line = item.split(/(<(?:breath|short pause)>)/).map((part, i) => (i % 2 ? part : part.replace(/[<>[\]{}|]/g, " "))).join("").replace(/\s+/g, " ").trim();
    if (!line.replace(/<[^>]*>/g, "").trim()) return null;
    lines.push(line);
  }
  return lines.join("").length <= MAX_CHARS ? lines : null;
}

/** A pausa longa entre as cenas é o que permite ao player achar onde cada uma começa. */
export const transcript = (lines: string[], tags: boolean) => lines.map((l) => (tags ? l : l.replace(/<[^>]*>/g, " ").trim())).map((l) => (/[.!?…。！？]$/.test(l) ? l : `${l}.`)).join(tags ? "\n<long pause>\n" : "\n\n\n");

export type VoiceId = "f" | "m";
export const parseVoice = (raw: unknown): VoiceId => (raw === "m" ? "m" : "f");

/** Frase curta para o aluno ouvir cada voz antes de escolher. Fixa aqui: cada uma é gerada uma vez só. */
const SAMPLES: Record<string, string> = {
  pt: "Oi! Eu vou te acompanhar nas videoaulas. <breath> E olha, quando a conta parecer difícil, a gente resolve junto, um passo de cada vez. Bora começar?",
  en: "Hi! I'll be with you in the video lessons. <breath> And hey, when the math looks hard, we'll work it out together, one step at a time. Ready to start?",
  es: "¡Hola! Yo te voy a acompañar en las videoclases. <breath> Y mira, cuando la cuenta parezca difícil, la resolvemos juntos, paso a paso. ¿Empezamos?",
  fr: "Salut ! Je vais t'accompagner dans les cours en vidéo. <breath> Et tu sais, quand le calcul a l'air difficile, on le résout ensemble, étape par étape. On commence ?",
  de: "Hi! Ich begleite dich in den Videolektionen. <breath> Und weißt du, wenn eine Rechnung schwer aussieht, lösen wir sie zusammen, Schritt für Schritt. Fangen wir an?",
  it: "Ciao! Ti accompagnerò nelle videolezioni. <breath> E guarda, quando il conto sembra difficile, lo risolviamo insieme, un passo alla volta. Cominciamo?",
  ja: "こんにちは！動画レッスンは私がご案内します。<breath> 計算がむずかしく見えても、一歩ずつ一緒に解いていきましょう。始めましょうか？",
  ru: "Привет! Я буду с тобой на видеоуроках. <breath> И знаешь, когда пример кажется трудным, мы решим его вместе, шаг за шагом. Начнём?",
  zh: "你好！视频课由我来陪你。<breath> 题目看起来很难的时候，我们一起一步一步来解。准备好了吗？",
};
export const sampleText = (lang: unknown): string => SAMPLES[String(lang).slice(0, 2)] ?? SAMPLES.pt;

/** Áudio que chega na transmissão ao vivo: linhas "data: {...}" com pedaços em base64. */
export function audioDelta(line: string): string | null {
  if (!line.startsWith("data:")) return null;
  try {
    const event = JSON.parse(line.slice(5));
    const delta = event?.delta;
    return delta?.type === "audio" && typeof delta.data === "string" ? delta.data : null;
  } catch { return null; }
}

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

/** Quantidade de amostras ainda desconhecida: o áudio está sendo transmitido enquanto é gerado. */
export const LIVE = 0xffffffff;

export function header(rate: number, count: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12), view = new DataView(out.buffer);
  out.set([76, 66, 65, 49]);
  view.setUint32(4, rate, true);
  view.setUint32(8, count, true);
  return out;
}

/**
 * IMA ADPCM: um quarto do tamanho do WAV (uma aula de 90 s cai de 4,3 MB para 1,1 MB) sem perda
 * que se ouça na fala. Aceita o áudio em pedaços de qualquer tamanho; o par está em src/lib/lessonAudioFormat.ts.
 */
export class Packer {
  count = 0;
  private guess = 0; private index = 0; private half = -1; private odd = -1;

  /** PCM cru de 16 bits; um byte sobrando espera o próximo pedaço. */
  bytes(chunk: Uint8Array): Uint8Array<ArrayBuffer> {
    const lead = this.odd >= 0 ? 1 : 0, total = chunk.length + lead;
    const samples = new Int16Array(total >> 1);
    const at = (i: number) => (lead ? (i === 0 ? this.odd : chunk[i - 1]) : chunk[i]);
    for (let i = 0; i < samples.length; i++) samples[i] = (at(i * 2) | (at(i * 2 + 1) << 8)) << 16 >> 16;
    this.odd = total % 2 ? chunk[chunk.length - 1] : -1;
    return this.samples(samples);
  }

  samples(samples: Int16Array): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array((samples.length + (this.half >= 0 ? 1 : 0)) >> 1);
    let n = 0;
    for (let i = 0; i < samples.length; i++) {
      const step = STEPS[this.index];
      let diff = samples[i] - this.guess, code = 0, delta = step >> 3;
      if (diff < 0) { code = 8; diff = -diff; }
      if (diff >= step) { code |= 4; diff -= step; delta += step; }
      if (diff >= step >> 1) { code |= 2; diff -= step >> 1; delta += step >> 1; }
      if (diff >= step >> 2) { code |= 1; delta += step >> 2; }
      this.guess = Math.max(-32768, Math.min(32767, this.guess + (code & 8 ? -delta : delta)));
      this.index = Math.max(0, Math.min(88, this.index + SHIFT[code & 7]));
      if (this.half < 0) this.half = code; else { out[n++] = this.half | (code << 4); this.half = -1; }
    }
    this.count += samples.length;
    return out;
  }

  /** Meio byte que sobrou no fim. */
  end(): Uint8Array<ArrayBuffer> {
    const out = this.half < 0 ? new Uint8Array(0) : Uint8Array.of(this.half);
    this.half = -1;
    return out;
  }
}

export function join(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export function pack({ samples, rate }: Pcm): Uint8Array<ArrayBuffer> {
  const packer = new Packer();
  return join([header(rate, samples.length), packer.samples(samples), packer.end()]);
}
