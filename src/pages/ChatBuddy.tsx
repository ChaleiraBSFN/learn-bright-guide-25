import { Fragment, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, Send, Sparkles, Trash2, ImagePlus, X, Copy, Check, Square, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SEO } from "@/components/SEO";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import learnBuddyLogo from "@/assets/learn-buddy-logo.png";

interface ChatImage {
  mimeType: string;
  data: string; // base64 (no data: prefix)
  preview: string; // data url for UI
}

interface ChatMessage {
  role: "user" | "model";
  text: string;
  images?: { mimeType: string; data: string; preview: string }[];
}

const STORAGE_KEY = "lb_chat_buddy_messages";
const HISTORY_ID_KEY = "lb_chat_buddy_history_id";
const MAX_IMAGES = 3;
const MAX_DIM = 1280;
const JPEG_QUALITY = 0.82;

async function fileToCompressedBase64(file: File): Promise<ChatImage> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });
  let { width, height } = img;
  if (width > MAX_DIM || height > MAX_DIM) {
    const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, width, height);
  const out = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  const base64 = out.split(",")[1];
  return { mimeType: "image/jpeg", data: base64, preview: out };
}

function extractText(node: any): string {
  if (node == null) return "";
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (typeof node === "object" && node.props) return extractText(node.props.children);
  return "";
}

const CodeBlock = ({ children }: { children?: ReactNode }) => {
  const [copied, setCopied] = useState(false);
  const text = extractText(children);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="relative group my-3 not-prose">
      <button
        type="button"
        onClick={onCopy}
        className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-background/90 backdrop-blur px-2 py-1 text-[10px] font-medium text-foreground/70 hover:text-foreground hover:bg-background shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
        aria-label="Copiar"
      >
        {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
        {copied ? "Copiado" : "Copiar"}
      </button>
      <pre className="bg-muted text-foreground rounded-lg text-xs p-3 pr-16 border border-foreground/10 overflow-x-auto max-w-full">
        {children}
      </pre>
    </div>
  );
};

const CopyableBlock = ({ text, children }: { text: string; children: ReactNode }) => {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <div className="relative group my-3 not-prose">
      <button
        type="button"
        onClick={onCopy}
        className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 rounded-md border border-foreground/15 bg-background/90 backdrop-blur px-2 py-1 text-[10px] font-medium text-foreground/70 hover:text-foreground hover:bg-background shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
        aria-label="Copiar"
      >
        {copied ? <Check className="h-3 w-3 text-green-600" /> : <Copy className="h-3 w-3" />}
        {copied ? "Copiado" : "Copiar"}
      </button>
      <div className="overflow-x-auto max-w-full rounded-lg border border-foreground/10 bg-muted/40 p-2">
        {children}
      </div>
    </div>
  );
};



const AdSenseSlot = lazy(() => import("@/components/AdSenseSlot").then((m) => ({ default: m.AdSenseSlot })));

/**
 * Posição do único anúncio da conversa: antes da mensagem do aluno que vem depois
 * da 3ª resposta longa do Buddy. Nunca é o último item (fica longe do campo de texto).
 */
const findAdSlot = (messages: { role: string; text: string }[]) => {
  let long = 0;
  for (let i = 0; i < messages.length - 1; i++) {
    if (messages[i].role === "model" && messages[i].text.length > 400 && ++long === 3) return i + 1;
  }
  return -1;
};

const MessageActions = ({ text, canRegenerate, onRegenerate }: { text: string; canRegenerate: boolean; onRegenerate: () => void }) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* sem permissão de clipboard */ }
  };
  const btn = "inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground";
  return (
    <div className="mt-2 flex items-center gap-1 border-t border-foreground/5 pt-1.5">
      <button type="button" onClick={copy} className={btn} aria-label="Copiar resposta">
        {copied ? <Check className="h-3.5 w-3.5 text-secondary" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copiado" : "Copiar"}
      </button>
      {canRegenerate && (
        <button type="button" onClick={onRegenerate} className={btn} aria-label="Gerar outra resposta">
          <RefreshCw className="h-3.5 w-3.5" /> Outra resposta
        </button>
      )}
    </div>
  );
};

