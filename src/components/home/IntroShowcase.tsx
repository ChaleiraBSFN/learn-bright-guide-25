import { motion, useReducedMotion } from "framer-motion";
import { Check, PenTool, Presentation } from "lucide-react";
import { useTranslation } from "react-i18next";
import { tx } from "@/i18n/tx";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { speciesById } from "@/lib/buddys";

/**
 * Prévia decorativa nas laterais do topo em telas largas (≥1536 px): uma mini lousa e um
 * mini exercício corrigido mostram o que o estudante recebe. Só ocupa espaço que sobraria vazio.
 */
export function IntroShowcase() {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const buddy = speciesById("brotinho");
  const float = (delay: number) =>
    reduce ? {} : { animate: { y: [0, -8, 0] }, transition: { duration: 7, delay, repeat: Infinity, ease: "easeInOut" as const } };

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0 hidden 2xl:block">
      {/* Mini lousa */}
      <motion.div
        className="absolute left-0 top-24 w-[clamp(220px,15vw,290px)]"
        initial={{ opacity: 0, x: -16, rotate: -4 }}
        animate={{ opacity: 1, x: 0, rotate: -4 }}
        transition={{ duration: 0.6, delay: 0.6, ease: "easeOut" }}
      >
        <motion.div {...float(0)} className="liquid-glass-soft rounded-3xl p-3 text-left opacity-90">
          <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold text-primary">
            <Presentation className="h-3.5 w-3.5" /> {tx("Explicação na lousa")}
          </p>
          <div className="rounded-2xl bg-[hsl(158_28%_15%)] p-3 font-medium text-[hsl(60_30%_92%)] shadow-inner ring-1 ring-white/5">
            <p className="text-sm font-bold">🌱 {t("home.chip1", "Fotossíntese")}</p>
            <p className="mt-2 text-[12px] leading-relaxed tracking-tight opacity-90">6CO₂ + 6H₂O<br />→ C₆H₁₂O₆ + 6O₂</p>
            <div className="mt-2.5 flex items-center gap-2 text-[11px] opacity-75">
              <span>☀️</span>
              <span className="h-px flex-1 border-t border-dashed border-current" />
              <span>🌿</span>
              <span className="h-px flex-1 border-t border-dashed border-current" />
              <span>O₂</span>
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* Mini exercício corrigido */}
      <motion.div
        className="absolute right-0 top-[250px] w-[clamp(220px,15vw,290px)]"
        initial={{ opacity: 0, x: 16, rotate: 3 }}
        animate={{ opacity: 1, x: 0, rotate: 3 }}
        transition={{ duration: 0.6, delay: 0.75, ease: "easeOut" }}
      >
        <motion.div {...float(1.4)} className="liquid-glass-soft relative rounded-3xl p-3 text-left opacity-90">
          <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold text-secondary">
            <PenTool className="h-3.5 w-3.5" /> {tx("Exercícios com correção")}
          </p>
          <p className="px-1 text-[13px] font-semibold leading-snug text-foreground">{tx("Qual gás as plantas liberam na fotossíntese?")}</p>
          <div className="mt-2 space-y-1.5 text-[12px]">
            <div className="rounded-xl bg-foreground/5 px-2.5 py-1.5 text-muted-foreground">A) CO₂</div>
            <div className="flex items-center justify-between rounded-xl bg-emerald-500/15 px-2.5 py-1.5 font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
              B) O₂ <Check className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 px-1 text-[11px] font-bold">
            <span className="text-emerald-400">{tx("Correto!")}</span>
            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-amber-400">+15 XP</span>
          </div>
          {buddy && (
            <div className="absolute -bottom-5 -right-4">
              <BuddyArt species={buddy} stage="filhote" size={52} />
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
