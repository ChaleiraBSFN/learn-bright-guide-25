// Rotina de estudo: gera perguntas sobre um tema e corrige as respostas do aluno.
// action "question"  → { pergunta, dica }
// action "evaluate"  → { nota, correta, feedback, respostaModelo, proximaPergunta, proximaDica }
// action "analyze"   → { tema, materia, descricao, conceitos, perguntas: [{ enunciado, dica }] } a partir de uma foto
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { getGeminiKeys, callGeminiPool } from "../_shared/gemini-pool.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const requestSchema = z.object({
  action: z.enum(["question", "evaluate", "analyze"]),
  tema: z.string().max(300).optional().default(""),
  materia: z.string().max(60).optional().default(""),
  nivel: z.string().max(40).optional().default("medio"),
  idioma: z.string().nullable().optional().transform((v) => v || "pt-BR"),
  pergunta: z.string().max(2000).optional(),
  resposta: z.string().max(4000).optional(),
  anteriores: z.array(z.string().max(600)).max(30).optional().default([]),
  numero: z.number().int().min(1).max(200).optional().default(1),
  // true = só corrigir (a próxima pergunta é gerada em paralelo por outra chamada, mais rápido)
  semProxima: z.boolean().optional().default(false),
  // Foto do material (data URL de imagem, já reduzida pelo site). Só na ação "analyze".
  imagem: z.string().max(7_000_000).optional(),
  // Perguntas de uma foto que servem de modelo para exercícios novos no mesmo estilo.
  referencias: z.array(z.string().max(300)).max(8).optional().default([]),
});

const IMAGE_HEADER = /^data:image\/(png|jpeg|jpg|webp|heic|heif);base64,/i;
const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** A análise da foto chega da IA; só passa adiante o formato esperado, com limites. */
function sanitizeAnalysis(raw: any) {
  const tema = clip(raw?.tema, 120);
  if (!tema) return null;
  const conceitos = (Array.isArray(raw?.conceitos) ? raw.conceitos : []).map((c: unknown) => clip(c, 60)).filter(Boolean).slice(0, 6);
  const perguntas = (Array.isArray(raw?.perguntas) ? raw.perguntas : [])
    .filter((p: unknown) => p && typeof p === "object")
    .map((p: any) => ({ enunciado: clip(p.enunciado, 600).replace(/^\d{1,3}\s*[).:-]\s*/, ""), dica: clip(p.dica, 200) }))
    .filter((p: { enunciado: string }) => p.enunciado)
    .slice(0, 12);
  return { tema, materia: clip(raw?.materia, 60), descricao: clip(raw?.descricao, 300), conceitos, perguntas };
}

const langMap: Record<string, string> = {
  "pt-BR": "português brasileiro", en: "English", es: "español", fr: "français",
  de: "Deutsch", it: "italiano", zh: "中文", ja: "日本語", ru: "русский",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function parseJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try { return JSON.parse(m[0]); } catch { /* fallthrough */ }
    }
    return null;
  }
}

// Limite por usuário (ou por IP, sem login) para ninguém esgotar a cota da IA.
const toAnonUuid = async (input: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

/** Limite de uso + plano: Pro é decidido aqui, no servidor, pela função is_buddy do banco. */
async function allowed(req: Request): Promise<{ ok: boolean; pro: boolean }> {
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    let userId: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const ac = createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authHeader } } });
      const { data } = await ac.auth.getUser();
      userId = data.user?.id ?? null;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const id = userId || await toAnonUuid(`anon_${ip}`);
    const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data: ok } = await svc.rpc("check_rate_limit", {
      _user_id: id, _endpoint: "study-session", _max_requests: userId ? 60 : 20, _window_minutes: 1,
    });
    let pro = false;
    if (userId) {
      const { data: isBuddy } = await svc.rpc("is_buddy", { _user_id: userId });
      pro = isBuddy === true;
    }
    return { ok: ok !== false, pro };
  } catch (e) {
    console.error("[study-session] rate-limit error", e);
    return { ok: true, pro: false }; // falha do limitador não derruba o estudo
  }
}


