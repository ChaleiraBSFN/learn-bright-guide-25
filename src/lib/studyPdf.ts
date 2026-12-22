import { sanitizeCalc } from "@/lib/boardLesson";
import type { StudyContent } from "@/types/study";

/**
 * Gera um PDF de verdade (arquivo baixado) do material de estudo, sem bibliotecas:
 * fundo claro, seções coloridas, quadro, passo a passo, mapa mental, erros comuns,
 * exercícios com gabarito no fim e número de página.
 * Usa as fontes padrão do PDF (Helvetica, alfabeto latino). Para idiomas com outro alfabeto,
 * `canBuildStudyPdf` devolve false e o app usa a impressão do navegador.
 */

// ---------- Texto ----------
const WIN: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85, "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a, "‹": 0x8b, "Œ": 0x8c, "Ž": 0x8e,
  "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b, "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f,
};
const SUB = "₀₁₂₃₄₅₆₇₈₉", SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const REPL: Array<[RegExp, string]> = [
  [/→|⟶|⇒/g, "->"], [/←|⟵|⇐/g, "<-"], [/↔|⇌|⇄/g, "<->"], [/≥/g, ">="], [/≤/g, "<="], [/≠/g, "!="], [/≈/g, "~"], [/√/g, "raiz de "],
  [/π/g, "pi"], [/Δ/g, "Delta "], [/α/g, "alfa"], [/β/g, "beta"], [/γ/g, "gama"], [/λ/g, "lambda"], [/μ/g, "µ"], [/θ/g, "theta"], [/Ω/g, "Ohm"], [/∞/g, "infinito"],
  [/⁺/g, "+"], [/⁻/g, "-"], [/₊/g, "+"], [/₋/g, "-"], [/·/g, "·"], [/✓|✔/g, "OK"], [/✗|✘|❌/g, "X"],
];

