// Áudio da videoaula: abre o arquivo compacto do servidor, acha onde cada cena começa e prepara para tocar.
import { supabase } from "@/integrations/supabase/client";
import { decode, sceneStarts, toWav } from "./lessonAudioFormat";

export interface LessonTrack { url: string; starts: number[] }

const ready = new Map<string, Promise<LessonTrack | null>>();

/** Uma faixa para a aula toda, com voz natural. null quando a voz não está disponível agora. */
export function loadLessonTrack(lines: string[]): Promise<LessonTrack | null> {
  const key = lines.join("\n");
  const known = ready.get(key);
  if (known) return known;
  const job = (async () => {
    try {
      const { data, error } = await supabase.functions.invoke("lesson-voice", { body: { lines } });
      if (error || !(data instanceof Blob)) return null;
      const pcm = decode(new Uint8Array(await data.arrayBuffer()));
      if (!pcm) return null;
      return { url: URL.createObjectURL(new Blob([toWav(pcm)], { type: "audio/wav" })), starts: sceneStarts(pcm, lines.map((l) => l.length)) };
    } catch { return null; }
  })();
  ready.set(key, job);
  void job.then((track) => { if (!track) ready.delete(key); });
  // Guarda só as últimas aulas para não encher a memória do celular.
  if (ready.size > 3) {
    const [oldest, old] = ready.entries().next().value as [string, Promise<LessonTrack | null>];
    ready.delete(oldest);
    void old.then((t) => t && URL.revokeObjectURL(t.url));
  }
  return job;
}
