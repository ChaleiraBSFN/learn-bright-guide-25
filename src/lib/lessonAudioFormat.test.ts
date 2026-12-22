import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, sceneStarts, toWav } from "./lessonAudioFormat.ts";
import { MAX_CHARS, pack, parseLines, readPcm, transcript } from "../../supabase/functions/lesson-voice/logic.ts";

const rate = 24000;
/** "Fala" (tom) e silêncio alternados, em segundos. */
const build = (parts: [number, number][]) => {
  const out: number[] = [];
  for (const [talk, quiet] of parts) {
    for (let i = 0; i < talk * rate; i++) out.push(Math.round(9000 * Math.sin(i * 0.05) * (0.6 + 0.4 * Math.sin(i * 0.002))));
    for (let i = 0; i < quiet * rate; i++) out.push((i % 7) - 3);
  }
  return { samples: Int16Array.from(out), rate };
};

test("áudio sai do servidor e abre no site com um quarto do tamanho", () => {
  const pcm = build([[1, 0.3]]), packed = pack(pcm), back = decode(packed)!;
  assert.ok(packed.length < pcm.samples.length * 0.6);
  assert.equal(back.samples.length, pcm.samples.length);
  let err = 0, power = 0;
  pcm.samples.forEach((s, i) => { err += (s - back.samples[i]) ** 2; power += s * s; });
  assert.ok(10 * Math.log10(power / err) > 25, "ruído inaudível na fala");
  assert.equal(decode(new Uint8Array(40)), null);
});

test("lê WAV dos modelos novos e PCM cru dos antigos", () => {
  const pcm = build([[0.2, 0]]), wav = new Uint8Array(toWav(pcm));
  assert.deepEqual(readPcm(wav, "audio/wav")!.samples, pcm.samples);
  assert.equal(readPcm(wav.slice(44), "audio/L16;codec=pcm;rate=24000")!.rate, 24000);
  assert.equal(readPcm(wav.slice(44), "text/plain"), null);
});

test("acha o começo de cada cena pela pausa longa, sem confundir com a pausa da frase", () => {
  // Cena 1: 2 frases; cena 2: 1; cena 3: 2. Pausa de frase 0,35 s, entre cenas 1 s.
  const starts = sceneStarts(build([[2, 0.35], [2, 1], [3, 1], [1.5, 0.35], [2, 0]]), [40, 30, 38]);
  assert.equal(starts.length, 3);
  assert.ok(Math.abs(starts[1] - 5.35) < 0.2, String(starts[1]));
  assert.ok(Math.abs(starts[2] - 9.35) < 0.2, String(starts[2]));
});

test("sem pausas suficientes, divide pelo tamanho das falas", () => {
  assert.deepEqual(sceneStarts(build([[4, 0]]), [10, 10]).map(Math.round), [0, 2]);
  assert.deepEqual(sceneStarts(build([[4, 0]]), [10]), [0]);
});

test("roteiro: recusa entrada estranha e não deixa o aluno mandar comandos para a voz", () => {
  assert.equal(parseLines("oi"), null);
  assert.equal(parseLines([]), null);
  assert.equal(parseLines(["a", 2]), null);
  assert.equal(parseLines(["x".repeat(MAX_CHARS + 1)]), null);
  assert.deepEqual(parseLines(["Oi <laugh> [grita]"]), ["Oi laugh grita"]);
  assert.equal(transcript(["Um", "Dois."], true), "Um.\n<long pause>\nDois.");
  assert.ok(!transcript(["Um", "Dois."], false).includes("<"));
});