// Figura (gráfico/tabela) chega como DADOS; aceita só o formato conhecido e com limites.
function sanitizeFigure(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const str = (v: unknown, max = 60) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");
  const num = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
  const titulo = str(f.titulo, 80) || undefined;
  if (f.tipo === "tabela") {
    const colunas = Array.isArray(f.colunas) ? f.colunas.slice(0, 6).map((c) => str(c, 40)) : [];
    const linhas = Array.isArray(f.linhas) ? f.linhas.slice(0, 10).filter(Array.isArray).map((l) => (l as unknown[]).slice(0, colunas.length).map((c) => str(c, 40))) : [];
    return colunas.length >= 2 && linhas.length ? { tipo: "tabela", titulo, colunas, linhas } : null;
  }
  if (f.tipo !== "linha" && f.tipo !== "barras") return null;
  const series = (Array.isArray(f.series) ? f.series : []).slice(0, 3).map((s) => {
    const o = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
    const pontos = (Array.isArray(o.pontos) ? o.pontos : []).slice(0, 16)
      .map((p) => (Array.isArray(p) && p.length >= 2 && num(p[1]) !== null ? [f.tipo === "barras" ? str(p[0], 20) : num(p[0]), num(p[1])] : null))
      .filter((p) => p && (f.tipo === "barras" || p[0] !== null));
    return { nome: str(o.nome, 30) || undefined, pontos };
  }).filter((s) => s.pontos.length >= 2);
  if (!series.length) return null;
  return { tipo: f.tipo, titulo, eixoX: str(f.eixoX, 40) || "x", eixoY: str(f.eixoY, 40) || "y", series, sombrear: f.sombrear === true };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const gate = await allowed(req);
  if (!gate.ok) return json({ error: "Muitas perguntas ao mesmo tempo. Tente de novo em instantes." }, 429);

  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) return json({ error: "Dados inválidos." }, 400);
    const { action, tema, nivel, idioma, pergunta, resposta, anteriores, numero, semProxima, materia, imagem, referencias } = parsed.data;
    if (action !== "analyze" && !tema.trim()) return json({ error: "Dados inválidos." }, 400);
    // Matérias de exatas (ou temas com números) pedem perguntas de cálculo.
    const exatas = /matem|f[ií]sic|qu[ií]mic|estat|financ|geometr|[aá]lgebr|c[aá]lcul|equa[cç]|fun[cç][aã]o|porcent|juros|math|physic|chemi/i.test(`${materia} ${tema}`);
    const regraCalculo = exatas
      ? `\n- como é matéria de exatas, pelo menos metade das perguntas deve ser um CÁLCULO com números concretos (dados no enunciado), com resposta numérica e unidade quando houver; peça para mostrar a conta. Alterne com perguntas de conceito.`
      : "";
    const contexto = materia ? `${materia} — ${tema}` : tema;
    const lang = langMap[idioma] || "português brasileiro";

    const keys = getGeminiKeys();
    if (keys.length === 0) return json({ error: "Serviço não configurado." }, 500);

    if (action === "analyze") {
      if (!imagem || !IMAGE_HEADER.test(imagem.slice(0, 40))) return json({ error: "Envie uma foto em JPG, PNG ou WEBP." }, 400);
      const analyzePrompt = `Você é o Learn Buddy. Um estudante de nível "${nivel}" mandou a foto de um material de estudo (lista de exercícios, prova, livro, caderno ou quadro). Analise a imagem com cuidado.
- Leia TODAS as perguntas ou exercícios visíveis, na ordem, e transcreva cada enunciado fielmente (traduza para ${lang} se precisar). Mantenha números, unidades e alternativas; se houver alternativas, coloque no enunciado como "a) ... b) ...".
- Se uma pergunta depender de um gráfico, tabela ou figura da foto, escreva no enunciado os dados que o aluno precisa para responder.
- Para cada pergunta, escreva uma dica de até 20 palavras que aponta por onde começar (fórmula, palavra-chave ou comparação), sem entregar a resposta.
- Se a foto não tiver perguntas (só teoria, esquema ou texto), crie de 3 a 5 perguntas curtas que testem o entendimento do que aparece nela.
- No máximo 12 perguntas.
- Se a imagem não for material de estudo ou estiver ilegível, devolva "perguntas": [] e explique em "descricao".
Responda em ${lang}, SOMENTE com JSON no formato:
{"tema": "tema curto, até 6 palavras", "materia": "matéria escolar", "descricao": "1 frase sobre o que a foto mostra", "conceitos": ["até 5 conceitos-chave"], "perguntas": [{"enunciado": "...", "dica": "..."}]}`;
      const { text, lastStatus } = await callGeminiPool({
        models: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
        keys,
        prompt: analyzePrompt,
        maxTokens: 3000,
        temperature: 0.3,
        imagemBase64: imagem,
        jsonMode: true,
        timeoutMs: 30_000,
        label: "study-session-photo",
        race: 2,
        noThinking: true,
      });
      if (!text) {
        const isRate = lastStatus === 429;
        return json({ error: isRate ? "Muitas perguntas ao mesmo tempo. Tente de novo em instantes." : "Serviço indisponível." }, isRate ? 429 : 503);
      }
      const analysis = sanitizeAnalysis(parseJson(text));
      if (!analysis) return json({ error: "Não consegui entender a foto. Tente uma foto mais nítida." }, 422);
      return json(analysis);
    }

    const modelo = referencias.length
      ? `\n- siga o estilo, o formato e o nível destas perguntas que o aluno trouxe numa foto, mudando números, situações e o que é pedido (crie uma pergunta NOVA, nunca copie nem só troque palavras):\n${referencias.map((r) => `  • ${r}`).join("\n")}`
      : "";
    const evitar = anteriores.length
      ? `\nNÃO repita nem reformule estas perguntas já feitas:\n${anteriores.map((p) => `- ${p}`).join("\n")}`
      : "";

    const regrasPergunta = `A pergunta deve:
- ser curta (máx. 30 palavras), clara e respondível em 1 a 4 frases;
- testar entendimento (por quê, como, exemplo, comparação), não só decoreba;
- aumentar um pouco a dificuldade conforme o número da pergunta (esta é a nº ${numero});
- variar o subtópico dentro do tema;
- se a pergunta citar gráfico, curva, tabela ou dados visuais (ex.: "área sob a curva F × t"), ela DEVE vir com "figura" contendo os dados para o site desenhar; nunca cite um gráfico sem mandar a figura. Sem figura, escreva os dados no próprio enunciado.${regraCalculo}${modelo}${evitar}`;

    let prompt: string;
    if (action === "question") {
      prompt = `Você é o Learn Buddy, tutor que faz uma sessão de perguntas para um estudante de nível "${nivel}" sobre o tema "${contexto}".
${regrasPergunta}
Responda em ${lang}, SOMENTE com JSON no formato:
{"pergunta": "texto da pergunta", "figura": null OU {"tipo":"linha"|"barras","titulo":"curto","eixoX":"t (s)","eixoY":"F (N)","series":[{"nome":"opcional","pontos":[[0,0],[2,10],[4,10],[6,0]]}],"sombrear":true se a área sob a curva importa} OU {"tipo":"tabela","titulo":"curto","colunas":["...","..."],"linhas":[["...","..."]]}, "dica": "dica de até 20 palavras, específica desta pergunta e desta matéria: aponte por onde começar (a fórmula ou lei a usar, a palavra-chave, a comparação ou um exemplo do dia a dia que leva à resposta). Proibido dica genérica como 'pense no conceito', 'leia com atenção' ou repetir a pergunta. Não entregue a resposta."}`;
    } else {
      if (!pergunta) return json({ error: "Pergunta ausente." }, 400);
      prompt = `Você é o Learn Buddy, tutor caloroso e justo. Corrija a resposta de um estudante de nível "${nivel}" sobre "${contexto}".${exatas ? " Se a pergunta for de cálculo, confira a conta: resultado certo com raciocínio coerente vale nota alta; erro só de conta no fim, nota parcial. Na resposta ideal, mostre a conta resumida." : ""}

Pergunta: ${pergunta}
Resposta do estudante: ${resposta?.trim() || "(em branco)"}

Avalie o conteúdo, não a ortografia. Seja encorajador, específico e breve.
Regras de nota (valem para qualquer matéria):
- Primeiro escreva a RESPOSTA BREVE: o essencial que responde a pergunta, em 1 frase curta (máx. 25 palavras), do jeito que um bom aluno diria numa prova.
- Se a resposta do estudante tem a ideia central da resposta breve (mesmo com palavras simples, incompleta nos detalhes ou sem fórmula), ela está CERTA: nota mínima 7. Detalhes extras da resposta completa só levam de 7 para 10.
- Nota abaixo de 7 só quando a ideia central está errada, ausente ou confusa.
- No feedback, se estiver certa, diga que acertou o essencial e o que acrescentaria para ficar completa.
- Contas fáceis de ler: use "×" (nunca "*"), "÷" ou a/b, expoentes como "t²" e "√", nomes curtos (v, t, d, F, m), nunca nomes de código como "x_hel(t)" ou "v_carro". Uma operação por passo, já com o número no lugar e a unidade ("d = 30 × 4 = 120 m").${semProxima ? "" : `
Depois crie a PRÓXIMA pergunta da sessão.
${regrasPergunta.replace(`nº ${numero}`, `nº ${numero + 1}`)}`}

Responda em ${lang}, SOMENTE com JSON no formato:
{
 "nota": número de 0 a 10,
 "correta": true se nota >= 7,
 "feedback": "2 a 3 frases: o que acertou, o que faltou ou errou",
 "respostaBreve": "o essencial em 1 frase curta (máx. 25 palavras)",
 "respostaModelo": "resposta completa em 3 a 5 tópicos curtos, um por linha, cada um começando com '- '; linguagem simples de estudante, sem jargão (todo termo técnico vem explicado entre parênteses); inclua um exemplo do dia a dia ou a fórmula/conta resumida quando ajudar"${gate.pro ? `,
 "melhorar": "2 passos práticos e específicos para a resposta chegar a nota 10",
 "conceitos": ["até 3 conceitos-chave que a resposta ideal usa"]` : ""}${semProxima ? "" : `,
 "proximaPergunta": "texto da próxima pergunta",
 "proximaFigura": null OU {"tipo":"linha"|"barras","titulo":"curto","eixoX":"t (s)","eixoY":"F (N)","series":[{"nome":"opcional","pontos":[[0,0],[2,10],[4,10],[6,0]]}],"sombrear":true se a área sob a curva importa} OU {"tipo":"tabela","titulo":"curto","colunas":["...","..."],"linhas":[["...","..."]]},
 "proximaDica": "dica de até 20 palavras, específica desta pergunta e desta matéria: aponte por onde começar (a fórmula ou lei a usar, a palavra-chave, a comparação ou um exemplo do dia a dia que leva à resposta). Proibido dica genérica como 'pense no conceito', 'leia com atenção' ou repetir a pergunta. Não entregue a resposta."`}
}`;
    }

    const { text, lastStatus } = await callGeminiPool({
      models: ["gemini-2.5-flash-lite", "gemini-2.5-flash"],
      keys,
      prompt,
      maxTokens: action === "question" ? 520 : (semProxima ? 550 : 900) + (gate.pro ? 250 : 0),
      temperature: action === "question" ? 0.9 : 0.4,
      jsonMode: true,
      timeoutMs: 14_000,
      label: "study-session",
      race: 2,
      noThinking: true,
    });

    if (!text) {
      const isRate = lastStatus === 429;
      return json({ error: isRate ? "Muitas perguntas ao mesmo tempo. Tente de novo em instantes." : "Serviço indisponível." }, isRate ? 429 : 503);
    }

    const data = parseJson(text);
    if (!data) return json({ error: "Resposta inválida da IA." }, 502);

    if (action === "question") {
      if (!data.pergunta) return json({ error: "Resposta inválida da IA." }, 502);
      return json({ pergunta: String(data.pergunta), dica: data.dica ? String(data.dica) : "", figura: sanitizeFigure(data.figura) });
    }

    const nota = Math.max(0, Math.min(10, Math.round(Number(data.nota) || 0)));
    return json({
      nota,
      correta: nota >= 7, // nota 7 ou mais conta como acerto
      feedback: String(data.feedback || ""),
      respostaBreve: String(data.respostaBreve || "").slice(0, 400),
      respostaModelo: String(data.respostaModelo || ""),
      proximaPergunta: String(data.proximaPergunta || ""),
      proximaDica: String(data.proximaDica || ""),
      proximaFigura: sanitizeFigure(data.proximaFigura),
      ...(gate.pro ? {
        melhorar: String(data.melhorar || "").slice(0, 600),
        conceitos: Array.isArray(data.conceitos) ? data.conceitos.slice(0, 3).map((c: unknown) => String(c).slice(0, 60)) : [],
      } : {}),
    });
  } catch (error) {
    console.error("[study-session] error:", error);
    return json({ error: "Erro na sessão de estudo." }, 500);
  }
});