export function cleanPdfText(s: unknown): string {
  let t = String(s ?? "");
  t = t.replace(/\*\*|__|`|^#+\s*/gm, "").replace(/\$+/g, "").replace(/\\[()[\]]/g, "");
  for (const [re, to] of REPL) t = t.replace(re, to);
  t = t.replace(/[₀-₉]/g, (c) => String(SUB.indexOf(c))).replace(/[⁰⁴-⁹]/g, (c) => String(SUP.indexOf(c)));
  // emojis e símbolos fora do alfabeto latino somem
  t = t.replace(/\p{Extended_Pictographic}/gu, "").replace(/️|‍/g, "");
  t = t.replace(/[\t\r]+/g, " ").replace(/ {2,}/g, " ");
  return t.trim();
}

const encodable = (c: string) => c.charCodeAt(0) < 256 || WIN[c] !== undefined;

/** false quando o texto é de outro alfabeto (russo, japonês, chinês...). */
export function canBuildStudyPdf(content: StudyContent): boolean {
  const sample = cleanPdfText(JSON.stringify(content)).replace(/[\s\d\p{P}]/gu, "");
  if (!sample.length) return true;
  let bad = 0;
  for (const c of sample) if (!encodable(c)) bad++;
  return bad / sample.length < 0.02;
}

const toWin = (s: string) => {
  let out = "";
  for (const c of s) {
    const code = c.charCodeAt(0);
    const b = code < 256 ? code : WIN[c];
    if (b === undefined) continue;
    out += b === 0x28 || b === 0x29 || b === 0x5c ? "\\" + String.fromCharCode(b) : String.fromCharCode(b);
  }
  return out;
};

// Larguras Helvetica (1/1000 em) para ASCII; acentuadas usam a letra base.
const W_REG = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ").map(Number);
const W_BOLD = "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584".split(" ").map(Number);
function charW(c: string, bold: boolean) {
  const tbl = bold ? W_BOLD : W_REG;
  let code = c.charCodeAt(0);
  if (code < 32 || code > 126) {
    const base = c.normalize("NFD")[0];
    code = base ? base.charCodeAt(0) : 0;
    if (code < 32 || code > 126) return c === "—" ? 1000 : c === "–" ? 556 : c === "•" ? 350 : 556;
  }
  return tbl[code - 32];
}
const textW = (s: string, size: number, bold = false) => { let w = 0; for (const c of s) w += charW(c, bold); return (w * size) / 1000; };

function wrap(text: string, size: number, maxW: number, bold = false): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(""); continue; }
    let line = "";
    for (const w of words) {
      const tryLine = line ? `${line} ${w}` : w;
      if (textW(tryLine, size, bold) <= maxW) { line = tryLine; continue; }
      if (line) out.push(line);
      // palavra maior que a linha: quebra no meio
      let rest = w;
      while (textW(rest, size, bold) > maxW) {
        let i = rest.length;
        while (i > 1 && textW(rest.slice(0, i), size, bold) > maxW) i--;
        out.push(rest.slice(0, i));
        rest = rest.slice(i);
      }
      line = rest;
    }
    if (line) out.push(line);
  }
  return out;
}

// ---------- Página ----------
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const n = (v: number) => (Math.round(v * 100) / 100).toString();
const PW = 595.28, PH = 841.89, M = 48, CW = PW - M * 2, TOP = M, BOTTOM = PH - 56;

const C = {
  ink: hex("#1E293B"), muted: hex("#64748B"), line: hex("#E2E8F0"), white: [1, 1, 1] as RGB,
  blue: hex("#3B82F6"), violet: hex("#8B5CF6"), green: hex("#10B981"), amber: hex("#F59E0B"), rose: hex("#F43F5E"), cyan: hex("#06B6D4"),
  board: hex("#1F3B2F"), chalk: hex("#F1F5F0"),
};
const MAP_COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#F43F5E", "#06B6D4", "#84CC16", "#EC4899"].map(hex);
const tint = (c: RGB, k = 0.9): RGB => [c[0] + (1 - c[0]) * k, c[1] + (1 - c[1]) * k, c[2] + (1 - c[2]) * k];

class Doc {
  pages: string[][] = [];
  y = TOP;
  constructor() { this.addPage(); }
  get ops() { return this.pages[this.pages.length - 1]; }
  addPage() { this.pages.push([]); this.y = TOP; }
  ensure(h: number) { if (this.y + h > BOTTOM) this.addPage(); }
  fill(c: RGB) { this.ops.push(`${n(c[0])} ${n(c[1])} ${n(c[2])} rg`); }
  rect(x: number, y: number, w: number, h: number, c: RGB, r = 0) {
    this.fill(c);
    const Y = PH - y - h;
    if (!r) { this.ops.push(`${n(x)} ${n(Y)} ${n(w)} ${n(h)} re f`); return; }
    const k = 0.5523 * r, x2 = x + w, y2 = Y + h;
    this.ops.push([
      `${n(x + r)} ${n(Y)} m`, `${n(x2 - r)} ${n(Y)} l`, `${n(x2 - r + k)} ${n(Y)} ${n(x2)} ${n(Y + r - k)} ${n(x2)} ${n(Y + r)} c`,
      `${n(x2)} ${n(y2 - r)} l`, `${n(x2)} ${n(y2 - r + k)} ${n(x2 - r + k)} ${n(y2)} ${n(x2 - r)} ${n(y2)} c`,
      `${n(x + r)} ${n(y2)} l`, `${n(x + r - k)} ${n(y2)} ${n(x)} ${n(y2 - r + k)} ${n(x)} ${n(y2 - r)} c`,
      `${n(x)} ${n(Y + r)} l`, `${n(x)} ${n(Y + r - k)} ${n(x + r - k)} ${n(Y)} ${n(x + r)} ${n(Y)} c`, "f",
    ].join(" "));
  }
  text(s: string, x: number, y: number, size: number, c: RGB, bold = false) {
    this.fill(c);
    this.ops.push(`BT /${bold ? "F2" : "F1"} ${n(size)} Tf ${n(x)} ${n(PH - y)} Td (${toWin(s)}) Tj ET`);
  }
  /** Parágrafo com quebra de página automática. */
  para(s: string, opts: { size?: number; color?: RGB; bold?: boolean; x?: number; w?: number; lead?: number; gap?: number } = {}) {
    const size = opts.size ?? 10.5, lead = opts.lead ?? size * 1.45, x = opts.x ?? M, w = opts.w ?? CW;
    for (const line of wrap(cleanPdfText(s), size, w, opts.bold)) {
      this.ensure(lead);
      this.text(line, x, this.y + size, size, opts.color ?? C.ink, opts.bold);
      this.y += lead;
    }
    this.y += opts.gap ?? 6;
  }
  /** Caixa colorida com linhas de texto; se não couber, continua na próxima página. */
  box(rows: Array<{ text: string; size?: number; bold?: boolean; color?: RGB; gapAfter?: number }>, bg: RGB, opts: { pad?: number; accent?: RGB; x?: number; w?: number } = {}) {
    const pad = opts.pad ?? 12, x = opts.x ?? M, w = opts.w ?? CW;
    const lines: Array<{ s: string; size: number; bold: boolean; color: RGB; lead: number }> = [];
    for (const r of rows) {
      const size = r.size ?? 10.5;
      for (const s of wrap(cleanPdfText(r.text), size, w - pad * 2 - (opts.accent ? 4 : 0), r.bold)) lines.push({ s, size, bold: !!r.bold, color: r.color ?? C.ink, lead: size * 1.45 });
      if (r.gapAfter && lines.length) lines[lines.length - 1].lead += r.gapAfter;
    }
    const total = lines.reduce((a, l) => a + l.lead, 0) + pad * 2;
    if (this.y + total > BOTTOM && total < BOTTOM - TOP) this.addPage();
    let i = 0;
    while (i < lines.length) {
      const start = this.y;
      let h = pad, j = i;
      while (j < lines.length && start + h + lines[j].lead + pad <= BOTTOM) { h += lines[j].lead; j++; }
      if (j === i) { this.addPage(); continue; }
      h += pad;
      this.rect(x, start, w, h, bg, 10);
      if (opts.accent) this.rect(x, start, 4, h, opts.accent, 2);
      let yy = start + pad;
      for (let k = i; k < j; k++) { const l = lines[k]; this.text(l.s, x + pad + (opts.accent ? 4 : 0), yy + l.size, l.size, l.color, l.bold); yy += l.lead; }
      this.y = start + h + 10;
      i = j;
      if (i < lines.length) this.addPage();
    }
  }
  section(title: string, color: RGB, num: number) {
    this.ensure(70);
    this.y += 8;
    this.rect(M, this.y, 26, 26, color, 7);
    const label = String(num);
    this.text(label, M + 13 - textW(label, 12, true) / 2, this.y + 17.5, 12, C.white, true);
    for (const [k, line] of wrap(cleanPdfText(title), 15, CW - 36, true).entries()) this.text(line, M + 36, this.y + 18 + k * 19, 15, C.ink, true);
    this.y += 26 + Math.max(0, wrap(cleanPdfText(title), 15, CW - 36, true).length - 1) * 19 + 12;
  }
  bullet(s: string, color: RGB, opts: { x?: number; w?: number; size?: number } = {}) {
    const x = opts.x ?? M + 4, w = opts.w ?? CW - 4, size = opts.size ?? 10.5, lead = size * 1.45;
    const lines = wrap(cleanPdfText(s), size, w - 14);
    this.ensure(lead);
    this.rect(x, this.y + size * 0.42, 5, 5, color, 2.5);
    for (const line of lines) { this.ensure(lead); this.text(line, x + 14, this.y + size, size, C.ink); this.y += lead; }
    this.y += 2;
  }

  bytes(title: string): Uint8Array<ArrayBuffer> {
    const total = this.pages.length;
    this.pages.forEach((ops, i) => {
      ops.push(`${n(C.line[0])} ${n(C.line[1])} ${n(C.line[2])} RG 0.6 w ${n(M)} ${n(PH - (BOTTOM + 14))} m ${n(PW - M)} ${n(PH - (BOTTOM + 14))} l S`);
      const foot = `Learn Buddy · studdybuddy.com.br`;
      ops.push(`${n(C.muted[0])} ${n(C.muted[1])} ${n(C.muted[2])} rg BT /F1 8.5 Tf ${n(M)} ${n(PH - (BOTTOM + 30))} Td (${toWin(foot)}) Tj ET`);
      const pg = `${i + 1} / ${total}`;
      ops.push(`BT /F2 8.5 Tf ${n(PW - M - textW(pg, 8.5, true))} ${n(PH - (BOTTOM + 30))} Td (${toWin(pg)}) Tj ET`);
    });
    const objs: string[] = [];
    const add = (s: string) => { objs.push(s); return objs.length; };
    const catalog = add(""), pagesObj = add("");
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids: number[] = [];
    for (const ops of this.pages) {
      const stream = ops.join("\n");
      const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${n(PW)} ${n(PH)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`));
    }
    objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
    const info = add(`<< /Title (${toWin(title)}) /Producer (Learn Buddy) /Creator (Learn Buddy) >>`);
    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets: number[] = [];
    objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}

