import { trackMission } from "@/lib/missions";
import { lazy, memo, Suspense, useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { DEFAULT_SITE_SETTINGS } from "@/lib/siteSettings";
import { ArrowLeft, Send, Sparkles, Plus, ImagePlus, X, Copy, Check, Square, RefreshCw, Lightbulb, CalendarDays, Code2, PenLine } from "lucide-react";
import { PageHero } from "@/components/ui-lb/PageHero";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SEO } from "@/components/SEO";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import learnBuddyLogo from "@/assets/learn-buddy-logo.png";
import { tx } from "@/i18n/tx";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileTopBar } from "@/components/mobile/MobileTopBar";
import { MobileDrawer, fetchHistoryContent, type RecentEntry } from "@/components/mobile/MobileDrawer";
import { useAiProfile } from "@/hooks/useStudyProfile";
import { StudyProfileChip } from "@/components/profile/StudyProfileChip";
import { GradeWelcomeDialog } from "@/components/profile/GradeWelcomeDialog";

const FloatingActions = lazy(() => import("@/components/FloatingActions").then((m) => ({ default: m.FloatingActions })));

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
        aria-label={tx("Copiar")}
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
        aria-label={tx("Copiar")}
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
      <button type="button" onClick={copy} className={btn} aria-label={tx("Copiar resposta")}>
        {copied ? <Check className="h-3.5 w-3.5 text-secondary" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copiado" : "Copiar"}
      </button>
      {canRegenerate && (
        <button type="button" onClick={onRegenerate} className={btn} aria-label={tx("Gerar outra resposta")}>
          <RefreshCw className="h-3.5 w-3.5" /> {tx("Outra resposta")}
        </button>
      )}
    </div>
  );
};

