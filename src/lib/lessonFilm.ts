// Pede ao servidor o filme da aula, que chega cena por cena. Um pedido por material, guardado enquanto a página estiver aberta.
import { supabase } from "@/integrations/supabase/client";
import type { StudyContent } from "@/types/study";
import { readFilm } from "./filmScript";
import type { Scene } from "./lessonScene";
import { lessonMaterial } from "./lessonVideo";

export class LessonFilm {
  scenes: Scene[] | null = null;
  state: "loading" | "ready" | "failed" = "loading";
  private listeners = new Set<() => void>();
  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  update(scenes: Scene[] | null, state: LessonFilm["state"]) { this.scenes = scenes ?? this.scenes; this.state = state; this.listeners.forEach((fn) => fn()); }
}

const films = new Map<string, LessonFilm>();

export function lessonFilm(content: Partial<StudyContent>, tema: string, lang: string, perfil: unknown): LessonFilm {
  const material = lessonMaterial(content), key = `${lang}|${tema}|${material}`;
  const known = films.get(key);
  if (known && known.state !== "failed") return known;
  const film = new LessonFilm();
  films.set(key, film);
  if (films.size > 6) films.delete(films.keys().next().value as string);
  void (async () => {
    let text = "";
    try {
      const api = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
      const { data } = await supabase.auth.getSession();
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lesson-film`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: api, Authorization: `Bearer ${data.session?.access_token ?? api}` },
        body: JSON.stringify({ tema, material, idioma: lang, perfil }),
      });
      if (!response.ok || !response.body) return film.update(null, "failed");
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let seen = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        // Só relê quando uma parte nova fechou: o roteiro ou mais um desenho.
        const marks = text.split("@@CENA").length + text.split("</svg>").length;
        if (marks !== seen) { seen = marks; film.update(readFilm(text, false), "loading"); }
      }
    } catch { /* conexão caiu: aproveita o que chegou */ }
    const whole = readFilm(text, true);
    film.update(whole, whole ? "ready" : "failed");
  })();
  return film;
}
