// Áudio da videoaula: toca enquanto o servidor ainda está gerando, e acha onde cada cena começa.
import { supabase } from "@/integrations/supabase/client";
import { liveStarts, sceneStarts, silences, toWav, Unpacker } from "./lessonAudioFormat";
import type { LessonVoice } from "./studyProfile";

export interface Slice { url: string; from: number; to: number }

/** Uma faixa que cresce. O player pede trechos (`slice`) e é avisado quando chega mais som. */
export class LessonTrack {
  starts = [0];
  state: "loading" | "ready" | "failed" = "loading";
  private audio = new Unpacker();
  private listeners = new Set<() => void>();
  private safe = 0;
  constructor(private weights: number[]) {}

  get seconds() { return this.audio.seconds; }
  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private tell() { this.listeners.forEach((fn) => fn()); }

  push(chunk: Uint8Array) {
    if (!this.audio.push(chunk)) return false;
    const gaps = silences(this.audio.loud), last = gaps[gaps.length - 1];
    if (last) this.safe = (last.from + last.to) / 2;
    const found = liveStarts(gaps, this.audio.seconds, this.weights);
    if (found.length > this.starts.length) this.starts = found;
    this.tell();
    return true;
  }
  finish(ok: boolean) {
    if (ok && this.audio.whole) {
      this.safe = this.audio.seconds;
      this.starts = sceneStarts({ samples: this.audio.samples.subarray(0, this.audio.length), rate: this.audio.rate }, this.weights);
      this.state = "ready";
    } else this.state = "failed";
    this.tell();
  }

  /** Som pronto a partir de `from`, terminando sempre numa pausa para a emenda não aparecer. null = ainda não chegou. */
  slice(from: number, least = 1.2): Slice | null {
    const { rate, samples } = this.audio;
    if (!rate || this.safe - from < (this.state === "loading" ? least : 0.05)) return null;
    const cut = samples.subarray(Math.round(from * rate), Math.round(this.safe * rate));
    return { url: URL.createObjectURL(new Blob([toWav({ samples: cut, rate })], { type: "audio/wav" })), from, to: this.safe };
  }
}

let shared: HTMLAudioElement | null = null;
/** Um player só para a aula: o iPhone libera o som do elemento que tocou dentro do toque do aluno. */
export const lessonAudio = () => (shared ??= new Audio());
/** Chame dentro do toque que abre a videoaula. */
export function primeLessonAudio() {
  const el = lessonAudio();
  if (el.src) return;
  el.src = URL.createObjectURL(new Blob([toWav({ samples: new Int16Array(240), rate: 24000 })], { type: "audio/wav" }));
  void el.play().catch(() => {});
}

const URL_VOICE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lesson-voice`;

async function ask(body: Record<string, unknown>): Promise<ReadableStreamDefaultReader<Uint8Array> | null> {
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
  const { data } = await supabase.auth.getSession();
  const response = await fetch(URL_VOICE, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${data.session?.access_token ?? key}` },
    body: JSON.stringify({ ...body, stream: true }),
  });
  if (!response.ok || !response.body || !/octet-stream/.test(response.headers.get("Content-Type") ?? "")) return null;
  return response.body.getReader();
}

const tracks = new Map<string, LessonTrack>();

/** Uma faixa para a aula toda. Devolve na hora: o som vai chegando, e `state` diz se deu certo. */
export function lessonTrack(lines: string[], voice: LessonVoice, lang: string): LessonTrack {
  const key = `${voice}|${lines.join("\n")}`;
  const known = tracks.get(key);
  if (known && known.state !== "failed") return known;
  const track = new LessonTrack(lines.map((l) => l.replace(/<[^>]*>/g, "").length));
  tracks.set(key, track);
  // Guarda só as últimas aulas para não encher a memória do celular.
  if (tracks.size > 3) tracks.delete(tracks.keys().next().value as string);
  void (async () => {
    try {
      const reader = await ask({ lines, voice, lang });
      if (!reader) return track.finish(false);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!track.push(value)) { void reader.cancel(); return track.finish(false); }
      }
      track.finish(true);
    } catch { track.finish(track.seconds > 5); }
  })();
  return track;
}

const samples = new Map<string, Promise<string | null>>();
/** Frase curta para ouvir a voz antes de escolher. */
export function voiceSample(voice: LessonVoice, lang: string): Promise<string | null> {
  const key = `${voice}|${lang.slice(0, 2)}`;
  const known = samples.get(key);
  if (known) return known;
  const job = (async () => {
    try {
      const reader = await ask({ sample: true, voice, lang });
      if (!reader) return null;
      const audio = new Unpacker();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!audio.push(value)) return null;
      }
      return audio.whole ? URL.createObjectURL(new Blob([toWav({ samples: audio.samples.subarray(0, audio.length), rate: audio.rate })], { type: "audio/wav" })) : null;
    } catch { return null; }
  })();
  samples.set(key, job);
  void job.then((url) => { if (!url) samples.delete(key); });
  return job;
}
