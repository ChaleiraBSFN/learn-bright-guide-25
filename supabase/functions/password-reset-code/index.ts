import { Resend } from "npm:resend@4.0.0";
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { deliveryStatus, isEmailId, isMissingAccount, normalizeEmail, pickSender, rateDecision, resetEmail, smtpFailureReason } from "./logic.ts";

/**
 * Recuperação de senha por código.
 * O código é o OTP de recuperação do próprio Supabase (gerado sem enviar e-mail); o aluno o
 * confirma no site com auth.verifyOtp, que cuida da validade e do uso único.
 * Se não existir conta com o e-mail digitado, responde no_account (pedido do dono do site); o limite
 * de 20 pedidos por hora por aparelho impede varrer muitos e-mails para descobrir quem tem cadastro.
 * Limite: 6 pedidos por e-mail por hora e 20 por aparelho (IP) por hora.
 * Depois de enviar, devolve o id do e-mail; com { action: "status", id } a tela pergunta se ele já
 * foi entregue (só o estado: enviado, entregue ou falhou; nada do conteúdo nem do destinatário).
 * Remetente: o Gmail do site (segredos GMAIL_USER e GMAIL_APP_PASSWORD, uma "senha de app" do
 * Google, enviado pela porta 465) ou, sem ele, o Resend com domínio verificado (RESET_CODE_FROM).
 * Sem nenhum dos dois, responde method "link" e o site usa o e-mail com link (por isso a conta é
 * conferida com auth_email_exists, sem gerar código: gerar marca a recuperação e o login recusa outro
 * envio por 1 minuto). Se o envio do código falhar, responde send_failed com o motivo em categoria.
 */
const sha256 = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const body = await req.json().catch(() => ({}));

    if (body?.action === "status") {
      const resendKey = Deno.env.get("RESEND_API_KEY");
      if (!isEmailId(body?.id) || !resendKey) return json({ status: "unknown" });
      const { data, error } = await new Resend(resendKey).emails.get(body.id);
      if (error) {
        console.error("[password-reset-code] status", error.message);
        return json({ status: "unknown" });
      }
      return json({ status: deliveryStatus((data as { last_event?: unknown } | null)?.last_event) });
    }

    const email = normalizeEmail(body?.email);
    if (!email) return json({ error: "invalid_email" }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    const [emailHash, ipHash] = await Promise.all([sha256(`email:${email}`), sha256(`ip:${ip}`)]);

    const since = new Date(Date.now() - 3600_000).toISOString();
    const [{ data: byEmail }, { data: byIp }] = await Promise.all([
      admin.from("password_reset_requests").select("created_at").eq("email_hash", emailHash).gte("created_at", since),
      admin.from("password_reset_requests").select("created_at").eq("ip_hash", ipHash).gte("created_at", since),
    ]);
    const decision = rateDecision({
      emailTimes: (byEmail ?? []).map((r) => Date.parse(r.created_at)),
      ipTimes: (byIp ?? []).map((r) => Date.parse(r.created_at)),
      now: Date.now(),
    });
    if (!decision.allowed) return json({ error: "too_many", retryAfter: decision.retryAfter }, 429);

    await admin.from("password_reset_requests").insert({ email_hash: emailHash, ip_hash: ipHash });
    // limpeza leve: pedidos com mais de um dia não servem mais para o limite
    await admin.from("password_reset_requests").delete().lt("created_at", new Date(Date.now() - 86400_000).toISOString());

    // A conta existe? Conferido sem gerar código, para não gastar o minuto entre recuperações.
    const { data: exists, error: existsErr } = await admin.rpc("auth_email_exists", { _email: email });
    if (existsErr) console.error("[password-reset-code] exists", existsErr.message);
    if (!existsErr && exists === false) return json({ error: "no_account" }, 404);

    // Sem remetente configurado, o site manda o e-mail com link do próprio login.
    const sender = pickSender({
      GMAIL_USER: Deno.env.get("GMAIL_USER"),
      GMAIL_APP_PASSWORD: Deno.env.get("GMAIL_APP_PASSWORD"),
      RESET_CODE_FROM: Deno.env.get("RESET_CODE_FROM"),
      RESEND_API_KEY: Deno.env.get("RESEND_API_KEY"),
    });
    if (!sender) return json({ method: "link" });

    // Gmail: confere o login ANTES de gerar o código. Se a senha de app for recusada, o site manda o
    // e-mail com link do próprio login (ainda dá, pois nenhum código foi gerado) em vez de dar erro.
    let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
    if (sender.kind === "gmail") {
      transport = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: sender.user, pass: sender.pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
      try {
        await transport.verify();
      } catch (e) {
        console.error("[password-reset-code] gmail verify", smtpFailureReason(e), e instanceof Error ? e.message : String(e));
        return json({ method: "link", fallback: "gmail_" + smtpFailureReason(e) });
      }
    }

    const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: "recovery", email });
    const code = link?.properties?.email_otp;
    if (linkErr && isMissingAccount(linkErr)) return json({ error: "no_account" }, 404);
    if (linkErr || !code) {
      console.error("[password-reset-code] generateLink", linkErr?.message ?? "no otp");
      return json({ error: "send_failed", reason: "other" }, 502);
    }

    const mail = resetEmail(code, body?.lang);

    if (sender.kind === "gmail" && transport) {
      try {
        const info = await transport.sendMail({
          from: { name: "Learn Buddy", address: sender.user },
          to: email,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
        });
        if (!info.accepted?.length) throw new Error("not accepted");
        // O Gmail aceitou: não há como saber depois se chegou, então a tela só avisa que foi enviado.
        return json({ method: "code", emailId: null, via: "gmail" });
      } catch (e) {
        // Senha de app errada, conexão recusada ou limite diário. Não dá para cair no e-mail com link
        // agora: o código acabou de ser gerado e o login recusa outro envio por 1 minuto.
        const reason = smtpFailureReason(e);
        console.error("[password-reset-code] gmail", reason, e instanceof Error ? e.message : String(e));
        return json({ error: "send_failed", reason }, 502);
      }
    }

    if (sender.kind !== "resend") return json({ error: "send_failed", reason: "other" }, 502);
    const { data: sent, error: sendErr } = await new Resend(sender.key).emails.send({
      from: sender.from,
      to: [email],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    if (sendErr) {
      console.error("[password-reset-code] resend", sendErr.message);
      return json({ error: "send_failed", reason: "other" }, 502);
    }
    return json({ method: "code", emailId: sent?.id ?? null });
  } catch (e) {
    console.error("[password-reset-code] error", e instanceof Error ? e.message : String(e));
    return json({ error: "request_failed" }, 500);
  }
});
