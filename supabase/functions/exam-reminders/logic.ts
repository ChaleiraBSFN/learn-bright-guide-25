// Regras dos lembretes de prova. Sem dependências: roda no Deno e no `node --test`.
// Os dias precisam ser os mesmos de src/lib/examCalendar.ts (o teste compara os dois).

export interface ReminderExam {
  id: string;
  subject: string;
  topics: string;
  exam_date: string;
  lead_days: number;
  done_days: string[];
  created_at: string;
}

export interface LocalClock { day: string; hour: number; weekday: boolean }

export function localClock(now: Date, timeZone: string): LocalClock {
  let fmt: Intl.DateTimeFormat;
  const options = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" } as const;
  try { fmt = new Intl.DateTimeFormat("en-US", { ...options, timeZone }); }
  catch { fmt = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "America/Sao_Paulo" }); }
  const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: !["Sat", "Sun"].includes(p.weekday) };
}

/** Na hora escolhida e nas duas seguintes (caso uma rodada falhe); o registro do dia evita aviso repetido. */
export const shouldSendNow = (clock: LocalClock, hour: number) => clock.weekday && clock.hour >= hour && clock.hour < hour + 3;

const utc = (day: string) => new Date(`${day}T12:00:00Z`);
const daysBetween = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000);

/** Dias de semana de `day` (inclusive) até a véspera da prova. */
function weekdaysLeft(day: string, examDate: string): number {
  let n = 0;
  for (let i = 0, total = daysBetween(day, examDate); i < total; i++) {
    const w = new Date(utc(day).getTime() + i * 86_400_000).getUTCDay();
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

export function dueExams(exams: ReminderExam[], day: string): ReminderExam[] {
  const w = utc(day).getUTCDay();
  if (w === 0 || w === 6) return [];
  return exams
    .filter((e) => e.exam_date > day && !e.done_days.includes(day) && weekdaysLeft(day, e.exam_date) <= e.lead_days)
    .sort((a, b) => a.exam_date.localeCompare(b.exam_date));
}

interface Texts { tomorrow: string; days: string; learn: string; practice: string; review: string; more: string; testTitle: string; testBody: string }
const TEXTS: Record<string, Texts> = {
  pt: { tomorrow: "{s} é amanhã", days: "{s}: faltam {n} dias", learn: "Hoje: aprenda {t}.", practice: "Hoje: treine com exercícios sobre {t}.", review: "Hoje: faça a revisão final de {t}.", more: "+{n} no calendário.", testTitle: "Lembretes ligados", testBody: "É assim que a Learn Buddy vai avisar antes das suas provas." },
  en: { tomorrow: "{s} is tomorrow", days: "{s}: {n} days left", learn: "Today: learn {t}.", practice: "Today: practice exercises on {t}.", review: "Today: do your final review of {t}.", more: "+{n} on your calendar.", testTitle: "Reminders are on", testBody: "This is how Learn Buddy will remind you before your exams." },
  es: { tomorrow: "{s} es mañana", days: "{s}: faltan {n} días", learn: "Hoy: aprende {t}.", practice: "Hoy: practica con ejercicios de {t}.", review: "Hoy: haz el repaso final de {t}.", more: "+{n} en el calendario.", testTitle: "Recordatorios activados", testBody: "Así te avisará Learn Buddy antes de tus exámenes." },
  fr: { tomorrow: "{s}, c'est demain", days: "{s} : plus que {n} jours", learn: "Aujourd'hui : apprends {t}.", practice: "Aujourd'hui : entraîne-toi sur {t}.", review: "Aujourd'hui : fais la révision finale de {t}.", more: "+{n} dans le calendrier.", testTitle: "Rappels activés", testBody: "Voici comment Learn Buddy te préviendra avant tes contrôles." },
  de: { tomorrow: "{s} ist morgen", days: "{s}: noch {n} Tage", learn: "Heute: Lerne {t}.", practice: "Heute: Übe Aufgaben zu {t}.", review: "Heute: Wiederhole {t} ein letztes Mal.", more: "+{n} im Kalender.", testTitle: "Erinnerungen sind an", testBody: "So erinnert dich Learn Buddy vor deinen Prüfungen." },
  it: { tomorrow: "{s} è domani", days: "{s}: mancano {n} giorni", learn: "Oggi: impara {t}.", practice: "Oggi: allenati con esercizi su {t}.", review: "Oggi: fai il ripasso finale di {t}.", more: "+{n} nel calendario.", testTitle: "Promemoria attivi", testBody: "Così Learn Buddy ti avviserà prima delle verifiche." },
  ja: { tomorrow: "{s}は明日です", days: "{s}まであと{n}日", learn: "今日は{t}を学びましょう。", practice: "今日は{t}の問題を練習しましょう。", review: "今日は{t}の最終復習をしましょう。", more: "カレンダーに他{n}件。", testTitle: "リマインダーがオンです", testBody: "テストの前にLearn Buddyがこのようにお知らせします。" },
  ru: { tomorrow: "{s} уже завтра", days: "{s}: осталось дней: {n}", learn: "Сегодня: изучи тему «{t}».", practice: "Сегодня: реши задания по теме «{t}».", review: "Сегодня: повтори тему «{t}» в последний раз.", more: "Ещё в календаре: {n}.", testTitle: "Напоминания включены", testBody: "Так Learn Buddy будет напоминать о контрольных." },
  zh: { tomorrow: "{s}就在明天", days: "{s}：还有{n}天", learn: "今天：学习{t}。", practice: "今天：练习{t}的题目。", review: "今天：最后复习一遍{t}。", more: "日历中还有{n}项。", testTitle: "提醒已开启", testBody: "Learn Buddy 会这样在考试前提醒你。" },
};
const textsFor = (lang: string) => TEXTS[lang.slice(0, 2).toLowerCase()] ?? TEXTS.pt;

export const testMessage = (lang: string) => { const t = textsFor(lang); return { title: t.testTitle, body: t.testBody }; };

/** Um aviso por dia: fala da prova mais próxima e só conta as outras. */
export function reminderMessage(due: ReminderExam[], day: string, lang: string): { title: string; body: string } {
  const t = textsFor(lang);
  const [exam] = [...due].sort((a, b) => a.exam_date.localeCompare(b.exam_date));
  const days = daysBetween(day, exam.exam_date);
  const left = weekdaysLeft(day, exam.exam_date);
  const step = left <= 1 ? t.review : left >= exam.lead_days ? t.learn : t.practice;
  const topic = (exam.topics.trim() || exam.subject).slice(0, 90);
  // Função no replace: um "$&" digitado pelo aluno não pode virar código de substituição.
  const title = (days === 1 ? t.tomorrow : t.days).replace("{s}", () => exam.subject).replace("{n}", String(days));
  const body = step.replace("{t}", () => topic) + (due.length > 1 ? ` ${t.more.replace("{n}", String(due.length - 1))}` : "");
  return { title, body };
}
