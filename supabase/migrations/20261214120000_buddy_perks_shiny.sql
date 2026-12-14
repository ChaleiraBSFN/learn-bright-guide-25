-- Benefícios maiores dos Buddys: a chance de chocar Brilhante cresce com a raridade do companheiro.
-- Mesmos multiplicadores de src/lib/buddyPerks.ts: Raro 1,2x, Épico 1,5x, Lendário 2x, Supremo 3x.
CREATE OR REPLACE FUNCTION public.buddy_shiny_chance(_uid uuid, _pro boolean)
RETURNS numeric LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (CASE WHEN _pro THEN 1.0 / 8 ELSE 1.0 / 15 END)
       * COALESCE((SELECT CASE s.rarity
                            WHEN 'raro' THEN 1.2
                            WHEN 'epico' THEN 1.5
                            WHEN 'lendario' THEN 2
                            WHEN 'supremo' THEN 3
                            ELSE 1 END
                   FROM buddy_profiles p JOIN buddy_species s ON s.id = p.active WHERE p.user_id = _uid), 1);
$$;

REVOKE ALL ON FUNCTION public.buddy_shiny_chance(uuid, boolean) FROM PUBLIC, anon, authenticated;
