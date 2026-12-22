import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, liveStarts, sceneStarts, silences, toWav, Unpacker } from "./lessonAudioFormat.ts";
import { audioDelta, header, LIVE, MAX_CHARS, pack, Packer, parseLines, parseVoice, readPcm, sampleText, transcript } from "../../supabase/functions/lesson-voice/logic.ts";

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

test("transmissão: pedaços de qualquer tamanho dão o mesmo som do arquivo inteiro", () => {
  const pcm = build([[0.7, 0.2], [0.41, 0]]), raw = new Uint8Array(toWav(pcm)).slice(44);
  const packer = new Packer(), out = new Unpacker(), saved: number[] = [];
  out.push(header(rate, LIVE).slice(0, 5)); out.push(header(rate, LIVE).slice(5));
  const send = (p: Uint8Array) => { saved.push(...p); assert.ok(out.push(p)); };
  for (let at = 0, n = 1; at < raw.length; at += n, n = (n * 7) % 1013 + 1) send(packer.bytes(raw.slice(at, at + n)));
  send(packer.end());
  assert.equal(packer.count, pcm.samples.length);
  const whole = decode(pack(pcm))!;
  assert.deepEqual([...out.samples.subarray(0, pcm.samples.length)], [...whole.samples]);
  assert.deepEqual([...pack(pcm).slice(12)], saved);
  assert.equal(new Unpacker().push(new Uint8Array(40)), false);
});

test("ao vivo: cada cena só começa quando a pausa dela é certa, e bate com o áudio completo", () => {
  const weights = [60, 45, 55], pcm = build([[2, 0.3], [2, 1], [3, 0.9], [1.5, 0.35], [2, 0]]);
  const audio = new Unpacker(); audio.push(pack(pcm));
  const at = (seconds: number) => { const loud = audio.loud.slice(0, seconds * 50); return liveStarts(silences(loud), seconds, weights); };
  assert.deepEqual(at(3), [0]);
  assert.equal(at(6).length, 2);
  const live = at(audio.seconds), final = sceneStarts(pcm, weights);
  assert.equal(live.length, 3);
  live.forEach((x, i) => assert.ok(Math.abs(x - final[i]) < 0.1));
});

test("evento de áudio, voz e amostra", () => {
  assert.equal(audioDelta('data: {"event_type":"step.delta","delta":{"type":"audio","data":"AAA="}}'), "AAA=");
  assert.equal(audioDelta('data: {"delta":{"type":"text","text":"x"}}'), null);
  assert.equal(audioDelta("data: [DONE]"), null);
  assert.equal(parseVoice("m"), "m"); assert.equal(parseVoice("Kore"), "f");
  assert.match(sampleText("pt-BR"), /videoaulas/); assert.match(sampleText("xx"), /videoaulas/);
  assert.deepEqual(parseLines(["Olha só <breath> que legal <shout> [grita]"]), ["Olha só <breath> que legal shout grita"]);
  assert.equal(transcript(["Oi <breath> tudo"], false), "Oi   tudo.");
});
