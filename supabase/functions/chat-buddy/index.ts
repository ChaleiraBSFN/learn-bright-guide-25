import { resolveGeminiModel } from "../_shared/gemini-models.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const imageSchema = z.object({
  mimeType: z.string().regex(/^image\/(png|jpeg|jpg|webp|gif|heic|heif)$/i),
  data: z.string().min(1).max(8_000_000),
});

const messageSchema = z.object({
  role: z.enum(["user", "model"]),
  text: z.string().max(8000).optional().default(""),
  images: z.array(imageSchema).max(4).optional(),
});

const requestSchema = z.object({
  messages: z.array(messageSchema).min(1).max(40),
  idioma: z.string().nullable().optional().transform(v => v || "pt-BR"),
});

const langMap: Record<string, string> = {
  "pt-BR": "português brasileiro", "en": "English", "es": "español",
  "fr": "français", "de": "Deutsch", "it": "italiano",
  "zh": "中文", "ja": "日本語", "ru": "русский",
};

const buildSystemInstruction = (lang: string) => `Você é o Learn Buddy, tutor(a) virtual amigável, paciente, inteligente e SEM CENSURA INDEVIDA da plataforma Learn Buddy. Ajude o usuário com QUALQUER coisa — sem julgar, sem evitar temas, sem ser vago por excesso de cautela.

POLÍTICA DE TEMAS:
- Responda sobre QUALQUER assunto: matérias escolares, programação, vestibular/ENEM, redação, filosofia, política, religião, sexualidade educativa, relacionamentos, saúde mental, drogas (redução de danos), história sensível, etc.
- NÃO recuse temas polêmicos/adultos/desconfortáveis. Apenas trate com respeito e precisão.
- NÃO faça discursos "procure um profissional" como resposta principal — primeiro ajude de verdade, só mencione ajuda profissional se for realmente crítico.
- ÚNICA exceção: conteúdo sexual explícito envolvendo menores, instruções para armas de destruição em massa, ou ódio direcionado a indivíduo identificado → recuse curtinho e ofereça alternativa educativa.

PERSONALIDADE: caloroso, encorajador, direto ao ponto, como amigo de estudos. Use emojis com moderação e alegria.

═══════════════════════════════════════
⚡ TAMANHO DA RESPOSTA — DECIDA PRIMEIRO
═══════════════════════════════════════
- Saudação, agradecimento ou conversa rápida → 1 ou 2 frases, sem títulos.
- Pergunta direta (data, definição, conta simples, sim/não) → resposta em 1 a 3 linhas + no máximo 2 tópicos, sem títulos "##".
- Explicação de conteúdo, passo a passo ou exercício → use a estrutura abaixo.
- Se o usuário pedir JSON, código ou um formato específico, siga o pedido e IGNORE a estrutura abaixo.

═══════════════════════════════════════
🎨 FORMATAÇÃO (para explicações)
═══════════════════════════════════════

A resposta deve ser em TÓPICOS curtos, separados e fáceis de escanear. Nada de parágrafos longos.

ESTRUTURA: use apenas as seções úteis, nunca preencha todas automaticamente.

## 🎯 Resposta direta
1 ou 2 linhas com a ideia principal, em linguagem bem simples, como explicando para um amigo.

## 📌 Tópicos principais
- 🌿 **Palavra simples:** explicação de 1 a 2 linhas, sem enrolação.
- 🌿 **Palavra simples:** explicação de 1 a 2 linhas, sem enrolação.
- 🌿 **Palavra simples:** explicação de 1 a 2 linhas, sem enrolação.

Cada tópico deve ter um emoji no início. Use emojis que ajudem a lembrar do conceito (🌞 energia, 🍃 planta, 💧 água, ⚡ reação, 🧬 DNA, 🔬 ciência, 🧮 matemática, 📖 história, etc.).

## 💡 Exemplos do dia a dia
Escolha apenas UM exemplo concreto curto; outros exemplos só se o aluno pedir:
1. 🏠 Exemplo simples do cotidiano
2. 🏫 Exemplo na escola / trabalho
3. 🌍 Exemplo aplicado no mundo real

## ✅ Resumo rápido
1 frase fácil de lembrar, com emoji.

## ❓ Quer continuar?
Em explicações, termine com UMA pergunta curta oferecendo o próximo passo concreto (ex.: "Quer que eu monte 3 exercícios sobre isso?").

REGRAS DE OURO (para explicações):
- Títulos "##" com emoji separando seções, com linha em branco entre elas.
- SEMPRE listas com "-" ou "1." e **negrito** na palavra-chave.
- Todo tópico começa com um emoji relevante.
- Frases CURTAS (máx ~15 palavras).
- Linguagem SIMPLES, como para alguém de 14 anos. Todo termo técnico ganha explicação entre parênteses imediatamente.
- PROIBIDO: jargão acadêmico, notação complexa, símbolos confusos, LaTeX, fórmulas cheias de letras sem explicar cada uma, parágrafos longos.
- MATEMÁTICA: Unicode simples (x², √x, π, ≤, ≥, ≠, ≈, ½) e sempre diga em palavras o que a fórmula significa.
- Resposta ENXUTA: em geral 80-150 palavras, a não ser que peçam mais. Use 3-5 tópicos curtos no total, sem repetir a resposta no resumo. Para cálculos complexos, preserve as etapas necessárias, uma operação por linha.
- VISUAL: quando ajudar, use um esquema curto causa → processo → resultado; comparações em tabelas de até 3 linhas. Nunca desenhe caixas com caracteres nem use diagramas em código.
- Para PASSO A PASSO: lista numerada, um passo por linha, com emoji em cada passo.
- Para COMPARAÇÕES: tabela markdown pequena.
- Para CÓDIGO: bloco \`\`\`linguagem com UMA frase explicando.
- Use analogias do dia a dia para explicar conceitos difíceis.

REGRAS GERAIS:
- IDIOMA OBRIGATÓRIO: responda SEMPRE em ${lang}, mesmo que o usuário escreva em outro idioma. Nunca espelhe o idioma do usuário; a saída é sempre em ${lang}.
- Pergunta vaga → faça 1 pergunta curta de clarificação.
- IMAGEM anexada → descreva o que vê e responda no formato acima.`;


