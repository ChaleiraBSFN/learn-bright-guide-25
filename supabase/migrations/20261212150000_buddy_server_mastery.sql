-- Buddys no servidor: coleção por conta, sessões cronometradas pelo servidor,
-- ovos sorteados aqui, trilha de maestria e rankings públicos (só nome + números).
-- A coleção nunca concede créditos, planos ou permissões; Pro vem de public.is_buddy.

-- ---------- Catálogo ----------
CREATE TABLE IF NOT EXISTS public.buddy_species (
  id text PRIMARY KEY,
  family text NOT NULL,
  rarity text NOT NULL CHECK (rarity IN ('comum','raro','epico','lendario','supremo')),
  weight numeric NOT NULL DEFAULT 1 CHECK (weight > 0),
  pro boolean NOT NULL DEFAULT false
);
ALTER TABLE public.buddy_species ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Buddy species are readable" ON public.buddy_species;
CREATE POLICY "Buddy species are readable" ON public.buddy_species FOR SELECT USING (true);

INSERT INTO public.buddy_species (id, family, rarity, weight, pro) VALUES
  ('calculino', 'cristal', 'comum', 1, false),
  ('atomito', 'cristal', 'comum', 1, false),
  ('bitbit', 'cristal', 'comum', 1, false),
  ('prismo', 'cristal', 'raro', 1, false),
  ('newtito', 'cristal', 'raro', 1, false),
  ('quasar', 'cristal', 'epico', 0.7, false),
  ('infinix', 'cristal', 'lendario', 0.4, false),
  ('brotinho', 'folha', 'comum', 1, false),
  ('fungui', 'folha', 'comum', 1, false),
  ('goti', 'folha', 'comum', 1, false),
  ('bussolo', 'folha', 'raro', 1, false),
  ('vulcanito', 'folha', 'raro', 1, false),
  ('aurora', 'folha', 'epico', 1, false),
  ('gaia', 'folha', 'lendario', 0.5, false),
  ('rolinho', 'pergaminho', 'comum', 1, false),
  ('corujito', 'pergaminho', 'comum', 1, false),
  ('faraozinho', 'pergaminho', 'raro', 1, false),
  ('pensador', 'pergaminho', 'raro', 1, false),
  ('cavaleiro', 'pergaminho', 'epico', 1, false),
  ('cronos', 'pergaminho', 'lendario', 0.5, false),
  ('penito', 'tinta', 'comum', 1, false),
  ('letrinha', 'tinta', 'comum', 1, false),
  ('balaozinho', 'tinta', 'raro', 1, false),
  ('poeta', 'tinta', 'epico', 1, false),
  ('lexicon', 'tinta', 'lendario', 0.5, false),
  ('nebulinha', 'constelacao', 'raro', 1, true),
  ('cometa', 'constelacao', 'raro', 1, true),
  ('lunar', 'constelacao', 'epico', 1, true),
  ('solar', 'constelacao', 'epico', 1, true),
  ('galaxio', 'constelacao', 'lendario', 0.4, true),
  ('dourado', 'constelacao', 'lendario', 0.15, true),
  ('fenix', 'constelacao', 'lendario', 0.3, true),
  ('geometrix', 'cristal', 'comum', 1, false),
  ('robozinho', 'cristal', 'raro', 1, false),
  ('petalinha', 'folha', 'comum', 1, false),
  ('abelhudo', 'folha', 'raro', 1, false),
  ('formando', 'pergaminho', 'comum', 1, false),
  ('viajante', 'pergaminho', 'raro', 1, false),
  ('ecozinho', 'tinta', 'comum', 1, false),
  ('rimador', 'tinta', 'raro', 1, false),
  ('omega', 'cristal', 'supremo', 0.8, false),
  ('yggdra', 'folha', 'supremo', 1, false),
  ('imperador', 'pergaminho', 'supremo', 1, false),
  ('musa', 'tinta', 'supremo', 0.8, false),
  ('cosmo', 'constelacao', 'supremo', 0.25, true)
ON CONFLICT (id) DO UPDATE SET family = EXCLUDED.family, rarity = EXCLUDED.rarity, weight = EXCLUDED.weight, pro = EXCLUDED.pro;

