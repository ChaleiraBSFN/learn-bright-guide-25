import { test } from "node:test";
import assert from "node:assert/strict";
import { readFilm } from "./filmScript.ts";
import { beginSeconds, halo, safeValue } from "./filmDrawing.ts";

const roteiro = JSON.stringify({ cenas: [{ fala: "A folha [1] abre e a luz [2] entra." }, { fala: "Agora a água sobe." }, { fala: "Sai [1] oxigênio." }, { tipo: "pergunta", pergunta: "Cadê?", opcoes: ["Aqui", "Ali"], certa: "Ali", fala: "Cadê? <short pause> Ali." }] });

test("o roteiro aparece antes dos desenhos, e cada desenho entra quando está completo", () => {
  const start = `@@ROTEIRO\n${roteiro}\n`;
  assert.equal(readFilm(start.slice(0, 60), false), null);
  assert.equal(readFilm(start, false), null);
  const a = readFilm(`${start}@@CENA 1\n<svg><g/>`, false)!;
  assert.deepEqual(a.map((s) => s.kind), ["film", "film", "film", "quiz"]);
  assert.equal((a[0] as { svg?: string }).svg, undefined);
  assert.equal(a[0].cues.length, 2);
  const b = readFilm(`${start}@@CENA 1\n\`\`\`svg\n<svg><g/></svg>\n\`\`\`\n@@CENA 2\n<svg>`, false)!;
  assert.equal((b[0] as { svg?: string }).svg, "<svg><g/></svg>");
  assert.equal((b[1] as { svg?: string }).svg, undefined);
  // Conexão cortada: cenas sem desenho usam o vizinho, e a pergunta fica sobre o último.
  const cut = readFilm(`${start}@@CENA 1\n<svg>a</svg>\n@@CENA 2\n<svg>b</svg>\n@@CENA 3\n<svg>`, true)!;
  assert.deepEqual(cut.map((s) => (s as { svg?: string }).svg), ["<svg>a</svg>", "<svg>b</svg>", "<svg>b</svg>", "<svg>b</svg>"]);
  assert.equal(readFilm(start, true), null);
  assert.equal(readFilm("@@ROTEIRO\n{}\n@@CENA 1\n", true), null);
});

test("valores que apontam para fora do desenho são recusados", () => {
  for (const bad of ["url(https://x.y/z)", "javascript:alert(1)", "url('//x')", "data:text/html,x", "<b>"]) assert.equal(safeValue(bad), false, bad);
  for (const ok of ["url(#ceu)", "M0 0 L10 10", "translate(10 20)", "#ffcc00"]) assert.ok(safeValue(ok), ok);
  assert.equal(beginSeconds("1.5s"), 1.5);
  assert.equal(beginSeconds("300ms"), 0.3);
  assert.equal(beginSeconds("click"), 0);
});

test("o contorno do rótulo contrasta com a letra", () => {
  for (const light of ["#fff", "#F2B632", "white"]) assert.match(halo(light), /^rgba\(12/);
  for (const dark of ["#2B211C", "#123", "", "black"]) assert.match(halo(dark), /^rgba\(255/);
});
