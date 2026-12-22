import { test } from "node:test";
import assert from "node:assert/strict";
import { b64url, createVapidKeys, encryptPayload, fromB64url, isPushEndpoint, vapidHeader } from "./webpush.ts";

const P256 = { name: "ECDH", namedCurve: "P-256" } as const;

test("cifra igual ao exemplo oficial da RFC 8291", async () => {
  const pub = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
  const raw = fromB64url(pub);
  const jwk = { kty: "EC", crv: "P-256", x: b64url(raw.slice(1, 33)), y: b64url(raw.slice(33)), ext: true };
  const keys = {
    publicKey: await crypto.subtle.importKey("jwk", jwk, P256, true, []),
    privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" }, P256, true, ["deriveBits"]),
  };
  const out = await encryptPayload(
    { endpoint: "", p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" },
    "When I grow up, I want to be a watermelon",
    { salt: fromB64url("DGv6ra1nlYgDCS1FRnbzlw"), keys },
  );
  assert.equal(b64url(out), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("a assinatura VAPID confere com a chave pública", async () => {
  const { publicKey, privateJwk } = await createVapidKeys();
  const header = await vapidHeader("https://fcm.googleapis.com/fcm/send/abc", publicKey, privateJwk, "https://studdybuddy.com.br");
  const [, token, k] = header.match(/^vapid t=([^,]+), k=(.+)$/)!;
  assert.equal(k, publicKey);
  const [h, c, s] = token.split(".");
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(c)));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.ok(claims.exp - Date.now() / 1000 < 24 * 3600);
  const key = await crypto.subtle.importKey("raw", fromB64url(publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, fromB64url(s), new TextEncoder().encode(`${h}.${c}`)));
});

test("só aceita servidores de notificação dos navegadores", () => {
  for (const ok of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://web.push.apple.com/x", "https://wns2-by3p.notify.windows.com/w/?token=x"]) {
    assert.ok(isPushEndpoint(ok), ok);
  }
  for (const bad of ["http://fcm.googleapis.com/x", "https://example.com/x", "https://fcm.googleapis.com.evil.com/x", "https://169.254.169.254/", "https://evilnotify.windows.com.br/", "nada"]) {
    assert.ok(!isPushEndpoint(bad), bad);
  }
});
