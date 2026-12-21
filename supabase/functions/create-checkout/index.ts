import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { findCustomerId, hasVerifiedEmail, safeOrigin } from "../_shared/stripe-customer.ts";
import { activePromo, PLAN_CURRENCIES, planAmount } from "../_shared/buddy-plan.ts";
import { buddyProductId, ensureCoupon } from "../_shared/buddy-stripe.ts";

// Idioma da página de pagamento do Stripe.
const STRIPE_LOCALES: Record<string, string> = {
  "pt-br": "pt-BR", pt: "pt-BR", en: "en", es: "es", fr: "fr",
  de: "de", it: "it", ja: "ja", zh: "zh", ru: "ru",
};



Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "").trim();
    if (!jwt) return json({ error: "Not authenticated" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: `Bearer ${jwt}` } } },
    );
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    const user = userData?.user;
    if (userErr || !user?.email) return json({ error: "Invalid session" }, 401);
    if (!hasVerifiedEmail(user)) return json({ error: "email_not_verified" }, 403);

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "Stripe not configured" }, 500);
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Cliente sempre ligado a esta conta pelo id (não só pelo e-mail).
    const customerId = (await findCustomerId(stripe, { id: user.id, email: user.email })) ??
      (await stripe.customers.create({ email: user.email, metadata: { user_id: user.id } })).id;

    const origin = safeOrigin(req.headers.get("origin"));

    let currency = "brl";
    let locale: string | undefined;
    try {
      const body = await req.json();
      const requested = String(body?.currency ?? "").toLowerCase();
      if (PLAN_CURRENCIES.includes(requested)) currency = requested;
      const lang = String(body?.lang ?? "").toLowerCase();
      const stripeLocale = STRIPE_LOCALES[lang] ?? STRIPE_LOCALES[lang.split("-")[0]];
      if (stripeLocale) locale = stripeLocale;
    } catch {
      // sem corpo: mantém BRL
    }

    // Preço e promoção vêm do servidor: o valor do plano está no código e a promoção
    // é lida do painel admin (site_settings), nunca do que o navegador mandou.
    const { data: cfg } = await userClient
      .from("ai_config")
      .select("config_data")
      .eq("section", "site_settings")
      .eq("sort_order", 0)
      .maybeSingle();
    const promo = activePromo((cfg?.config_data as { promo?: unknown } | null)?.promo);

    let coupon: string | null = null;
    if (promo) {
      try {
        coupon = await ensureCoupon(stripe, promo);
      } catch (e) {
        console.error("[create-checkout] coupon", e instanceof Error ? e.message : String(e));
      }
    }

    // adaptive_pricing desligado para o Stripe não trocar a moeda pela localização do comprador.
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      client_reference_id: user.id,
      subscription_data: { metadata: { user_id: user.id } },
      line_items: [{
        price_data: {
          currency,
          product: await buddyProductId(stripe),
          unit_amount: planAmount(currency),
          recurring: { interval: "month" },
        },
        quantity: 1,
      }],
      locale: locale as Stripe.Checkout.SessionCreateParams.Locale | undefined,
      adaptive_pricing: { enabled: false },
      mode: "subscription",
      // O Stripe não aceita cupom automático junto com o campo de código promocional.
      ...(coupon ? { discounts: [{ coupon }] } : { allow_promotion_codes: true }),
      success_url: `${origin}/buddy?checkout=success`,
      cancel_url: `${origin}/buddy?checkout=cancel`,
    });

    return json({ url: session.url, currency, promo: coupon ? promo : null });


  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[create-checkout] error", message);
    return json({ error: "checkout_failed" }, 500);
  }
});
