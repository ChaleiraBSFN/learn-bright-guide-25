-- Avaliações ("isso ajudou?") e avisos de erro dos conteúdos gerados pela IA.
-- Quem tem conta grava só em nome próprio; só administradores leem e marcam como resolvido.
-- Limite: 40 envios por conta a cada 24 horas (evita enxurrada de avisos).
CREATE TABLE IF NOT EXISTS public.content_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL CHECK (kind IN ('rating', 'report')),
  tool text NOT NULL CHECK (tool IN ('study', 'exercises', 'plan')),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 200),
  helpful boolean,
  category text CHECK (category IN ('wrong', 'confusing', 'incomplete', 'other')),
  message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_feedback_shape CHECK (
    (kind = 'rating' AND helpful IS NOT NULL AND category IS NULL AND message = '')
    OR (kind = 'report' AND category IS NOT NULL AND helpful IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS content_feedback_created_idx ON public.content_feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS content_feedback_user_idx ON public.content_feedback (user_id, created_at DESC);

ALTER TABLE public.content_feedback ENABLE ROW LEVEL SECURITY;

-- Visitantes não gravam nada; contas só inserem e o admin só muda o status.
REVOKE ALL ON public.content_feedback FROM anon, authenticated;
GRANT INSERT (kind, tool, topic, helpful, category, message) ON public.content_feedback TO authenticated;
GRANT SELECT ON public.content_feedback TO authenticated;
GRANT UPDATE (status) ON public.content_feedback TO authenticated;

DROP POLICY IF EXISTS "Contas enviam o próprio feedback" ON public.content_feedback;
CREATE POLICY "Contas enviam o próprio feedback" ON public.content_feedback
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'open');

DROP POLICY IF EXISTS "Admin lê o feedback" ON public.content_feedback;
CREATE POLICY "Admin lê o feedback" ON public.content_feedback
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admin resolve avisos" ON public.content_feedback;
CREATE POLICY "Admin resolve avisos" ON public.content_feedback
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.content_feedback_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (
    SELECT count(*) FROM public.content_feedback
    WHERE user_id = NEW.user_id AND created_at > now() - interval '24 hours'
  ) >= 40 THEN
    RAISE EXCEPTION 'feedback_limit' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.content_feedback_limit() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS content_feedback_limit ON public.content_feedback;
CREATE TRIGGER content_feedback_limit
  BEFORE INSERT ON public.content_feedback
  FOR EACH ROW EXECUTE FUNCTION public.content_feedback_limit();
