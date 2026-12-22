-- Calendário de provas e lembretes de estudo (só em dias de semana).
-- Cada conta vê e altera apenas as próprias provas; as chaves de envio e o registro do que já foi
-- avisado ficam em tabelas que só o servidor lê.

CREATE TABLE IF NOT EXISTS public.exam_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 80),
  topics text NOT NULL DEFAULT '' CHECK (char_length(topics) <= 300),
  exam_date date NOT NULL,
  exam_time time,
  kind text NOT NULL DEFAULT 'exam' CHECK (kind IN ('exam', 'assignment', 'mock', 'oral')),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  lead_days smallint NOT NULL DEFAULT 5 CHECK (lead_days BETWEEN 1 AND 10),
  done_days date[] NOT NULL DEFAULT '{}' CHECK (cardinality(done_days) <= 30),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exam_events_user_date_idx ON public.exam_events (user_id, exam_date);

ALTER TABLE public.exam_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exam_events FROM anon, authenticated;
GRANT SELECT, DELETE ON public.exam_events TO authenticated;
GRANT INSERT (subject, topics, exam_date, exam_time, kind, notes, lead_days, done_days) ON public.exam_events TO authenticated;
GRANT UPDATE (subject, topics, exam_date, exam_time, kind, notes, lead_days, done_days) ON public.exam_events TO authenticated;
GRANT ALL ON public.exam_events TO service_role;

DROP POLICY IF EXISTS "Cada conta cuida das próprias provas" ON public.exam_events;
CREATE POLICY "Cada conta cuida das próprias provas" ON public.exam_events
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.exam_events_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.exam_events WHERE user_id = NEW.user_id) >= 100 THEN
    RAISE EXCEPTION 'exam_limit' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.exam_events_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS exam_events_limit ON public.exam_events;
CREATE TRIGGER exam_events_limit BEFORE INSERT ON public.exam_events
  FOR EACH ROW EXECUTE FUNCTION public.exam_events_limit();

-- Preferências dos lembretes: hora local, fuso e idioma da mensagem.
CREATE TABLE IF NOT EXISTS public.exam_reminder_prefs (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  hour smallint NOT NULL DEFAULT 18 CHECK (hour BETWEEN 6 AND 21),
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo' CHECK (char_length(timezone) <= 64),
  lang text NOT NULL DEFAULT 'pt-BR' CHECK (char_length(lang) <= 10)
);
ALTER TABLE public.exam_reminder_prefs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exam_reminder_prefs FROM anon, authenticated;
GRANT SELECT ON public.exam_reminder_prefs TO authenticated;
GRANT INSERT (user_id, enabled, hour, timezone, lang) ON public.exam_reminder_prefs TO authenticated;
GRANT UPDATE (user_id, enabled, hour, timezone, lang) ON public.exam_reminder_prefs TO authenticated;
GRANT ALL ON public.exam_reminder_prefs TO service_role;
DROP POLICY IF EXISTS "Cada conta cuida dos próprios lembretes" ON public.exam_reminder_prefs;
CREATE POLICY "Cada conta cuida dos próprios lembretes" ON public.exam_reminder_prefs
  FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Aparelhos que recebem os avisos. Gravados só pela função abaixo.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint text PRIMARY KEY CHECK (endpoint LIKE 'https://%' AND char_length(endpoint) <= 1000),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  p256dh text NOT NULL CHECK (char_length(p256dh) BETWEEN 80 AND 100),
  auth text NOT NULL CHECK (char_length(auth) BETWEEN 16 AND 40),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON public.push_subscriptions (user_id);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;

-- Um aparelho pertence à última conta que ligou os lembretes nele; cada conta guarda até 10 aparelhos.
CREATE OR REPLACE FUNCTION public.save_push_subscription(_endpoint text, _p256dh text, _auth text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.push_subscriptions (endpoint, user_id, p256dh, auth) VALUES (_endpoint, uid, _p256dh, _auth)
  ON CONFLICT (endpoint) DO UPDATE SET user_id = uid, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, created_at = now();
  DELETE FROM public.push_subscriptions WHERE user_id = uid AND endpoint NOT IN (
    SELECT endpoint FROM public.push_subscriptions WHERE user_id = uid ORDER BY created_at DESC LIMIT 10
  );
END;
$$;
CREATE OR REPLACE FUNCTION public.delete_push_subscription(_endpoint text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.push_subscriptions WHERE endpoint = _endpoint AND user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.save_push_subscription(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_push_subscription(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(text) TO authenticated;

-- Um aviso por conta por dia.
CREATE TABLE IF NOT EXISTS public.exam_reminder_log (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day date NOT NULL,
  PRIMARY KEY (user_id, day)
);
ALTER TABLE public.exam_reminder_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exam_reminder_log FROM anon, authenticated;
GRANT ALL ON public.exam_reminder_log TO service_role;

-- Chaves de envio: criadas pelo próprio servidor, nunca expostas ao site.
CREATE TABLE IF NOT EXISTS public.exam_reminder_keys (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  cron_token text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  vapid_public text,
  vapid_private jsonb
);
ALTER TABLE public.exam_reminder_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exam_reminder_keys FROM anon, authenticated;
GRANT ALL ON public.exam_reminder_keys TO service_role;
INSERT INTO public.exam_reminder_keys (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

-- De hora em hora o servidor confere quem está na hora local escolhida. O fim de semana é
-- descartado pela função, no fuso de cada aluno.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'exam-reminders';
SELECT cron.schedule('exam-reminders', '5 * * * *', $cron$
  SELECT net.http_post(
    url := 'https://vtyzdwmajcemmtmjjssv.supabase.co/functions/v1/exam-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-token', (SELECT cron_token FROM public.exam_reminder_keys)),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 30000
  );
$cron$);