const ChatBuddy = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const initial = (location.state as any) || null;
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initial?.messages) return initial.messages as ChatMessage[];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });
  const [historyId, setHistoryId] = useState<string | null>(() => {
    if (initial?.historyId) return initial.historyId as string;
    try { return localStorage.getItem(HISTORY_ID_KEY); } catch { return null; }
  });
  const [input, setInput] = useState(() => typeof initial?.draft === "string" ? initial.draft : "");
  const [pendingImages, setPendingImages] = useState<ChatImage[]>([]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  /** Só rola sozinho se o aluno estiver perto do fim (não atrapalha quem subiu para reler). */
  const stickRef = useRef(true);
  const adBeforeIndex = findAdSlot(messages);

  useEffect(() => {
    const onScroll = () => {
      const fromBottom = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      stickRef.current = fromBottom < 160;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Campo de texto cresce com o conteúdo
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  // If we navigated in with state, persist it as the current session
  useEffect(() => {
    if (initial?.messages) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initial.messages)); } catch {}
    }
    if (initial?.historyId) {
      try { localStorage.setItem(HISTORY_ID_KEY, initial.historyId); } catch {}
    }
    // clear nav state so refresh doesn't replay it
    if (initial) navigate(location.pathname, { replace: true, state: null });
     
  }, []);

  useEffect(() => {
    try {
      // strip image data from storage to keep it small; keep previews only of last 6
      const slim = messages.slice(-30).map(m => ({ ...m, images: m.images?.slice(0, 3) }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {}
    if (stickRef.current) endRef.current?.scrollIntoView({ behavior: loading ? "auto" : "smooth", block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const onPickFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const slots = MAX_IMAGES - pendingImages.length;
    const arr = Array.from(files).slice(0, slots);
    const added: ChatImage[] = [];
    for (const f of arr) {
      if (!f.type.startsWith("image/")) continue;
      if (f.size > 15 * 1024 * 1024) {
        toast({ title: t("chatBuddy.imgTooBigTitle", "Imagem muito grande"), description: t("chatBuddy.imgTooBig", "Máx 15MB por imagem."), variant: "destructive" });
        continue;
      }
      try {
        added.push(await fileToCompressedBase64(f));
      } catch {
        toast({ title: "Erro", description: t("chatBuddy.imgFail", "Não foi possível ler a imagem."), variant: "destructive" });
      }
    }
    if (added.length) setPendingImages(p => [...p, ...added]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const send = (override?: string) => {
    const text = (override ?? input).trim();
    if ((!text && pendingImages.length === 0) || loading) return;
    const userMsg: ChatMessage = {
      role: "user",
      text,
      images: pendingImages.map(i => ({ mimeType: i.mimeType, data: i.data, preview: i.preview })),
    };
    if (override === undefined) setInput("");
    setPendingImages([]);
    stickRef.current = true;
    return runTurn(messages, userMsg);
  };

  /** Refaz a última resposta do Buddy. */
  const regenerate = () => {
    if (loading) return;
    const lastUser = [...messages].reverse().findIndex(m => m.role === "user");
    if (lastUser === -1) return;
    const idx = messages.length - 1 - lastUser;
    runTurn(messages.slice(0, idx), messages[idx]);
  };

  const stop = () => abortRef.current?.abort();

  const runTurn = async (snapshot: ChatMessage[], userMsg: ChatMessage) => {
    setMessages([...snapshot, userMsg, { role: "model", text: "" }]);
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    let acc = "";
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) headers["Authorization"] = `Bearer ${session.access_token}`;

      const recent = [...snapshot, userMsg].slice(-12).map(m => ({
        role: m.role,
        text: m.text || "",
        images: m.images?.map(i => ({ mimeType: i.mimeType, data: i.data })),
      }));
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-buddy`, {
        method: "POST",
        headers,
        body: JSON.stringify({ messages: recent, idioma: i18n.language }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || t("chatBuddy.error", "Falha ao responder."));
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let lastFlush = 0;
      let timer: number | undefined;
      const flush = () => {
        lastFlush = performance.now();
        setMessages(curr => {
          const copy = [...curr];
          const last = copy[copy.length - 1];
          if (last && last.role === "model") {
            copy[copy.length - 1] = { ...last, text: acc };
          }
          return copy;
        });
      };
      const scheduleFlush = () => {
        if (timer) return;
        const wait = Math.max(0, 50 - (performance.now() - lastFlush));
        timer = window.setTimeout(() => {
          timer = undefined;
          flush();
        }, wait);
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        scheduleFlush();
      }
      acc += decoder.decode();
      if (timer) clearTimeout(timer);
      flush();

      if (!acc.trim()) throw new Error(t("chatBuddy.error", "Falha ao responder."));

      // Save / update the conversation in the study history (logged users)
      if (user) {
        try {
          const finalMessages: ChatMessage[] = [...snapshot, userMsg, { role: "model", text: acc }];
          // strip ALL base64 image data from saved history to keep payload small
          const slim = finalMessages.map(m => ({
            role: m.role,
            text: m.text,
            images: m.images && m.images.length > 0
              ? m.images.map(i => ({ mimeType: i.mimeType, placeholder: true }))
              : undefined,
          }));
          const firstUserText = finalMessages.find(mm => mm.role === "user" && mm.text)?.text;
          const topic = (firstUserText || userMsg.text || "Chat").slice(0, 120);
          const payload = { messages: slim };

          let savedId: string | null = null;
          if (historyId) {
            const { data, error } = await supabase
              .from("user_history")
              .update({ content: payload, topic })
              .eq("id", historyId)
              .eq("user_id", user.id)
              .select("id")
              .maybeSingle();
            if (error) console.error("chat history update error", error);
            if (data?.id) savedId = data.id;
          }
          if (!savedId) {
            const { data, error } = await supabase
              .from("user_history")
              .insert({ user_id: user.id, type: "chat", topic, level: null, content: payload })
              .select("id")
              .single();
            if (error) {
              console.error("chat history insert error", error);
            } else if (data) {
              savedId = data.id;
              setHistoryId(data.id);
              try { localStorage.setItem(HISTORY_ID_KEY, data.id); } catch {}
            }
          }
        } catch (err) {
          console.error("Failed to save chat history", err);
        }
      }
    } catch (e: any) {
      if (e?.name === "AbortError") {
        // Parado pelo aluno: mantém o que já chegou (ou remove a bolha vazia).
        setMessages(curr => {
          const copy = [...curr];
          const last = copy[copy.length - 1];
          if (last?.role === "model") {
            if (acc.trim()) copy[copy.length - 1] = { ...last, text: acc };
            else copy.pop();
          }
          return copy;
        });
      } else {
        toast({ title: t("chatBuddy.errorTitle", "Erro"), description: e.message, variant: "destructive" });
        setMessages(snapshot);
        setInput(curr => curr || userMsg.text);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setHistoryId(null);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    try { localStorage.removeItem(HISTORY_ID_KEY); } catch {}
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files).filter(f => f.type.startsWith("image/"));
    if (files.length > 0) {
      e.preventDefault();
      const dt = new DataTransfer();
      files.forEach(f => dt.items.add(f));
      onPickFiles(dt.files);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex flex-col">
      <SEO title="Chat Buddy — Learn Buddy" description="Converse com o Learn Buddy: tutor IA para exercícios, código, estudos e dúvidas." path="/chat-buddy" />

      <header className="sticky top-0 z-30 border-b-2 border-foreground/15 bg-background/80 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} aria-label="Voltar"><ArrowLeft className="h-5 w-5" /></Button>
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <img src={learnBuddyLogo} alt="Learn Buddy" className="h-9 w-9 rounded-xl border-2 border-foreground/15 shadow-sm" />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold leading-tight truncate">{t("chatBuddy.title", "Chat Buddy")}</h1>
              <p className="text-[11px] text-muted-foreground leading-tight truncate">{t("chatBuddy.subtitle", "Seu tutor IA — pergunte qualquer coisa ✨")}</p>
            </div>
          </div>
          {messages.length > 0 && (
            <Button variant="ghost" size="icon" onClick={clearChat} aria-label={t("chatBuddy.clear", "Limpar conversa")} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-10 sm:py-16 px-4 space-y-4">
              <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border-2 border-foreground/10 shadow-lg">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold">{t("chatBuddy.heroTitle", "Olá! Em que posso ajudar?")}</h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">{t("chatBuddy.heroDesc", "Pergunte sobre matérias, peça exercícios, ajuda com código, roteiros de estudo, ou envie uma foto de um exercício.")}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl mx-auto pt-2">
                {[
                  t("chatBuddy.s1", "Me explique fotossíntese de forma simples"),
                  t("chatBuddy.s2", "Crie um plano de estudo de 7 dias para matemática"),
                  t("chatBuddy.s3", "Escreva uma função em Python para ordenar lista"),
                  t("chatBuddy.s4", "Me dê 3 exercícios sobre equação do 2º grau"),
                ].map((s, i) => (
                  <button key={i} onClick={() => send(s)} className="chip-glass text-left text-xs sm:text-sm">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => {
            if (m.role === "model" && !m.text && (!m.images || m.images.length === 0)) return null;
            return (
            <Fragment key={i}>
            {i === adBeforeIndex && (
              // Anúncio único da conversa: entre mensagens, nunca colado no campo de texto nem nos botões.
              <div className="py-4">
                <Suspense fallback={null}><AdSenseSlot variant="compact" /></Suspense>
              </div>
            )}
            <div className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              {m.role === "model" && (
                <img src={learnBuddyLogo} alt="" className="h-8 w-8 rounded-lg border border-foreground/15 mr-2 shrink-0 self-start mt-0.5" />
              )}
              <div className={`max-w-[85%] sm:max-w-[78%] min-w-0 overflow-hidden rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground rounded-br-md"
                  : "bg-card border-2 border-foreground/10 rounded-bl-md"
              }`}>
                {m.images && m.images.length > 0 && (
                  <div className={`flex flex-wrap gap-1.5 ${m.text ? "mb-2" : ""}`}>
                    {m.images.map((img, idx) => (
                      <img key={idx} src={img.preview} alt="" className="max-h-48 rounded-lg border border-foreground/15 object-cover" />
                    ))}
                  </div>
                )}
                {m.role === "model" ? (
                  <div className="prose prose-sm dark:prose-invert max-w-none break-words
                    prose-headings:font-display prose-headings:font-bold
                    prose-h1:text-base prose-h1:mt-4 prose-h1:mb-2 prose-h1:pb-1 prose-h1:border-b-2 prose-h1:border-primary/20
                    prose-h2:text-sm prose-h2:mt-4 prose-h2:mb-2 prose-h2:flex prose-h2:items-center prose-h2:gap-1.5 prose-h2:text-primary
                    prose-h3:text-sm prose-h3:mt-3 prose-h3:mb-1.5 prose-h3:text-foreground/90
                    prose-p:my-2 prose-p:leading-relaxed prose-p:break-words
                    prose-ul:my-2 prose-ul:space-y-1.5 prose-ol:my-2 prose-ol:space-y-1.5
                    prose-li:my-0 prose-li:leading-relaxed prose-li:marker:text-primary prose-li:break-words
                    prose-strong:text-foreground prose-strong:font-bold
                    prose-code:text-xs prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none prose-code:break-words
                    prose-blockquote:border-l-4 prose-blockquote:border-primary/40 prose-blockquote:bg-primary/5 prose-blockquote:py-1 prose-blockquote:px-3 prose-blockquote:my-2 prose-blockquote:not-italic prose-blockquote:rounded-r
                    prose-hr:my-4 prose-hr:border-foreground/10
                    prose-a:text-primary prose-a:break-all">
                    <ReactMarkdown
                      components={{
                        pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
                        table: ({ children }) => (
                          <CopyableBlock text={extractText(children)}>
                            <table className="text-xs w-full border-collapse">{children}</table>
                          </CopyableBlock>
                        ),
                        th: ({ children }) => (
                          <th className="bg-muted px-2 py-1.5 border border-foreground/15 text-left">{children}</th>
                        ),
                        td: ({ children }) => (
                          <td className="px-2 py-1.5 border border-foreground/10 align-top">{children}</td>
                        ),
                        a: ({ children, href }) => (
                          <a href={href} target="_blank" rel="noreferrer" className="text-primary underline break-all">{children}</a>
                        ),
                      }}
                    >{m.text}</ReactMarkdown>
                  </div>
                ) : (
                  m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>
                )}
                {m.role === "model" && m.text && !(loading && i === messages.length - 1) && (
                  <MessageActions
                    text={m.text}
                    canRegenerate={i === messages.length - 1}
                    onRegenerate={regenerate}
                  />
                )}
              </div>
            </div>
            </Fragment>
          );})}

          {loading && messages[messages.length - 1]?.role === "model" && !messages[messages.length - 1]?.text && (
            <div className="flex justify-start -mt-2">
              <div className="ml-10 bg-card border-2 border-foreground/10 rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="h-2 w-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="h-2 w-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </main>

      <footer className="sticky bottom-0 border-t-2 border-foreground/15 bg-background/90 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 py-3">
          {pendingImages.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {pendingImages.map((img, idx) => (
                <div key={idx} className="relative">
                  <img src={img.preview} alt="" className="h-16 w-16 object-cover rounded-lg border-2 border-foreground/15" />
                  <button
                    type="button"
                    onClick={() => setPendingImages(p => p.filter((_, i) => i !== idx))}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-md"
                    aria-label="Remover"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-2xl border-2 border-foreground/15 bg-background p-2 shadow-md focus-within:border-primary/50 transition-colors">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => onPickFiles(e.target.files)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => fileRef.current?.click()}
              disabled={loading || pendingImages.length >= MAX_IMAGES}
              className="h-10 w-10 rounded-xl shrink-0 text-muted-foreground hover:text-primary"
              aria-label={t("chatBuddy.addImage", "Anexar imagem")}
              title={t("chatBuddy.addImage", "Anexar imagem")}
            >
              <ImagePlus className="h-5 w-5" />
            </Button>
            <Textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKey}
              onPaste={onPaste}
              placeholder={t("chatBuddy.placeholder", "Pergunte qualquer coisa…")}
              className="flex-1 min-h-[44px] max-h-40 resize-none border-0 bg-transparent focus-visible:ring-0 text-sm px-2 py-2"
              rows={1}
            />
            {loading ? (
              <Button onClick={stop} size="icon" variant="outline" className="h-10 w-10 rounded-xl shrink-0" aria-label={t("chatBuddy.stop", "Parar resposta")} title={t("chatBuddy.stop", "Parar resposta")}>
                <Square className="h-3.5 w-3.5 fill-current" />
              </Button>
            ) : (
              <Button onClick={() => send()} disabled={!input.trim() && pendingImages.length === 0} size="icon" className="h-10 w-10 rounded-xl shrink-0" aria-label={t("chatBuddy.send", "Enviar")}>
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-1.5">{t("chatBuddy.disclaimer", "Powered by Gemini · pode cometer erros, verifique informações importantes.")}</p>
        </div>
      </footer>
    </div>
  );
};

export default ChatBuddy;
