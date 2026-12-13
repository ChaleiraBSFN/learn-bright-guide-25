-- Buddys de evento: resgate sem estudar (Natal e Ano Novo começam assim) e ajustes do admin por evento.
-- Rodar depois de 20261213180000_buddy_events.sql. Mesmas épocas de src/lib/buddyEvents.ts.
-- O servidor confere a época (horário de Brasília), o ajuste do evento e um resgate por conta por ano.
-- Nada aqui concede créditos, planos ou permissões; o resgate não conta no ranking.

CREATE TABLE IF NOT EXISTS public.buddy_event_settings (
  event_key text PRIMARY KEY CHECK (event_key IN ('ano-novo','carnaval','aniversario','pascoa','junina','criancas','halloween','natal')),
  enabled boolean NOT NULL DEFAULT true,
  claim_free boolean NOT NULL DEFAULT false,
  title text CHECK (title IS NULL OR char_length(title) <= 120),
  message text CHECK (message IS NULL OR char_length(message) <= 200),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
ALTER TABLE public.buddy_event_settings ENABLE ROW LEVEL SECURITY;

INSERT INTO public.buddy_event_settings (event_key, claim_free) VALUES
  ('ano-novo', true), ('carnaval', false), ('aniversario', false), ('pascoa', false),
  ('junina', false), ('criancas', false), ('halloween', false), ('natal', true)
ON CONFLICT (event_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.buddy_event_claims (
  event_key text NOT NULL,
  season_year integer NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  species_id text,
  shiny boolean NOT NULL DEFAULT false,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_key, season_year, user_id)
);
ALTER TABLE public.buddy_event_claims ENABLE ROW LEVEL SECURITY;

-- Qual evento cada Buddy de evento representa.
CREATE OR REPLACE FUNCTION public.buddy_event_key_of(_sp text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _sp WHEN 'fogueto' THEN 'ano-novo' WHEN 'confetino' THEN 'carnaval' WHEN 'bolinho' THEN 'aniversario'
                  WHEN 'pascoalino' THEN 'pascoa' WHEN 'caipirito' THEN 'junina' WHEN 'pirulito' THEN 'criancas'
                  WHEN 'aboboro' THEN 'halloween' WHEN 'noelino' THEN 'natal' END;
$$;

-- Sorteio de evento no ovo: agora respeita o evento desligado pelo admin.
CREATE OR REPLACE FUNCTION public.buddy_pick_event(_uid uuid, _tier text)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  chance numeric := buddy_event_chance(_tier);
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  pick text;
BEGIN
  IF chance <= 0 OR random() >= chance THEN RETURN NULL; END IF;
  SELECT s.id INTO pick FROM buddy_species s
    LEFT JOIN buddy_owned o ON o.user_id = _uid AND o.species_id = s.id
    LEFT JOIN buddy_event_settings es ON es.event_key = buddy_event_key_of(s.id)
    WHERE s.id = ANY (buddy_event_species(today)) AND COALESCE(o.count, 0) < 3 AND COALESCE(es.enabled, true)
    ORDER BY random() LIMIT 1;
  RETURN pick;
END;
$$;

-- Público: ajustes de apresentação dos 8 eventos e, para quem está logado, o que já resgatou neste ano.
CREATE OR REPLACE FUNCTION public.get_buddy_events()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  RETURN jsonb_build_object(
    'today', to_char(today, 'YYYY-MM-DD'),
    'events', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'key', es.event_key, 'enabled', es.enabled, 'claimFree', es.claim_free,
        'title', es.title, 'message', es.message,
        'claimed', cl.user_id IS NOT NULL, 'claimedSpecies', cl.species_id, 'claimedShiny', COALESCE(cl.shiny, false))
        ORDER BY es.event_key)
      FROM buddy_event_settings es
      LEFT JOIN buddy_event_claims cl ON uid IS NOT NULL AND cl.user_id = uid
        AND cl.event_key = es.event_key AND cl.season_year = extract(year FROM today)::int), '[]'::jsonb)
  );
END;
$$;

-- Resgate sem estudar: só na época, com o evento ligado e no modo resgate; um por conta por ano.
CREATE OR REPLACE FUNCTION public.buddy_event_claim(_event text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  yr integer := extract(year FROM today)::int;
  es buddy_event_settings;
  sp text;
  cl buddy_event_claims;
  inserted integer;
  h jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO es FROM buddy_event_settings WHERE event_key = _event;
  IF NOT FOUND OR NOT es.enabled OR NOT es.claim_free THEN RAISE EXCEPTION 'no_event_claim'; END IF;
  SELECT x INTO sp FROM unnest(buddy_event_species(today)) AS x WHERE buddy_event_key_of(x) = _event LIMIT 1;
  IF sp IS NULL THEN RAISE EXCEPTION 'no_event_claim'; END IF;

  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  INSERT INTO buddy_event_claims (event_key, season_year, user_id) VALUES (_event, yr, uid) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;
  IF inserted = 0 THEN
    SELECT * INTO cl FROM buddy_event_claims WHERE event_key = _event AND season_year = yr AND user_id = uid;
    RETURN jsonb_build_object('hatched', NULL, 'already', true, 'maxed', false,
      'species', cl.species_id, 'shiny', cl.shiny, 'state', buddy_state_json(uid));
  END IF;

  -- Com 3 cópias, buddy_hatch_into só soma o XP da repetida.
  h := buddy_hatch_into(uid, sp, 'estrela', buddy_shiny_chance(uid, false), false);
  UPDATE buddy_event_claims SET species_id = sp, shiny = COALESCE((h ->> 'shiny')::boolean, false)
    WHERE event_key = _event AND season_year = yr AND user_id = uid;
  RETURN jsonb_build_object('hatched', h, 'already', false, 'maxed', false, 'tier', 'estrela',
    'state', buddy_state_json(uid));
END;
$$;

-- ---------- Painel admin (o papel é conferido aqui) ----------
CREATE OR REPLACE FUNCTION public.buddy_event_admin_list()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN jsonb_build_object(
    'today', to_char(today, 'YYYY-MM-DD'),
    'active', to_jsonb(buddy_event_species(today)),
    'events', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'key', es.event_key, 'enabled', es.enabled, 'claimFree', es.claim_free,
        'title', es.title, 'message', es.message,
        'claims', (SELECT count(*) FROM buddy_event_claims c
                   WHERE c.event_key = es.event_key AND c.season_year = extract(year FROM today)::int))
        ORDER BY es.event_key)
      FROM buddy_event_settings es), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.buddy_event_admin_save(_event text, _enabled boolean, _claim_free boolean, _title text, _message text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE buddy_event_settings SET
    enabled = COALESCE(_enabled, enabled),
    claim_free = COALESCE(_claim_free, claim_free),
    title = NULLIF(left(btrim(COALESCE(_title, '')), 120), ''),
    message = NULLIF(left(btrim(COALESCE(_message, '')), 200), ''),
    updated_at = now(),
    updated_by = uid
  WHERE event_key = _event;
  IF NOT FOUND THEN RAISE EXCEPTION 'unknown_event'; END IF;
  RETURN buddy_event_admin_list();
END;
$$;

REVOKE ALL ON FUNCTION public.buddy_event_key_of(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_pick_event(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_buddy_events() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_buddy_events() TO anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_event_claim(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_event_claim(text) TO authenticated;
REVOKE ALL ON FUNCTION public.buddy_event_admin_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_event_admin_list() TO authenticated;
REVOKE ALL ON FUNCTION public.buddy_event_admin_save(text, boolean, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_event_admin_save(text, boolean, boolean, text, text) TO authenticated;
