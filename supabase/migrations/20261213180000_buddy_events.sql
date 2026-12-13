-- Buddys de evento: 8 Buddys da família Evento (Lendários) que só saem chocando na época de cada
-- data especial (horário de Brasília). Mesmas regras de src/lib/buddyEvents.ts.
-- Rodar depois de 20261212150000_buddy_server_mastery.sql e 20261213120000_buddy_gift.sql.
-- O sorteio normal (buddy_pick_species) só percorre as famílias básicas e Constelação, então a família
-- Evento fica fora dele e do presente Surpresa; nada aqui concede créditos, planos ou permissões.

INSERT INTO public.buddy_species (id, family, rarity, weight, pro) VALUES
  ('noelino', 'evento', 'lendario', 1, false),
  ('fogueto', 'evento', 'lendario', 1, false),
  ('confetino', 'evento', 'lendario', 1, false),
  ('bolinho', 'evento', 'lendario', 1, false),
  ('pascoalino', 'evento', 'lendario', 1, false),
  ('caipirito', 'evento', 'lendario', 1, false),
  ('pirulito', 'evento', 'lendario', 1, false),
  ('aboboro', 'evento', 'lendario', 1, false)
ON CONFLICT (id) DO UPDATE SET family = EXCLUDED.family, rarity = EXCLUDED.rarity, weight = EXCLUDED.weight, pro = EXCLUDED.pro;

-- Domingo de Páscoa (gregoriano, algoritmo de Meeus/Jones/Butcher).
CREATE OR REPLACE FUNCTION public.buddy_easter(_y integer)
RETURNS date LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  a int := _y % 19; b int := _y / 100; c int := _y % 100;
  d int; e int; f int; g int; h int; i int; k int; l int; m int; n int;
BEGIN
  d := b / 4; e := b % 4; f := (b + 8) / 25; g := (b - f + 1) / 3;
  h := (19 * a + b - d - g + 15) % 30;
  i := c / 4; k := c % 4;
  l := (32 + 2 * e + 2 * i - h - k) % 7;
  m := (a + 11 * h + 22 * l) / 451;
  n := h + l - 7 * m + 114;
  RETURN make_date(_y, n / 31, n % 31 + 1);
END;
$$;

-- Buddys de evento ativos no dia (épocas inclusivas; duas podem coincidir).
CREATE OR REPLACE FUNCTION public.buddy_event_species(_day date)
RETURNS text[] LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  y int := extract(year FROM _day)::int;
  yy int;
  ea date;
  res text[] := ARRAY[]::text[];
BEGIN
  FOREACH yy IN ARRAY ARRAY[y - 1, y] LOOP
    ea := buddy_easter(yy);
    IF _day BETWEEN make_date(yy, 12, 26) AND make_date(yy + 1, 1, 6) THEN res := array_append(res, 'fogueto'::text); END IF;
    IF _day BETWEEN ea - 50 AND ea - 46 THEN res := array_append(res, 'confetino'::text); END IF;
    IF _day BETWEEN make_date(yy, 3, 22) AND make_date(yy, 3, 28) THEN res := array_append(res, 'bolinho'::text); END IF;
    IF _day BETWEEN ea - 7 AND ea + 1 THEN res := array_append(res, 'pascoalino'::text); END IF;
    IF _day BETWEEN make_date(yy, 6, 1) AND make_date(yy, 6, 30) THEN res := array_append(res, 'caipirito'::text); END IF;
    IF _day BETWEEN make_date(yy, 10, 5) AND make_date(yy, 10, 12) THEN res := array_append(res, 'pirulito'::text); END IF;
    IF _day BETWEEN make_date(yy, 10, 24) AND make_date(yy, 11, 1) THEN res := array_append(res, 'aboboro'::text); END IF;
    IF _day BETWEEN make_date(yy, 12, 1) AND make_date(yy, 12, 25) THEN res := array_append(res, 'noelino'::text); END IF;
  END LOOP;
  RETURN res;
END;
$$;

-- Chance extra por ovo, só na época. O Ovo Supremo continua Supremo.
CREATE OR REPLACE FUNCTION public.buddy_event_chance(_tier text)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _tier WHEN 'pingo' THEN 0.05 WHEN 'broto' THEN 0.08 WHEN 'estrela' THEN 0.12
                    WHEN 'cometa' THEN 0.16 WHEN 'coroa' THEN 0.20 ELSE 0 END;
$$;