-- ---------- Coleção ----------
CREATE TABLE IF NOT EXISTS public.buddy_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  active text REFERENCES public.buddy_species(id),
  hatched integer NOT NULL DEFAULT 0,
  total_minutes integer NOT NULL DEFAULT 0,
  best_session integer NOT NULL DEFAULT 0,
  by_tier jsonb NOT NULL DEFAULT '{}'::jsonb,
  imported_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.buddy_owned (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  species_id text NOT NULL REFERENCES public.buddy_species(id),
  xp integer NOT NULL DEFAULT 0,
  count integer NOT NULL DEFAULT 1 CHECK (count BETWEEN 1 AND 3),
  ranked integer NOT NULL DEFAULT 0,        -- cópias chocadas no servidor (contam no ranking)
  shiny integer NOT NULL DEFAULT 0,
  ranked_shiny integer NOT NULL DEFAULT 0,
  use_shiny boolean NOT NULL DEFAULT false,
  mastery integer NOT NULL DEFAULT 0,
  hatched_at timestamptz NOT NULL DEFAULT now(),
  last_hatched_at timestamptz NOT NULL DEFAULT now(), -- última vez que saiu do ovo (evita repetir em seguida)
  PRIMARY KEY (user_id, species_id)
);
ALTER TABLE public.buddy_owned ADD COLUMN IF NOT EXISTS last_hatched_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS public.buddy_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz,
  credited integer NOT NULL DEFAULT 0,
  correct_credited integer NOT NULL DEFAULT 0,
  tier text,
  open boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS buddy_sessions_user_idx ON public.buddy_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS buddy_owned_ranked_idx ON public.buddy_owned (user_id) WHERE ranked > 0 OR mastery > 0;

ALTER TABLE public.buddy_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_owned ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Own buddy profile" ON public.buddy_profiles;
CREATE POLICY "Own buddy profile" ON public.buddy_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own buddys" ON public.buddy_owned;
CREATE POLICY "Own buddys" ON public.buddy_owned FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Own buddy sessions" ON public.buddy_sessions;
CREATE POLICY "Own buddy sessions" ON public.buddy_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
-- Sem políticas de escrita: tudo passa pelas funções abaixo.