const ChatBubble = memo(function ChatBubble({ m, isLast, streaming, onRegenerate }: { m: ChatMessage; isLast: boolean; streaming: boolean; onRegenerate: () => void }) {
  if (m.role === "model" && !m.text && (!m.images || m.images.length === 0)) return null;
  const isUser = m.role === "user";
  return (
    <div className={`flex gap-2 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && <img src={learnBuddyLogo} alt="" className="mt-0.5 hidden h-8 w-8 shrink-0 self-start rounded-xl md:block" />}
      {/* No celular a resposta ocupa a largura toda, sem balão; no PC continua o cartão. */}
      <div className={`min-w-0 overflow-hidden text-sm leading-relaxed ${isUser
        ? "max-w-[88%] rounded-3xl rounded-br-lg bg-muted px-4 py-2.5 text-foreground sm:max-w-[80%] md:bg-gradient-to-br md:from-primary md:to-secondary/90 md:text-primary-foreground md:shadow-[0_10px_24px_-14px_hsl(var(--primary))]"
        : "max-w-full px-0.5 py-1 md:max-w-[80%] md:rounded-3xl md:rounded-bl-lg md:bg-card md:px-4 md:py-3 md:ring-1 md:ring-foreground/10"}`}>
        {m.images && m.images.length > 0 && (
          <div className={`flex flex-wrap gap-1.5 ${m.text ? "mb-2" : ""}`}>
            {m.images.map((img, idx) => (
              <img key={idx} src={img.preview} alt="" className="max-h-48 rounded-xl object-cover" />
            ))}
          </div>
        )}
        {!isUser ? (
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
        {!isUser && m.text && !streaming && (
          <MessageActions text={m.text} canRegenerate={isLast} onRegenerate={onRegenerate} />
        )}
      </div>
    </div>
  );
}, (a, b) => a.m === b.m && a.isLast === b.isLast && a.streaming === b.streaming);

const ChatBuddy = () => {
  const { settings: site } = useSiteSettings();
  const { t, i18n } = useTranslation();
  const aiProfile = useAiProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const initial = (location.state as any) || null;
  // Pergunta vinda do campo da página inicial (celular): começa uma conversa nova e envia sozinha.
  const autoSendRef = useRef<string | null>(initial?.autoSend && typeof initial?.draft === "string" ? initial.draft : null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (autoSendRef.current) return [];
    if (initial?.messages) return initial.messages as ChatMessage[];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  });
  const [historyId, setHistoryId] = useState<string | null>(() => {
    if (autoSendRef.current) return null;
    if (initial?.historyId) return initial.historyId as string;
    try { return localStorage.getItem(HISTORY_ID_KEY); } catch { return null; }
  });
  const [input, setInput] = useState(() => typeof initial?.draft === "string" && !autoSendRef.current ? initial.draft : "");
  const isMobile = useIsMobile();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingImages, setPendingImages] = useState<ChatImage[]>([]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  /** Só rola sozinho se o aluno estiver perto do fim (não atrapalha quem subiu para reler). */
  const stickRef = useRef(true);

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
    // No celular cabe bem mais texto: até 40% da altura da tela.
    const cap = window.innerWidth < 768 ? Math.max(160, Math.round(window.innerHeight * 0.4)) : 160;
    el.style.height = `${Math.min(el.scrollHeight, cap)}px`;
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
    trackMission("chat");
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
  useEffect(() => {
    const draft = autoSendRef.current;
    if (!draft) return;
    autoSendRef.current = null;
    try { localStorage.removeItem(HISTORY_ID_KEY); } catch {}
    send(draft);
  }, []);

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
        body: JSON.stringify({ messages: recent, idioma: i18n.language, perfil: aiProfile() }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({}));
        if (err.error === "chat_disabled") throw new Error(tx("O Chat Buddy está desligado no momento. Tente de novo mais tarde."));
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

  const openRecent = async (entry: RecentEntry) => {
    if (entry.type !== "chat") {
      navigate("/", { state: { openEntry: entry } });
      return;
    }
    const full = await fetchHistoryContent(entry.id);
    const restored = (full?.content?.messages as ChatMessage[] | undefined) ?? [];
    abortRef.current?.abort();
    setMessages(restored);
    setHistoryId(entry.id);
    try { localStorage.setItem(HISTORY_ID_KEY, entry.id); } catch {}
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const regenRef = useRef(regenerate);
  regenRef.current = regenerate;
  const chatTitle = site.chat.title.trim() && site.chat.title !== DEFAULT_SITE_SETTINGS.chat.title ? site.chat.title : t("chatBuddy.title", "Chat Buddy");
  const chatSubtitle = site.chat.subtitle.trim() && site.chat.subtitle !== DEFAULT_SITE_SETTINGS.chat.subtitle ? site.chat.subtitle : t("chatBuddy.subtitle", "Seu tutor IA — pergunte qualquer coisa ✨");
  const suggestions = site.chat.suggestions.length ? site.chat.suggestions.slice(0, 6) : [
    t("chatBuddy.s1", "Me explique fotossíntese de forma simples"),
    t("chatBuddy.s2", "Crie um plano de estudo de 7 dias para matemática"),
    t("chatBuddy.s3", "Escreva uma função em Python para ordenar lista"),
    t("chatBuddy.s4", "Me dê 3 exercícios sobre equação do 2º grau"),
  ];
  const SUG_TINTS = ["217 91% 60%", "174 72% 45%", "262 83% 64%", "38 92% 55%", "330 80% 60%", "199 89% 52%"];
  const SUG_ICONS = [Lightbulb, CalendarDays, Code2, PenLine, Sparkles, ImagePlus];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SEO title={tx("Chat Buddy — Learn Buddy")} description="Converse com o Learn Buddy: tutor IA para exercícios, código, estudos e dúvidas." path="/chat-buddy" />

      <MobileTopBar
        title={chatTitle}
        subtitle={loading ? t("chatBuddy.typing", "Digitando…") : undefined}
        onMenu={() => setDrawerOpen(true)}
        onNew={clearChat}
        newLabel={t("chatBuddy.new", "Nova conversa")}
        extra={<StudyProfileChip />}
      />
      {isMobile && (
        <>
          <MobileDrawer
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            onNewStudy={() => navigate("/")}
            onMode={(mode) => navigate("/", { state: { mobileMode: mode } })}
            onPanel={(panel) => navigate("/", { state: { mobilePanel: panel } })}
            onOpenEntry={(entry) => void openRecent(entry)}
          />
          {/* Diálogos de trilha, ranking, loja e salas que a gaveta abre */}
          <Suspense fallback={null}><FloatingActions mobileDock={false} /></Suspense>
        </>
      )}

      <header className="sticky top-0 z-30 hidden border-b border-foreground/10 bg-background/95 md:block">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-3 py-2.5 sm:px-4">
          <Button variant="ghost" size="icon" className="rounded-full" onClick={() => navigate("/")} aria-label={tx("Voltar")}><ArrowLeft className="h-5 w-5" /></Button>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="relative">
              <img src={learnBuddyLogo} alt="Learn Buddy" className="h-9 w-9 rounded-2xl ring-2 ring-primary/30" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-background" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold leading-tight sm:text-lg">{chatTitle}</h1>
              <p className="truncate text-[11px] leading-tight text-muted-foreground">{loading ? t("chatBuddy.typing", "Digitando…") : chatSubtitle}</p>
            </div>
          </div>
          <StudyProfileChip />
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearChat} className="gap-1.5 rounded-full text-muted-foreground hover:text-foreground">
              <Plus className="h-4 w-4" /> <span className="hidden sm:inline">{t("chatBuddy.new", "Nova conversa")}</span>
            </Button>
          )}
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-3xl space-y-5 px-3 py-5 sm:px-4 sm:py-8">
          {messages.length === 0 && (
            <div className="space-y-8 py-6 sm:py-12">
              <div className="flex flex-col items-center gap-3 pt-[12vh] text-center md:hidden">
                <img src={learnBuddyLogo} alt="" className="h-14 w-14 rounded-2xl" />
                <h2 className="text-balance font-display text-[26px] font-semibold leading-tight">{t("chatBuddy.heroTitle1", "Pergunte")} {t("chatBuddy.heroTitle2", "qualquer coisa.")}</h2>
              </div>
              <div className="hidden md:block">
              <PageHero
                align="center"
                badge="Chat Buddy"
                icon={Sparkles}
                title={t("chatBuddy.heroTitle1", "Pergunte")}
                highlight={t("chatBuddy.heroTitle2", "qualquer coisa.")}
                subtitle={t("chatBuddy.heroDesc", "Pergunte sobre matérias, peça exercícios, ajuda com código, roteiros de estudo, ou envie uma foto de um exercício.")}
              />
              </div>
              {/* Mensagem de boas-vindas definida no painel admin (Chat Buddy). */}
              {site.chat.welcome.trim() && (
                <p className="liquid-glass mx-auto max-w-xl rounded-2xl px-4 py-3 text-center text-sm leading-relaxed" data-testid="chat-welcome">
                  {tx(site.chat.welcome.trim())}
                </p>
              )}
              <div className="flex flex-col gap-2 md:hidden">
                {suggestions.map((s, i) => (
                  <button key={i} type="button" onClick={() => send(s)}
                    className="rounded-2xl bg-muted/60 px-4 py-3 text-left text-[15px] leading-snug text-foreground/90 transition-colors active:bg-muted">
                    {s}
                  </button>
                ))}
              </div>
              <div className="hidden gap-2.5 sm:grid-cols-2 md:grid">
                {suggestions.map((s, i) => {
                  const Icon = SUG_ICONS[i % SUG_ICONS.length];
                  return (
                    <button key={i} type="button" onClick={() => send(s)}
                      className="tint-card flex items-center gap-3 p-3.5 text-left transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
                      style={{ "--tint": SUG_TINTS[i % SUG_TINTS.length] } as CSSProperties}>
                      <span className="tint-icon h-10 w-10 rounded-xl"><Icon className="h-5 w-5" /></span>
                      <span className="text-sm font-medium leading-snug">{s}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <ChatBubble
              key={i}
              m={m}
              isLast={i === messages.length - 1}
              streaming={loading && i === messages.length - 1}
              onRegenerate={() => regenRef.current()}
            />
          ))}

          {loading && messages[messages.length - 1]?.role === "model" && !messages[messages.length - 1]?.text && (
            <div className="flex items-center gap-2">
              <img src={learnBuddyLogo} alt="" className="h-8 w-8 rounded-xl" />
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-card px-4 py-3 ring-1 ring-foreground/10">
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary/70" style={{ animationDelay: "0ms" }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-secondary/70" style={{ animationDelay: "150ms" }} />
                <span className="h-2 w-2 animate-bounce rounded-full bg-buddy/70" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </main>

      <footer className="sticky bottom-0 bg-gradient-to-t from-background via-background to-background/0 pt-4">
        <div className="mx-auto max-w-3xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-4 md:py-3">
          {pendingImages.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {pendingImages.map((img, idx) => (
                <div key={idx} className="relative">
                  <img src={img.preview} alt="" className="h-16 w-16 object-cover rounded-lg border-2 border-foreground/15" />
                  <button
                    type="button"
                    onClick={() => setPendingImages(p => p.filter((_, i) => i !== idx))}
                    className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-md"
                    aria-label={tx("Remover")}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="chat-composer flex items-end gap-2 rounded-3xl p-2 transition-shadow">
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
              className="flex-1 min-h-[64px] max-h-[40dvh] resize-none border-0 bg-transparent focus-visible:ring-0 text-base px-2 py-2 md:min-h-[44px] md:max-h-40 md:text-sm"
              rows={1}
            />
            {loading ? (
              <Button onClick={stop} size="icon" variant="outline" className="h-10 w-10 rounded-xl shrink-0" aria-label={t("chatBuddy.stop", "Parar resposta")} title={t("chatBuddy.stop", "Parar resposta")}>
                <Square className="h-3.5 w-3.5 fill-current" />
              </Button>
            ) : (
              <Button onClick={() => send()} disabled={!input.trim() && pendingImages.length === 0} size="icon" className="h-10 w-10 shrink-0 rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg disabled:opacity-40" aria-label={t("chatBuddy.send", "Enviar")}>
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-1.5">{t("chatBuddy.disclaimer", "Powered by Gemini · pode cometer erros, verifique informações importantes.")}</p>
        </div>
      </footer>
      {/* Quem entra direto pelo chat também responde o ano escolar */}
      <GradeWelcomeDialog />
    </div>
  );
};

export default ChatBuddy;