const LEVELS: Record<string, string> = { basico: "Básico", medio: "Médio", avancado: "Avançado", iniciante: "Iniciante", intermediario: "Intermediário" };

export function buildStudyPdf(content: StudyContent, tema: string, nivel?: string): Uint8Array<ArrayBuffer> {
  const d = new Doc();
  // Capa
  d.rect(0, 0, PW, 150, C.blue);
  d.rect(0, 150, PW, 6, C.violet);
  d.text("LEARN BUDDY  ·  MATERIAL DE ESTUDO", M, 44, 9, tint(C.blue, 0.75), true);
  const titleLines = wrap(cleanPdfText(tema), 26, CW, true).slice(0, 3);
  titleLines.forEach((l, i) => d.text(l, M, 78 + i * 30, 26, C.white, true));
  const meta = [nivel ? `Nível ${LEVELS[nivel] ?? nivel}` : "", new Date().toLocaleDateString("pt-BR")].filter(Boolean).join("  ·  ");
  d.text(meta, M, 78 + titleLines.length * 30 + 4, 10, tint(C.blue, 0.8));
  d.y = 186;
  let num = 0;

  if (content.objetivo?.conteudo) {
    d.box([{ text: content.objetivo.titulo || "Objetivo", bold: true, size: 11, color: C.blue, gapAfter: 3 }, { text: content.objetivo.conteudo }], tint(C.blue, 0.92), { accent: C.blue });
  }

  const q = content.quadroNegro;
  const calc = sanitizeCalc(q?.conta);
  if (q?.linhas?.length || calc) {
    d.section(q?.titulo || "Quadro", C.green, ++num);
    const rows: Array<{ text: string; size?: number; bold?: boolean; color?: RGB; gapAfter?: number }> = [];
    if (calc) {
      if (calc.question) rows.push({ text: calc.question, color: C.chalk, gapAfter: 8 });
      calc.steps.forEach((s, i) => {
        if (s.note) rows.push({ text: `${i + 1}. ${s.note}`, color: hex("#A7F3D0"), size: 10 });
        rows.push({ text: s.math, bold: true, color: C.chalk, size: 14, gapAfter: 8 });
      });
      if (calc.solution) rows.push({ text: calc.solution.math, bold: true, color: hex("#FDE68A"), size: 15, gapAfter: 10 });
    }
    q?.linhas?.forEach((l) => {
      if (l.titulo) rows.push({ text: l.titulo, bold: true, color: hex("#FDE68A"), size: 11 });
      rows.push({ text: l.texto, color: C.chalk, gapAfter: 6 });
    });
    if (q?.esquema?.nos?.length) rows.push({ text: q.esquema.nos.map((x) => x.rotulo).join("  ->  "), bold: true, color: hex("#A7F3D0"), gapAfter: 4 });
    if (q?.conclusao) rows.push({ text: q.conclusao, bold: true, color: hex("#FDE68A") });
    d.box(rows, C.board, { pad: 16 });
  }

  if (content.resumo?.conteudo) {
    d.section(content.resumo.titulo || "Resumo", C.blue, ++num);
    d.para(content.resumo.conteudo);
  }

  const passos = content.demonstracoes?.passos ?? [];
  if (passos.length) {
    d.section(content.demonstracoes.titulo || "Passo a passo", C.violet, ++num);
    passos.forEach((p, i) => {
      const rows = [
        { text: `${p.numero ?? i + 1}. ${p.titulo}`, bold: true, size: 11.5, color: C.violet, gapAfter: 3 },
        { text: p.conceito, gapAfter: 4 },
      ];
      if (p.exemplo) rows.push({ text: `Exemplo: ${p.exemplo}`, color: C.ink, size: 10, gapAfter: 3 } as never);
      if (p.dicaImportante) rows.push({ text: `Dica: ${p.dicaImportante}`, bold: true, size: 10, color: hex("#B45309") } as never);
      d.box(rows, tint(C.violet, 0.93), { accent: C.violet });
    });
  }

  const mapa = content.mapaVisual;
  if (mapa?.ramos?.length) {
    d.section(mapa.titulo || "Mapa mental", C.cyan, ++num);
    d.box([{ text: mapa.temaCentral, bold: true, size: 13, color: C.white }], C.blue, { pad: 10, w: Math.min(CW, textW(cleanPdfText(mapa.temaCentral), 13, true) + 30) });
    mapa.ramos.forEach((r, i) => {
      const c = MAP_COLORS[i % MAP_COLORS.length];
      d.box([{ text: r.nome, bold: true, size: 11.5, color: c, gapAfter: 3 }, ...r.subitens.map((s) => ({ text: `•  ${s}`, size: 10 }))], tint(c, 0.92), { accent: c, x: M + 16, w: CW - 16 });
    });
  }

  const erros = content.errosComuns?.lista ?? [];
  if (erros.length) {
    d.section(content.errosComuns.titulo || "Erros comuns", C.rose, ++num);
    erros.forEach((e) => d.box([
      { text: `Erro: ${e.erro}`, bold: true, color: hex("#BE123C"), gapAfter: 3 },
      { text: `Como evitar: ${e.comoEvitar}`, color: hex("#047857") },
    ], tint(C.rose, 0.93), { accent: C.rose }));
  }

  const ex = content.exercicios?.lista ?? [];
  if (ex.length) {
    d.section(content.exercicios.titulo || "Exercícios", C.amber, ++num);
    ex.forEach((e, i) => d.box([
      { text: `Questão ${i + 1}${e.nivel ? `  ·  ${e.nivel}` : ""}`, bold: true, size: 10, color: hex("#B45309"), gapAfter: 2 },
      { text: e.pergunta },
    ], tint(C.amber, 0.9)));
  }

  const plano = content.planoEstudo?.blocos ?? [];
  if (plano.length) {
    d.section(content.planoEstudo!.titulo || "Plano de estudo", C.green, ++num);
    plano.forEach((b) => d.box([
      { text: `${b.periodo}: ${b.objetivo}`, bold: true, color: hex("#047857"), gapAfter: 3 },
      ...b.tarefas.map((t) => ({ text: `•  ${t}`, size: 10 })),
      ...(b.evidencia ? [{ text: `Como saber que aprendeu: ${b.evidencia}`, size: 9.5, color: C.muted }] : []),
    ], tint(C.green, 0.92), { accent: C.green }));
  }

  const sites = content.fontes?.sites ?? [];
  if (sites.length) {
    d.section(content.fontes.titulo || "Fontes", C.muted, ++num);
    sites.forEach((s) => d.bullet(`${s.nome}${s.url ? ` (${s.url})` : ""}${s.descricao ? ` - ${s.descricao}` : ""}`, C.muted, { size: 9.5 }));
  }

  // Gabarito no fim, para o aluno tentar antes de ver a resposta
  if (ex.length) {
    d.addPage();
    d.section("Gabarito", C.amber, ++num);
    ex.forEach((e, i) => d.box([
      { text: `Questão ${i + 1}`, bold: true, size: 10, color: hex("#B45309"), gapAfter: 2 },
      { text: `Resposta: ${e.resposta}`, bold: true, gapAfter: 3 },
      ...(e.explicacao ? [{ text: e.explicacao, size: 10, color: C.muted }] : []),
    ], tint(C.amber, 0.92), { accent: C.amber }));
  }
  return d.bytes(`Learn Buddy - ${cleanPdfText(tema)}`);
}

export function downloadStudyPdf(content: StudyContent, tema: string, nivel?: string) {
  const bytes = buildStudyPdf(content, tema, nivel);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safe = cleanPdfText(tema).replace(/[\\/:*?"<>|]+/g, "").slice(0, 60) || "estudo";
  a.href = url;
  a.download = `Learn Buddy - ${safe}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