-- ---------- Regras (mesmas do app) ----------
CREATE OR REPLACE FUNCTION public.buddy_rarity_idx(_r text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _r WHEN 'comum' THEN 0 WHEN 'raro' THEN 1 WHEN 'epico' THEN 2 WHEN 'lendario' THEN 3 WHEN 'supremo' THEN 4 END;
$$;
CREATE OR REPLACE FUNCTION public.buddy_tier_min(_t text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _t WHEN 'pingo' THEN 10 WHEN 'broto' THEN 15 WHEN 'estrela' THEN 25 WHEN 'cometa' THEN 45 WHEN 'coroa' THEN 60 WHEN 'supremo' THEN 120 END;
$$;
CREATE OR REPLACE FUNCTION public.buddy_tier_for(_minutes integer) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN _minutes >= 120 THEN 'supremo' WHEN _minutes >= 60 THEN 'coroa' WHEN _minutes >= 45 THEN 'cometa'
              WHEN _minutes >= 25 THEN 'estrela' WHEN _minutes >= 15 THEN 'broto' WHEN _minutes >= 10 THEN 'pingo' END;
$$;
CREATE OR REPLACE FUNCTION public.buddy_tier_odds(_t text) RETURNS TABLE(rarity text, pct numeric) LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT v.r, v.p FROM (VALUES
    ('pingo','comum',100),
    ('broto','comum',65), ('broto','raro',35),
    ('estrela','comum',30), ('estrela','raro',55), ('estrela','epico',15),
    ('cometa','raro',47), ('cometa','epico',45), ('cometa','lendario',8),
    ('coroa','epico',70), ('coroa','lendario',30),
    ('supremo','supremo',100)
  ) AS v(t, r, p) WHERE v.t = _t;
$$;
CREATE OR REPLACE FUNCTION public.buddy_xp_dup(_r text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _r WHEN 'comum' THEN 20 WHEN 'raro' THEN 35 WHEN 'epico' THEN 60 WHEN 'lendario' THEN 100 ELSE 200 END;
$$;
CREATE OR REPLACE FUNCTION public.buddy_mastery_total(_r text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _r WHEN 'comum' THEN 600 WHEN 'raro' THEN 900 WHEN 'epico' THEN 1400 WHEN 'lendario' THEN 2000 ELSE 2400 END;
$$;
CREATE OR REPLACE FUNCTION public.buddy_rare_points(_r text) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE _r WHEN 'comum' THEN 1 WHEN 'raro' THEN 3 WHEN 'epico' THEN 8 WHEN 'lendario' THEN 20 ELSE 50 END;
$$;

-- Sorteia a espécie: família da matéria, chance do ovo, Pro sobe raridade, raríssimos "escapam",
-- limite de 3 cópias. Retorna NULL quando tudo daquele ovo já está completo.
CREATE OR REPLACE FUNCTION public.buddy_pick_species(_uid uuid, _family text, _tier text, _pro boolean)
RETURNS text LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  base text[] := ARRAY['cristal','folha','pergaminho','tinta'];
  fam text;
  fams text[];
  rar text := 'comum';
  want integer;
  r numeric;
  rec record;
  floor_idx integer;
  below integer := 99;
  escaped text;
  rr text;
  fm text;
  pick text;
  w numeric;
  recent text[];
BEGIN
  -- Os 2 últimos Buddys chocados só voltam se não houver outra opção; repetidos pesam menos.
  recent := ARRAY(SELECT species_id FROM buddy_owned WHERE user_id = _uid ORDER BY last_hatched_at DESC LIMIT 2);
  fam := CASE WHEN _family = ANY (base) THEN _family ELSE base[1 + floor(random() * 4)::int] END;
  IF _pro AND buddy_tier_min(_tier) >= 25 AND random() < 0.3 THEN fam := 'constelacao'; END IF;

  r := random() * 100;
  FOR rec IN SELECT o.rarity, o.pct FROM buddy_tier_odds(_tier) o ORDER BY buddy_rarity_idx(o.rarity) LOOP
    IF r < rec.pct THEN rar := rec.rarity; EXIT; END IF;
    r := r - rec.pct;
  END LOOP;
  IF _pro AND rar NOT IN ('supremo','lendario') AND random() < 0.25 THEN
    rar := (ARRAY['comum','raro','epico','lendario'])[buddy_rarity_idx(rar) + 2];
  END IF;
  want := buddy_rarity_idx(rar);
  SELECT min(buddy_rarity_idx(o.rarity)) INTO floor_idx FROM buddy_tier_odds(_tier) o;

  fams := ARRAY[fam] || ARRAY(SELECT x FROM unnest(base) x WHERE x <> fam);
  IF _pro AND fam <> 'constelacao' THEN fams := fams || ARRAY['constelacao']; END IF;

  IF rar = 'supremo' THEN
    SELECT s.id INTO pick FROM buddy_species s
      LEFT JOIN buddy_owned o ON o.user_id = _uid AND o.species_id = s.id
      WHERE s.rarity = 'supremo' AND (NOT s.pro OR _pro) AND COALESCE(o.count, 0) < 3
      ORDER BY (s.id = ANY (recent)), -ln(1 - random()) * (1 + 2 * COALESCE(o.count, 0)) / s.weight LIMIT 1;
    IF pick IS NOT NULL THEN RETURN pick; END IF;
  END IF;

  FOR rr IN SELECT x FROM unnest(ARRAY['comum','raro','epico','lendario','supremo']) x
            ORDER BY abs(buddy_rarity_idx(x) - want), buddy_rarity_idx(x) LOOP
    CONTINUE WHEN rr = 'supremo' AND rar <> 'supremo';
    CONTINUE WHEN buddy_rarity_idx(rr) >= below;
    FOREACH fm IN ARRAY fams LOOP
      pick := NULL;
      SELECT s.id, s.weight INTO pick, w FROM buddy_species s
        LEFT JOIN buddy_owned o ON o.user_id = _uid AND o.species_id = s.id
        WHERE s.family = fm AND s.rarity = rr AND (NOT s.pro OR _pro) AND COALESCE(o.count, 0) < 3
        ORDER BY (s.id = ANY (recent)), -ln(1 - random()) * (1 + 2 * COALESCE(o.count, 0)) / s.weight LIMIT 1;
      -- Se só sobrou um dos recentes nesta família, tenta a próxima família antes de repetir.
      IF pick = ANY (recent) AND fm <> fams[array_length(fams, 1)] THEN
        escaped := COALESCE(escaped, pick);
        CONTINUE;
      END IF;
      CONTINUE WHEN pick IS NULL;
      IF rr = 'supremo' OR buddy_rarity_idx(rr) <= floor_idx OR random() < w THEN RETURN pick; END IF;
      escaped := COALESCE(escaped, pick);
      below := buddy_rarity_idx(rr);
      EXIT;
    END LOOP;
  END LOOP;
  RETURN escaped;
END;
$$;

-- Coloca o Buddy na coleção (respeita 3 cópias) e devolve o resultado para o app.
CREATE OR REPLACE FUNCTION public.buddy_hatch_into(_uid uuid, _sp text, _tier text, _shiny_chance numeric, _ranked boolean)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  is_shiny boolean := random() < _shiny_chance;
  had boolean;
  copies integer;
  rar text;
BEGIN
  SELECT rarity INTO rar FROM buddy_species WHERE id = _sp;
  SELECT true INTO had FROM buddy_owned WHERE user_id = _uid AND species_id = _sp FOR UPDATE;
  IF had THEN
    UPDATE buddy_owned SET
      count = LEAST(3, count + 1),
      xp = xp + buddy_xp_dup(rar),
      shiny = shiny + CASE WHEN is_shiny THEN 1 ELSE 0 END,
      use_shiny = use_shiny OR is_shiny,
      ranked = ranked + CASE WHEN _ranked THEN 1 ELSE 0 END,
      ranked_shiny = ranked_shiny + CASE WHEN _ranked AND is_shiny THEN 1 ELSE 0 END,
      last_hatched_at = clock_timestamp()
    WHERE user_id = _uid AND species_id = _sp
    RETURNING count INTO copies;
  ELSE
    INSERT INTO buddy_owned (user_id, species_id, shiny, use_shiny, ranked, ranked_shiny, last_hatched_at)
    VALUES (_uid, _sp, CASE WHEN is_shiny THEN 1 ELSE 0 END, is_shiny,
            CASE WHEN _ranked THEN 1 ELSE 0 END, CASE WHEN _ranked AND is_shiny THEN 1 ELSE 0 END, clock_timestamp());
    copies := 1;
  END IF;
  UPDATE buddy_profiles SET
    active = COALESCE(active, _sp),
    hatched = hatched + 1,
    by_tier = CASE WHEN _tier IS NULL THEN by_tier
                   ELSE jsonb_set(by_tier, ARRAY[_tier], to_jsonb(COALESCE((by_tier ->> _tier)::int, 0) + 1)) END,
    updated_at = now()
  WHERE user_id = _uid;
  RETURN jsonb_build_object('species', _sp, 'isNew', NOT COALESCE(had, false), 'shiny', is_shiny, 'copies', copies);
END;
$$;

-- Chance de Brilhante: 1/8 no Pro, 1/15 no Free, ×1,5 (lendário) ou ×2 (supremo) pelo companheiro.
CREATE OR REPLACE FUNCTION public.buddy_shiny_chance(_uid uuid, _pro boolean)
RETURNS numeric LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (CASE WHEN _pro THEN 1.0 / 8 ELSE 1.0 / 15 END)
       * COALESCE((SELECT CASE s.rarity WHEN 'lendario' THEN 1.5 WHEN 'supremo' THEN 2 ELSE 1 END
                   FROM buddy_profiles p JOIN buddy_species s ON s.id = p.active WHERE p.user_id = _uid), 1);
$$;

CREATE OR REPLACE FUNCTION public.buddy_state_json(_uid uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'profile', (SELECT to_jsonb(p) - 'user_id' FROM buddy_profiles p WHERE p.user_id = _uid),
    'owned', COALESCE((SELECT jsonb_agg(to_jsonb(o) - 'user_id') FROM buddy_owned o WHERE o.user_id = _uid), '[]'::jsonb)
  );
$$;

-- ---------- Funções chamadas pelo app ----------
CREATE OR REPLACE FUNCTION public.get_my_buddys()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  RETURN buddy_state_json(uid);
END;
$$;

CREATE OR REPLACE FUNCTION public.buddy_session_start()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); sid uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  -- Só a sessão mais recente vale: abrir outra (outra aba) encerra as anteriores.
  UPDATE buddy_sessions SET open = false WHERE user_id = uid AND open;
  DELETE FROM buddy_sessions WHERE user_id = uid AND started_at < now() - interval '30 days';
  INSERT INTO buddy_sessions (user_id) VALUES (uid) RETURNING id INTO sid;
  RETURN sid;
END;
$$;

-- Entrega minutos e acertos da sessão. Pode ser chamada de novo ao estender a sessão:
-- só conta o que é novo, limitado ao tempo real desde o início, e só choca de novo se subir de ovo.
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
    pick := buddy_pick_species(uid, _family, tier, is_pro);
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

CREATE OR REPLACE FUNCTION public.buddy_set_active(_species text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF EXISTS (SELECT 1 FROM buddy_owned WHERE user_id = uid AND species_id = _species) THEN
    UPDATE buddy_profiles SET active = _species, updated_at = now() WHERE user_id = uid;
  END IF;
  RETURN buddy_state_json(uid);
END;
$$;

CREATE OR REPLACE FUNCTION public.buddy_set_shiny(_species text, _on boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  UPDATE buddy_owned SET use_shiny = COALESCE(_on, false) WHERE user_id = uid AND species_id = _species AND shiny > 0;
  RETURN buddy_state_json(uid);
END;
$$;

-- Painel admin: choca na própria coleção, sem contar no ranking.
CREATE OR REPLACE FUNCTION public.buddy_admin_hatch(_tier text, _species text, _shiny boolean, _family text, _pro boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); pick text; t text;
BEGIN
  IF uid IS NULL OR NOT has_role(uid, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  t := CASE WHEN buddy_tier_min(_tier) IS NULL THEN 'pingo' ELSE _tier END;
  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  IF _species IS NOT NULL THEN
    SELECT s.id INTO pick FROM buddy_species s LEFT JOIN buddy_owned o ON o.user_id = uid AND o.species_id = s.id
      WHERE s.id = _species AND COALESCE(o.count, 0) < 3;
  ELSE
    pick := buddy_pick_species(uid, _family, t, COALESCE(_pro, false));
  END IF;
  IF pick IS NULL THEN
    RETURN jsonb_build_object('maxed', true, 'state', buddy_state_json(uid));
  END IF;
  RETURN jsonb_build_object(
    'tier', t,
    'hatched', buddy_hatch_into(uid, pick, t, CASE WHEN _shiny THEN 1.01 ELSE buddy_shiny_chance(uid, COALESCE(_pro, false)) END, false),
    'state', buddy_state_json(uid));
END;
$$;

-- Traz, uma única vez, a coleção que estava só no aparelho. Esses Buddys não pontuam no ranking.
CREATE OR REPLACE FUNCTION public.buddy_import_local(_owned jsonb, _active text, _stats jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); is_pro boolean; item record; n integer := 0;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  INSERT INTO buddy_profiles (user_id) VALUES (uid) ON CONFLICT DO NOTHING;
  IF (SELECT imported_at FROM buddy_profiles WHERE user_id = uid) IS NOT NULL THEN
    RETURN buddy_state_json(uid);
  END IF;
  is_pro := COALESCE(is_buddy(uid), false);
  IF jsonb_typeof(_owned) = 'object' THEN
    FOR item IN SELECT key, value FROM jsonb_each(_owned) LIMIT 60 LOOP
      CONTINUE WHEN NOT EXISTS (SELECT 1 FROM buddy_species s WHERE s.id = item.key AND (NOT s.pro OR is_pro));
      INSERT INTO buddy_owned (user_id, species_id, xp, count, shiny, use_shiny)
      VALUES (uid, item.key,
        LEAST(GREATEST(COALESCE((item.value ->> 'xp')::numeric, 0), 0), 2000)::int,
        LEAST(GREATEST(COALESCE((item.value ->> 'count')::numeric, 1), 1), 3)::int,
        LEAST(GREATEST(COALESCE((item.value ->> 'shiny')::numeric, 0), 0), 3)::int,
        COALESCE((item.value ->> 'useShiny')::boolean, false) AND COALESCE((item.value ->> 'shiny')::numeric, 0) > 0)
      ON CONFLICT (user_id, species_id) DO NOTHING;
      n := n + 1;
    END LOOP;
  END IF;
  UPDATE buddy_profiles SET
    imported_at = now(),
    active = COALESCE(active, (SELECT species_id FROM buddy_owned WHERE user_id = uid AND species_id = _active)),
    hatched = hatched + LEAST(GREATEST(COALESCE((_stats ->> 'hatched')::numeric, 0), 0), 500)::int,
    total_minutes = total_minutes + LEAST(GREATEST(COALESCE((_stats ->> 'totalMinutes')::numeric, 0), 0), 20000)::int,
    best_session = GREATEST(best_session, LEAST(GREATEST(COALESCE((_stats ->> 'bestSession')::numeric, 0), 0), 600)::int),
    updated_at = now()
  WHERE user_id = uid;
  UPDATE buddy_profiles SET active = (SELECT species_id FROM buddy_owned WHERE user_id = uid ORDER BY hatched_at LIMIT 1)
  WHERE user_id = uid AND active IS NULL;
  RETURN buddy_state_json(uid);
END;
$$;

-- ---------- Rankings públicos (só nome público e números) ----------
CREATE OR REPLACE FUNCTION public.get_buddy_rare_ranking(_limit integer DEFAULT 100)
RETURNS TABLE(user_id uuid, display_name text, score integer, distinct_count integer, best_species text, best_shiny boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.user_id,
         COALESCE(NULLIF(p.display_name, ''), 'Estudante'),
         SUM(buddy_rare_points(s.rarity) * (o.ranked + o.ranked_shiny))::int,
         COUNT(*)::int,
         (array_agg(o.species_id ORDER BY buddy_rare_points(s.rarity) DESC, o.ranked_shiny DESC, o.hatched_at))[1],
         (array_agg(o.ranked_shiny > 0 ORDER BY buddy_rare_points(s.rarity) DESC, o.ranked_shiny DESC, o.hatched_at))[1]
  FROM buddy_owned o
  JOIN buddy_species s ON s.id = o.species_id
  LEFT JOIN profiles p ON p.user_id = o.user_id
  WHERE o.ranked > 0
  GROUP BY o.user_id, p.display_name
  ORDER BY 3 DESC, 4 DESC, 2 ASC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 100), 100));
$$;

CREATE OR REPLACE FUNCTION public.get_buddy_mastery_ranking(_limit integer DEFAULT 100)
RETURNS TABLE(user_id uuid, display_name text, mastered integer, points integer, best_species text, best_mastery integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT o.user_id,
         COALESCE(NULLIF(p.display_name, ''), 'Estudante'),
         COUNT(*) FILTER (WHERE o.mastery >= buddy_mastery_total(s.rarity))::int,
         SUM(LEAST(o.mastery, buddy_mastery_total(s.rarity)))::int,
         (array_agg(o.species_id ORDER BY LEAST(o.mastery::numeric / buddy_mastery_total(s.rarity), 1) DESC, o.mastery DESC))[1],
         (array_agg(o.mastery ORDER BY LEAST(o.mastery::numeric / buddy_mastery_total(s.rarity), 1) DESC, o.mastery DESC))[1]
  FROM buddy_owned o
  JOIN buddy_species s ON s.id = o.species_id
  LEFT JOIN profiles p ON p.user_id = o.user_id
  WHERE o.mastery > 0
  GROUP BY o.user_id, p.display_name
  ORDER BY 3 DESC, 4 DESC, 2 ASC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 100), 100));
$$;

-- ---------- Permissões ----------
REVOKE ALL ON FUNCTION public.buddy_pick_species(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_hatch_into(uuid, text, text, numeric, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_shiny_chance(uuid, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.buddy_state_json(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_buddys() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buddy_session_start() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buddy_session_finish(uuid, integer, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buddy_set_active(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buddy_set_shiny(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buddy_admin_hatch(text, text, boolean, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buddy_import_local(jsonb, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_buddys() TO authenticated;
GRANT EXECUTE ON FUNCTION public.buddy_session_start() TO authenticated;
GRANT EXECUTE ON FUNCTION public.buddy_session_finish(uuid, integer, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buddy_set_active(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buddy_set_shiny(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buddy_admin_hatch(text, text, boolean, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buddy_import_local(jsonb, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_buddy_rare_ranking(integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_buddy_mastery_ranking(integer) TO anon, authenticated;
