import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { findCustomerId, hasVerifiedEmail, safeOrigin } from "../_shared/stripe-customer.ts";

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

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "Stripe not configured" }, 500);
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Portal mostra cartão e faturas: só para o dono confirmado do cliente Stripe.
    if (!hasVerifiedEmail(user)) return json({ error: "email_not_verified" }, 403);
    const customerId = await findCustomerId(stripe, { id: user.id, email: user.email });
    if (!customerId) return json({ error: "no_customer" }, 404);

    const origin = safeOrigin(req.headers.get("origin"));
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${origin}/buddy`,
    });

    return json({ url: portal.url });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[customer-portal] error", message);
    return json({ error: "request_failed" }, 500);
  }
});
