-- Presente de Buddy para todos.
-- O admin marca um dia (calendário de Brasília). Nesse dia, cada conta resgata um Buddy uma única vez;
-- no dia seguinte acaba. O presente não pontua no ranking, não inclui espécies Pro e nunca dá
-- créditos, plano ou permissões. Tudo é decidido aqui no servidor.

CREATE TABLE IF NOT EXISTS public.buddy_gift_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gift_day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('surpresa', 'escolhido')),
  tier text NOT NULL DEFAULT 'estrela',
  species_id text REFERENCES public.buddy_species(id),
  reveal_species boolean NOT NULL DEFAULT false,
  shiny boolean NOT NULL DEFAULT false,
  message text CHECK (message IS NULL OR char_length(message) <= 200),
  canceled boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'escolhido' OR species_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS buddy_gift_campaigns_day_idx ON public.buddy_gift_campaigns (gift_day) WHERE NOT canceled;

CREATE TABLE IF NOT EXISTS public.buddy_gift_claims (
  campaign_id uuid NOT NULL REFERENCES public.buddy_gift_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Um resgate por conta por DIA de presente, mesmo que o admin substitua a campanha desse dia.
  gift_day date NOT NULL,
  species_id text,
  shiny boolean NOT NULL DEFAULT false,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, user_id),
  UNIQUE (gift_day, user_id)
);

-- Sem políticas: só as funções abaixo leem e escrevem.
ALTER TABLE public.buddy_gift_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_gift_claims ENABLE ROW LEVEL SECURITY;

-- Dia de hoje no horário de Brasília (quem decide é o servidor, não o relógio do aparelho).
CREATE OR REPLACE FUNCTION public.buddy_today_br()
RETURNS date LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date;
$$;

-- Anúncio: o próximo presente (hoje ou futuro). Público; nunca revela a espécie escondida.
CREATE OR REPLACE FUNCTION public.get_buddy_gift()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := buddy_today_br();
  c buddy_gift_campaigns;
  cl buddy_gift_claims;
BEGIN
  SELECT * INTO c FROM buddy_gift_campaigns
    WHERE NOT canceled AND gift_day >= today
    ORDER BY gift_day, created_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF uid IS NOT NULL THEN
    SELECT * INTO cl FROM buddy_gift_claims WHERE gift_day = c.gift_day AND user_id = uid;
  END IF;
  RETURN jsonb_build_object(
    'id', c.id,
    'day', to_char(c.gift_day, 'YYYY-MM-DD'),
    'today', to_char(today, 'YYYY-MM-DD'),
    'kind', c.kind,
    'tier', c.tier,
    'species', CASE WHEN c.kind = 'escolhido' AND c.reveal_species THEN c.species_id END,
    'shiny', c.shiny,
    'message', c.message,
    'claimed', cl.campaign_id IS NOT NULL,
    'claimedSpecies', cl.species_id,
    'claimedShiny', COALESCE(cl.shiny, false));
END;
$$;

-- Resgate: só no dia marcado, uma vez por conta (a chave da tabela garante mesmo com cliques duplos).
CREATE OR REPLACE FUNCTION public.buddy_gift_claim()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := buddy_today_br();
  c buddy_gift_campaigns;
  cl buddy_gift_claims;
  inserted integer;
  sp text;
  h jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO c FROM buddy_gift_campaigns
    WHERE NOT canceled AND gift_day = today
    ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'no_gift_today'; END IF;

  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  INSERT INTO buddy_gift_claims (campaign_id, user_id, gift_day) VALUES (c.id, uid, c.gift_day) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF inserted = 0 THEN
    SELECT * INTO cl FROM buddy_gift_claims WHERE gift_day = c.gift_day AND user_id = uid;
    RETURN jsonb_build_object('hatched', NULL, 'already', true, 'maxed', false, 'tier', c.tier,
      'species', cl.species_id, 'shiny', cl.shiny, 'state', buddy_state_json(uid));
  END IF;

  IF c.kind = 'escolhido' THEN
    sp := c.species_id; -- com 3 cópias, buddy_hatch_into só soma o XP da repetida
  ELSE
    sp := buddy_pick_species(uid, NULL, c.tier, false);
  END IF;
  IF sp IS NULL THEN
    RETURN jsonb_build_object('hatched', NULL, 'already', false, 'maxed', true, 'tier', c.tier,
      'state', buddy_state_json(uid));
  END IF;

  h := buddy_hatch_into(uid, sp, c.tier,
         CASE WHEN c.shiny THEN 1.01 ELSE buddy_shiny_chance(uid, false) END, false);
  UPDATE buddy_gift_claims SET species_id = sp, shiny = COALESCE((h ->> 'shiny')::boolean, false)
    WHERE campaign_id = c.id AND user_id = uid;
  RETURN jsonb_build_object('hatched', h, 'already', false, 'maxed', false, 'tier', c.tier,
    'state', buddy_state_json(uid));