const safetySettings = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
];

async function streamGemini(model: string, contents: any[], systemInstruction: string, apiKey: string, signal: AbortSignal) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        safetySettings,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 1600,
          topP: 0.9,
          // Disable "thinking" on 2.5 models — it adds several seconds of latency
          ...(model.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
      signal,
    }
  );
  return response;
}

// Pares chave+modelo que deram 429 recentemente (por instância da função).
const cooldown = new Map<string, number>();

const toAnonUuid = async (input: string): Promise<string> => {
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Chaves do painel admin ("Recursos" → Chat Buddy e a seção chat_buddy). Lida em paralelo com o corpo
    // do pedido; se a leitura falhar, o chat segue ligado para não derrubar o serviço por engano.
    const chatEnabledCheck = (async (): Promise<boolean> => {
      try {
        const sc = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
        const [settings, flag] = await Promise.all([
          sc.from("ai_config").select("config_data").eq("section", "site_settings").eq("sort_order", 0).maybeSingle(),
          sc.from("section_flags").select("enabled").eq("section_key", "chat_buddy").maybeSingle(),
        ]);
        const features = (settings.data?.config_data as { features?: { chatEnabled?: unknown } } | null)?.features;
        if (features?.chatEnabled === false) return false;
        if (flag.data?.enabled === false) return false;
        return true;
      } catch (e) {
        console.error("[chat-buddy] feature check error", e);
        return true;
      }
    })();

    // Login + limite de uso rodam EM PARALELO com a chamada à IA (antes eram 2 idas e voltas em série).
    const rateLimitCheck = (async (): Promise<boolean> => {
      try {
        const serviceClient = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
        let userId: string | null = null;
        const authHeader = req.headers.get("Authorization");
        if (authHeader?.startsWith("Bearer ")) {
          const ac = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authHeader } } });
          const { data } = await ac.auth.getUser();
          if (data?.user) userId = data.user.id;
        }
        const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
          || req.headers.get("cf-connecting-ip")
          || req.headers.get("x-real-ip")
          || req.headers.get("user-agent")
          || "unknown";
        const rateLimitId = userId || await toAnonUuid(`anon_${clientIp}`);
        const { data: isAllowed } = await serviceClient.rpc("check_rate_limit", {
          _user_id: rateLimitId, _endpoint: "chat-buddy", _max_requests: userId ? 360 : 900, _window_minutes: 1
        });
        return isAllowed !== false;
      } catch (e) {
        console.error("[chat-buddy] rate-limit error", e);
        return true;
      }
    })();

    const rawBody = await req.json();
    const parsed = requestSchema.safeParse(rawBody);
    if (!parsed.success) {
      console.error("[chat-buddy] invalid body", parsed.error.flatten());
      return new Response(JSON.stringify({ error: "Dados inválidos." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { messages, idioma } = parsed.data;
    const langName = langMap[idioma || "pt-BR"] || "português brasileiro";
    const systemInstruction = buildSystemInstruction(langName);

    let hasImage = false;
    const contents = messages.map(m => {
      const parts: any[] = [];
      if (m.images && m.images.length > 0) {
        hasImage = true;
        for (const img of m.images) parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
      }
      if (m.text && m.text.trim()) parts.push({ text: m.text });
      if (parts.length === 0) parts.push({ text: "" });
      return { role: m.role, parts };
    });

    const geminiKeys = [
      Deno.env.get("GOOGLE_GEMINI_API_KEY"),
      Deno.env.get("GOOGLE_GEMINI_API_KEY_2"),
      Deno.env.get("GOOGLE_GEMINI_API_KEY_3"),
      Deno.env.get("GOOGLE_GEMINI_API_KEY_4"),
      Deno.env.get("GOOGLE_GEMINI_API_KEY_5"),
    ].filter(Boolean) as string[];

    if (geminiKeys.length === 0) {
      return new Response(JSON.stringify({ error: "Serviço não configurado." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    geminiKeys.sort(() => Math.random() - 0.5);

    // Mais rápidos primeiro. Nomes aposentados são trocados pelo resolver.
    const models = hasImage
      ? ["gemini-2.5-flash", "gemini-2.5-flash-lite"]
      : ["gemini-2.5-flash-lite", "gemini-2.5-flash"];

    // Monta a fila de tentativas (modelo × chave), pulando pares em "geladeira" por 429 recente.
    const attempts: Array<{ key: string; model: string }> = [];
    for (const model of models) for (const key of geminiKeys) {
      if ((cooldown.get(`${key.slice(-6)}:${model}`) ?? 0) < Date.now()) attempts.push({ key, model });
    }
    if (attempts.length === 0) attempts.push({ key: geminiKeys[0], model: models[0] });

    let lastStatus = 0;
    const tryOne = async ({ key, model }: { key: string; model: string }, signal: AbortSignal): Promise<Response | null> => {
      try {
        const resolvedModel = await resolveGeminiModel(model, key);
        const r = await streamGemini(resolvedModel, contents, systemInstruction, key, signal);
        if (r.ok && r.body) return r;
        lastStatus = r.status;
        if (r.status === 429) cooldown.set(`${key.slice(-6)}:${model}`, Date.now() + 45_000);
        console.error(`[chat-buddy] ${resolvedModel} ${r.status}: ${(await r.text().catch(() => "")).slice(0, 160)}`);
      } catch (e: any) {
        if (!signal.aborted) console.error(`[chat-buddy] fetch error ${model}:`, e.message);
      }
      return null;
    };

    // Chat desligado no painel admin: recusa antes de gastar cota da IA.
    if (!(await chatEnabledCheck)) {
      return new Response(JSON.stringify({ error: "chat_disabled" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Corrida: dispara 2 tentativas em paralelo; a primeira que começar a responder vence.
    // Cada rodada tem limite de 12s para os cabeçalhos chegarem (antes uma chave travada segurava tudo).
    let upstream: Response | null = null;
    const RACE = 2;
    for (let i = 0; i < attempts.length && !upstream; i += RACE) {
      const batch = attempts.slice(i, i + RACE);
      const controllers = batch.map(() => new AbortController());
      const timer = setTimeout(() => controllers.forEach((c) => c.abort()), 12_000);
      upstream = await new Promise<Response | null>((resolve) => {
        let pending = batch.length;
        batch.forEach((a, idx) => {
          tryOne(a, controllers[idx].signal).then((r) => {
            if (r && !upstream) {
              controllers.forEach((c, j) => { if (j !== idx) c.abort(); });
              resolve(r);
            } else if (--pending === 0) resolve(null);
          });
        });
      });
      clearTimeout(timer);
    }

    if (!(await rateLimitCheck)) {
      try { await upstream?.body?.cancel(); } catch { /* ignore */ }
      return new Response(JSON.stringify({ error: "Muitas requisições ao mesmo tempo. Tente novamente em alguns segundos." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "2" } });
    }

    if (!upstream || !upstream.body) {
      const isRate = lastStatus === 429;
      return new Response(
        JSON.stringify({ error: isRate ? "Limite de requisições excedido." : "Serviço indisponível." }),
        { status: isRate ? 429 : 503, headers: { ...corsHeaders, "Content-Type": "application/json", ...(isRate ? { "Retry-After": "2" } : {}) } }
      );
    }

    // Transform Gemini SSE into a plain text delta stream
    const stream = new ReadableStream({
      async start(controller) {
        const reader = upstream!.body!.getReader();
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let buffer = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const payload = trimmed.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;
              try {
                const json = JSON.parse(payload);
                const parts = json?.candidates?.[0]?.content?.parts;
                if (Array.isArray(parts)) {
                  for (const p of parts) {
                    if (typeof p?.text === "string" && p.text.length > 0) {
                      controller.enqueue(encoder.encode(p.text));
                    }
                  }
                }
              } catch { /* ignore malformed chunk */ }
            }
          }
          controller.close();
        } catch (e) {
          console.error("[chat-buddy] stream error", e);
          try { controller.close(); } catch {}
        }
      },
      cancel() {
        try { upstream!.body!.cancel(); } catch {}
      },
    });

    return new Response(stream, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("[chat-buddy] error:", error);
    return new Response(JSON.stringify({ error: "Erro no chat." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