-- Sorteio de evento: um Buddy de evento ativo hoje (Brasília) com menos de 3 cópias, ou NULL.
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
    WHERE s.id = ANY (buddy_event_species(today)) AND COALESCE(o.count, 0) < 3
    ORDER BY random() LIMIT 1;
  RETURN pick;
END;
$$;

-- Igual à versão de 20261212150000, com o sorteio de evento antes do sorteio normal.
CREATE OR REPLACE FUNCTION public.buddy_session_finish(_session uuid, _minutes integer, _correct integer, _family text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  s buddy_sessions%ROWTYPE;
  is_pro boolean;
  wall integer;
  session_min integer;
  counted integer;
  new_correct integer;
  act text;
  xp_before integer;
  xp_after integer;
  m_before integer := 0;
  m_after integer := 0;
  gained integer := 0;
  evolved text;
  tier text;
  hatched jsonb;
  pick text;
  maxed boolean := false;
  stage_names text[] := ARRAY['Filhote','Jovem','Mestre'];
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO s FROM buddy_sessions WHERE id = _session AND user_id = uid FOR UPDATE;
  IF NOT FOUND OR NOT s.open THEN
    RETURN jsonb_build_object('error', 'session_closed', 'state', buddy_state_json(uid));
  END IF;
  is_pro := COALESCE(is_buddy(uid), false);
  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;

  wall := floor(extract(epoch FROM now() - s.started_at) / 60)::int + 1; -- 1 min de folga
  session_min := LEAST(GREATEST(COALESCE(_minutes, 0), 0), wall, 600);
  counted := GREATEST(0, LEAST(session_min, 240) - s.credited);
  new_correct := LEAST(GREATEST(COALESCE(_correct, 0) - s.correct_credited, 0), counted);

  UPDATE buddy_profiles SET total_minutes = total_minutes + counted, best_session = GREATEST(best_session, session_min), updated_at = now()
  WHERE user_id = uid RETURNING active INTO act;

  IF counted > 0 AND act IS NOT NULL THEN
    gained := counted + 2 * new_correct;
    UPDATE buddy_owned o SET xp = o.xp + counted, mastery = o.mastery + gained
    WHERE o.user_id = uid AND o.species_id = act
    RETURNING o.xp - counted, o.xp, o.mastery - gained, o.mastery INTO xp_before, xp_after, m_before, m_after;
    IF xp_after IS NOT NULL
       AND (CASE WHEN xp_after >= 300 THEN 2 WHEN xp_after >= 90 THEN 1 ELSE 0 END)
         > (CASE WHEN xp_before >= 300 THEN 2 WHEN xp_before >= 90 THEN 1 ELSE 0 END) THEN
      evolved := stage_names[1 + CASE WHEN xp_after >= 300 THEN 2 ELSE 1 END];
    END IF;
  END IF;

  tier := buddy_tier_for(session_min);
  IF tier IS NOT NULL AND (s.tier IS NULL OR buddy_tier_min(tier) > buddy_tier_min(s.tier)) THEN
    -- Na época de um evento, o ovo pode virar o Buddy desse evento antes do sorteio normal.
    pick := COALESCE(buddy_pick_event(uid, tier), buddy_pick_species(uid, _family, tier, is_pro));
    IF pick IS NOT NULL THEN
      hatched := buddy_hatch_into(uid, pick, tier, buddy_shiny_chance(uid, is_pro), true);
    ELSIF act IS NOT NULL THEN
      maxed := true;
      UPDATE buddy_owned SET xp = xp + 50 WHERE user_id = uid AND species_id = act;
    END IF;
    s.tier := tier;
  END IF;

  UPDATE buddy_sessions SET credited = credited + counted, correct_credited = correct_credited + new_correct,
    tier = s.tier, last_at = now() WHERE id = s.id;

  RETURN jsonb_build_object(
    'counted', counted,
    'sessionMinutes', session_min,
    'tier', CASE WHEN hatched IS NOT NULL THEN tier END,
    'hatched', hatched,
    'maxed', maxed,
    'evolved', CASE WHEN evolved IS NOT NULL THEN jsonb_build_object('species', act, 'stage', evolved) END,
    'mastery', CASE WHEN gained > 0 THEN jsonb_build_object('species', act, 'before', m_before, 'after', m_after, 'gained', gained) END,
    'state', buddy_state_json(uid)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.buddy_easter(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_event_species(date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_event_chance(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_pick_event(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_session_finish(uuid, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buddy_session_finish(uuid, integer, integer, text) TO authenticated;
