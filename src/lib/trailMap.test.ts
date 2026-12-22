import test from "node:test";
import assert from "node:assert/strict";
import { layoutTrail, plainText } from "./trailMap.ts";

const REGIONS = [8, 9, 9, 9, 8, 2, 3, 1];

for (const width of [328, 420, 700, 900, 1200]) {
  test(`mapa com ${width}px: todo ponto cabe e nenhum nome encosta no vizinho`, () => {
    const map = layoutTrail(REGIONS, width);
    assert.equal(map.points.length, 49);
    for (const p of map.points) {
      assert.ok(p.x - map.labelWidth / 2 >= 0, `sai pela esquerda: ${p.x}`);
      assert.ok(p.x + map.labelWidth / 2 <= width, `sai pela direita: ${p.x}`);
      assert.ok(p.y > 0 && p.y < map.height);
    }
    map.points.forEach((a, i) => map.points.slice(i + 1).forEach((b) => {
      const far = Math.abs(a.x - b.x) >= map.labelWidth || Math.abs(a.y - b.y) >= 100;
      assert.ok(far, `pontos juntos demais: ${JSON.stringify([a, b])}`);
    }));
  });
}

test("o caminho liga cada ponto ao seguinte, sem pular nenhum", () => {
  const map = layoutTrail(REGIONS, 800);
  assert.equal(map.segments.length, 48);
  map.segments.forEach((s, i) => {
    const a = map.points[i], b = map.points[i + 1];
    assert.ok(s.startsWith(`M ${a.x} ${a.y} `));
    assert.ok(s.endsWith(`${b.x} ${b.y}`));
  });
});

test("as regiões ficam em sequência e contêm os próprios pontos", () => {
  const map = layoutTrail(REGIONS, 800);
  let i = 0, bottom = 0;
  map.regions.forEach((r, k) => {
    assert.equal(r.top, bottom);
    bottom = r.top + r.height;
    for (let n = 0; n < REGIONS[k]; n++, i++) {
      assert.ok(map.points[i].y > r.top && map.points[i].y < bottom);
    }
  });
  assert.equal(bottom, map.height);
});

test("trilha vazia não quebra", () => {
  assert.deepEqual(layoutTrail([], 800).points, []);
});

test("tira os emojis dos títulos vindos do banco", () => {
  assert.equal(plainText("👑 Flashcards Buddy"), "Flashcards Buddy");
  assert.equal(plainText("⏱️ Foco Buddy 30"), "Foco Buddy 30");
  assert.equal(plainText("Foco de 15 Minutos"), "Foco de 15 Minutos");
});
