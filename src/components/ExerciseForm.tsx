import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GraduationCap, Dumbbell, Hash, Zap } from "lucide-react";
import { ExerciseFormData } from "@/types/exercises";
import { ImageUpload } from "./ImageUpload";
import { tx } from "@/i18n/tx";
import { currentStudyProfile } from "@/hooks/useStudyProfile";
import { levelForGrade } from "@/lib/studyProfile";

interface ExerciseFormProps {
  onSubmit: (data: ExerciseFormData) => void;
  isLoading: boolean;
  presetTema?: string;
}

export function ExerciseForm({ onSubmit, isLoading, presetTema }: ExerciseFormProps) {
  const [tema, setTema] = useState(presetTema ?? "");
  // Começa no nível do ano escolar do aluno (dá para trocar).
  const [nivel, setNivel] = useState(() => levelForGrade(currentStudyProfile().grade));
  const [quantidade, setQuantidade] = useState("5");
  const [dificuldade, setDificuldade] = useState("variado");
  const [imagemBase64, setImagemBase64] = useState<string | undefined>();
  const { t } = useTranslation();

  const niveis = [
    { value: "fundamental1", label: t('form.levelFundamental1') },
    { value: "fundamental2", label: t('form.levelFundamental2') },
    { value: "medio", label: t('form.levelMedio') },
    { value: "superior", label: t('form.levelSuperior') },
  ];

  const dificuldades = [
    { value: "variado", label: t('exercises.difficultyMixed') },
    { value: "basico", label: t('exercises.difficultyBasic') },
    { value: "intermediario", label: t('exercises.difficultyIntermediate') },
    { value: "avancado", label: t('exercises.difficultyAdvanced') },
  ];

  const hasImage = !!imagemBase64;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasImage && (!tema || !nivel)) return;
    onSubmit({
      tema: tema || (hasImage ? "Análise da imagem enviada" : ""),
      nivel: nivel || (hasImage ? "auto" : ""),
      quantidade: parseInt(quantidade),
      dificuldade,
      imagemBase64,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="exercise-tema" className="flex items-center gap-2 text-base font-medium">
          <Dumbbell className="h-4 w-4 text-primary" />
          {t('exercises.topic')} {hasImage && <span className="text-xs text-muted-foreground font-normal">{tx("(opcional)")}</span>}
        </Label>
        <Input
          id="exercise-tema"
          placeholder={hasImage ? "Opcional — a IA vai resolver os exercícios da imagem" : t('exercises.topicPlaceholder')}
          value={tema}
          onChange={(e) => setTema(e.target.value)}
          required={!hasImage}
          className="bg-card/60 rounded-full h-12 px-5 backdrop-blur-xl"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="exercise-nivel" className="flex items-center gap-2 text-base font-medium">
            <GraduationCap className="h-4 w-4 text-secondary" />
            {t('form.level')} {hasImage && <span className="text-xs text-muted-foreground font-normal">{tx("(opcional)")}</span>}
          </Label>
          <Select value={nivel} onValueChange={setNivel} required={!hasImage}>
            <SelectTrigger id="exercise-nivel" className="bg-card/60 h-12 rounded-full px-5 backdrop-blur-xl">
              <SelectValue placeholder={hasImage ? "Opcional" : t('form.selectLevel')} />
            </SelectTrigger>
            <SelectContent className="bg-popover z-50">
              {niveis.map((n) => (
                <SelectItem key={n.value} value={n.value}>{n.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="exercise-qtd" className="flex items-center gap-2 text-base font-medium">
            <Hash className="h-4 w-4 text-accent" />
            {t('exercises.quantity')}
          </Label>
          <Input
            id="exercise-qtd"
            type="number"
            min="1"
            max="20"
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            required
            className="bg-card/60 h-12 rounded-full px-5 backdrop-blur-xl"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="exercise-diff" className="flex items-center gap-2 text-base font-medium">
            <Zap className="h-4 w-4 text-destructive" />
            {t('exercises.difficulty')}
          </Label>
          <Select value={dificuldade} onValueChange={setDificuldade}>
            <SelectTrigger id="exercise-diff" className="bg-card/60 h-12 rounded-full px-5 backdrop-blur-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover z-50">
              {dificuldades.map((d) => (
                <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {hasImage && (
        <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-3 text-xs text-foreground">
          {tx("✨ Imagem detectada — a IA vai")} <strong>{tx("resolver os exercícios da imagem")}</strong> {tx("com respostas, passo a passo, cálculos e explicações completas.")}
        </div>
      )}

      <ImageUpload onImageChange={setImagemBase64} disabled={isLoading} />

      <Button
        type="submit"
        variant="hero"
        size="xl"
        className="w-full rounded-full"
        disabled={isLoading || (!hasImage && (!tema || !nivel))}
      >
        {isLoading ? (
          <>
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
            {t('exercises.generating')}
          </>
        ) : (
          <>
            <Dumbbell className="h-5 w-5" />
            {t('exercises.generate')}
          </>
        )}
      </Button>
    </form>
  );
}