END;
$$;

-- ---------- Painel admin (o papel é conferido aqui) ----------
CREATE OR REPLACE FUNCTION public.buddy_gift_admin_list()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN jsonb_build_object(
    'today', to_char(buddy_today_br(), 'YYYY-MM-DD'),
    'items', COALESCE((
      SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC) FROM (
        SELECT c.id, to_char(c.gift_day, 'YYYY-MM-DD') AS day, c.kind, c.tier, c.species_id AS species,
               c.reveal_species AS reveal, c.shiny, c.message, c.canceled, c.created_at,
               (SELECT count(*) FROM buddy_gift_claims k WHERE k.campaign_id = c.id)::int AS claims
        FROM buddy_gift_campaigns c ORDER BY c.created_at DESC LIMIT 10) x), '[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.buddy_gift_admin_save(
  _day date, _kind text, _tier text, _species text, _reveal boolean, _shiny boolean, _message text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := buddy_today_br();
  msg text := NULLIF(btrim(COALESCE(_message, '')), '');
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF _day IS NULL OR _day < today THEN RAISE EXCEPTION 'past_day'; END IF;
  IF _kind IS NULL OR _kind NOT IN ('surpresa', 'escolhido') THEN RAISE EXCEPTION 'bad_kind'; END IF;
  IF buddy_tier_min(_tier) IS NULL THEN RAISE EXCEPTION 'bad_tier'; END IF;
  IF _kind = 'escolhido' AND NOT EXISTS (SELECT 1 FROM buddy_species WHERE id = _species AND NOT pro) THEN
    RAISE EXCEPTION 'bad_species';
  END IF;
  IF char_length(msg) > 200 THEN RAISE EXCEPTION 'message_too_long'; END IF;

  -- Uma campanha por vez: substitui as que ainda não aconteceram (e a do mesmo dia).
  UPDATE buddy_gift_campaigns SET canceled = true
    WHERE NOT canceled AND (gift_day > today OR gift_day = _day);
  INSERT INTO buddy_gift_campaigns (gift_day, kind, tier, species_id, reveal_species, shiny, message, created_by)
  VALUES (_day, _kind, _tier, CASE WHEN _kind = 'escolhido' THEN _species END,
          _kind = 'escolhido' AND COALESCE(_reveal, false), COALESCE(_shiny, false), msg, uid);
  RETURN buddy_gift_admin_list();
END;
$$;

CREATE OR REPLACE FUNCTION public.buddy_gift_admin_cancel(_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE buddy_gift_campaigns SET canceled = true WHERE id = _id;
  RETURN buddy_gift_admin_list();
END;
$$;

REVOKE ALL ON FUNCTION public.buddy_today_br() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_buddy_gift() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_buddy_gift() TO anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_gift_claim() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_gift_claim() TO authenticated;
REVOKE ALL ON FUNCTION public.buddy_gift_admin_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_gift_admin_list() TO authenticated;
REVOKE ALL ON FUNCTION public.buddy_gift_admin_save(date, text, text, text, boolean, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_gift_admin_save(date, text, text, text, boolean, boolean, text) TO authenticated;
REVOKE ALL ON FUNCTION public.buddy_gift_admin_cancel(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_gift_admin_cancel(uuid) TO authenticated;
