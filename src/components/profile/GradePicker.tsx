import { tx } from "@/i18n/tx";
import { cn } from "@/lib/utils";
import { GRADE_GROUPS, type GradeId } from "@/lib/studyProfile";

/** Escolha do ano escolar ou modalidade, em grupos. */
export function GradePicker({ value, onChange }: { value: GradeId | null; onChange: (g: GradeId) => void }) {
  return (
    <div className="space-y-4">
      {GRADE_GROUPS.map((group) => (
        <fieldset key={group.title} className="space-y-2">
          <legend className="text-sm font-semibold text-muted-foreground">{tx(group.title)}</legend>
          <div className="flex flex-wrap gap-2">
            {group.grades.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={value === g.id}
                onClick={() => onChange(g.id)}
                className={cn(
                  "min-h-11 rounded-full border-2 px-4 text-sm font-semibold transition-colors",
                  value === g.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary/50",
                )}
              >
                {tx(g.label)}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
