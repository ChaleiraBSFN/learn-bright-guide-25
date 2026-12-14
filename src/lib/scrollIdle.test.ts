import { test } from "node:test";
import assert from "node:assert/strict";
import { createScrollFlag } from "./scrollIdle.ts";

function fakeEnv() {
  const classes = new Set<string>();
  const el = { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } };
  let now = 0;
  let timers: { at: number; fn: () => void; id: number }[] = [];
  let next = 1;
  const clock = {
    setTimeout: (fn: () => void, ms: number) => { const id = next++; timers.push({ at: now + ms, fn, id }); return id; },
    clearTimeout: (id: number) => { timers = timers.filter((t) => t.id !== id); },
  };
  const advance = (ms: number) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now);
    timers = timers.filter((t) => t.at > now);
    due.forEach((t) => t.fn());
  };
  return { el, classes, clock, advance };
}

test("marca a página como rolando no primeiro evento de rolagem", () => {
  const { el, classes, clock } = fakeEnv();
  const onScroll = createScrollFlag(el, { delay: 150, ...clock });
  onScroll();
  assert.ok(classes.has("lb-scrolling"));
});

test("só tira a marca depois que a rolagem para pelo tempo de espera", () => {
  const { el, classes, clock, advance } = fakeEnv();
  const onScroll = createScrollFlag(el, { delay: 150, ...clock });
  onScroll();
  advance(100);
  onScroll();
  advance(100);
  assert.ok(classes.has("lb-scrolling"), "ainda rolando: o segundo evento reinicia a espera");
  advance(60);
  assert.ok(!classes.has("lb-scrolling"));
});

test("não mexe na classe a cada evento enquanto a rolagem continua", () => {
  const { el, clock } = fakeEnv();
  let adds = 0;
  const counted = { classList: { add: (c: string) => { adds++; el.classList.add(c); }, remove: el.classList.remove } };
  const onScroll = createScrollFlag(counted, { delay: 150, ...clock });
  for (let i = 0; i < 30; i++) onScroll();
  assert.equal(adds, 1);
});
