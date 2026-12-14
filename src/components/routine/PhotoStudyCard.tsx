import { useRef, useState } from "react";
import { Camera, Loader2, RefreshCw, Repeat, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useFeature } from "@/hooks/useFeature";
import { tx } from "@/i18n/tx";
import { analyzePhoto } from "@/lib/studySessionApi";
import { fitImageSize, type PhotoAnalysis, type PhotoMode } from "@/lib/photoStudy";

const MAX_SIDE = 1600; // px no lado maior: lê bem o texto e mantém a foto leve
const MAX_FILE = 15 * 1024 * 1024;

/** Reduz a foto no próprio aparelho antes de enviar (JPEG), para subir rápido mesmo no 4G. */
async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("bad image"));
      el.src = url;
    });
    const { w, h } = fitImageSize(img.naturalWidth, img.naturalHeight, MAX_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff"; // PNG transparente vira fundo branco
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface Props {
  level: string;
  language: string;
  onStart: (analysis: PhotoAnalysis, mode: PhotoMode) => void;
}

function PhotoStudyCardContent({ level, language, onStart }: Props) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PhotoAnalysis | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = () => inputRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite escolher a mesma foto de novo
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: tx("Formato inválido"), description: tx("Por favor, selecione uma imagem válida (JPG, PNG)."), variant: "destructive" });
      return;
    }
    if (file.size > MAX_FILE) {
      toast({ title: tx("Arquivo muito grande"), description: tx("Escolha uma foto de até 15 MB."), variant: "destructive" });
      return;
    }
    setBusy(true);
    setAnalysis(null);
    try {
      const small = await shrinkPhoto(file);
      setPreview(small);
      setAnalysis(await analyzePhoto(small, level, language));
    } catch (err) {
      const msg = err instanceof Error && err.message !== "bad image" && err.message !== "no canvas"
        ? err.message
        : tx("Não consegui abrir esta foto. Tente outra.");
      toast({ title: tx("Não consegui ler a foto"), description: tx(msg), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const count = analysis?.perguntas.length ?? 0;

  return (
    <div className="liquid-glass space-y-4 p-6 sm:p-8" data-testid="photo-study-card">
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <div className="flex items-start gap-3">
        <Camera className="mt-1 h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold sm:text-xl">{tx("Estudar por foto")}</h3>
          <p className="text-sm text-muted-foreground">
            {tx("Mande a foto de uma lista, prova, livro ou caderno. O Buddy lê as perguntas e monta a sessão.")}
          </p>
        </div>
      </div>

      {!analysis && (
        <Button onClick={pick} disabled={busy} variant="outline" className="gap-2 rounded-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {busy ? tx("Lendo a foto…") : tx("Enviar foto")}
        </Button>
      )}

      {analysis && (
        <div className="space-y-3">
          <div className="flex gap-3">
            {preview && <img src={preview} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0 space-y-1 text-sm">
              <p className="font-semibold text-foreground">{analysis.tema}{analysis.materia ? ` · ${analysis.materia}` : ""}</p>
              {analysis.descricao && <p className="text-muted-foreground">{analysis.descricao}</p>}
              <p className="text-muted-foreground">
                {count > 0
                  ? tx("{n} pergunta(s) encontrada(s)").replace("{n}", String(count))
                  : tx("Não achei perguntas na foto, mas dá para treinar o tema.")}
              </p>
            </div>
          </div>

          {count > 0 && (
            <ol className="max-h-40 list-decimal space-y-1 overflow-y-auto rounded-xl bg-muted/40 py-2 pl-8 pr-3 text-sm">
              {analysis.perguntas.map((p, i) => <li key={i} className="line-clamp-2">{p.enunciado}</li>)}
            </ol>
          )}

          <div className="flex flex-wrap gap-2">
            {count > 0 && (
              <Button onClick={() => onStart(analysis, "replicar")} variant="hero" className="gap-2 rounded-full">
                <Repeat className="h-4 w-4" /> {tx("Responder estas perguntas")}
              </Button>
            )}
            <Button onClick={() => onStart(analysis, "novas")} variant={count > 0 ? "outline" : "hero"} className="gap-2 rounded-full">
              <Sparkles className="h-4 w-4" /> {tx("Gerar exercícios novos")}
            </Button>
            <Button onClick={pick} disabled={busy} variant="ghost" className="gap-2 rounded-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} {tx("Outra foto")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PhotoStudyCard(props: Props) {
  return useFeature("imageOcr").on ? <PhotoStudyCardContent {...props} /> : null;
}
