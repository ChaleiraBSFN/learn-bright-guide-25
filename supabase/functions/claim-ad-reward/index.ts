import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

/**
 * Resgate da recompensa do anúncio premiado.
 * Toda a regra (ligado/desligado no painel, créditos, limite diário, intervalo mínimo,
 * trava contra cliques duplos) fica na função do banco claim_ad_reward().
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "").trim();
    if (!jwt) return json({ error: "Not authenticated" }, 401);

    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Invalid session" }, 401);

    const { data, error } = await userClient.rpc("claim_ad_reward");
    if (error) throw error;
    const result = data as { success?: boolean; error?: string } | null;
    if (!result?.success) return json(result ?? { error: "failed" }, result?.error === "disabled" ? 403 : 429);
    return json(result);
  } catch (e) {
    console.error("claim-ad-reward error", e);
    return json({ error: "request_failed" }, 500);
  }
});
