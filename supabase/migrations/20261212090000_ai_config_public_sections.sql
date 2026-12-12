-- Leitura pública só das seções de vitrine que o site exibe; o resto fica restrito a administradores.
DROP POLICY IF EXISTS "Anyone can view ai_config" ON public.ai_config;
DROP POLICY IF EXISTS "Public can view presentation ai_config" ON public.ai_config;
DROP POLICY IF EXISTS "Admins can view all ai_config" ON public.ai_config;

CREATE POLICY "Public can view presentation ai_config"
ON public.ai_config FOR SELECT TO anon, authenticated
USING (section IN ('capability', 'footer', 'metric', 'model', 'site', 'site_settings', 'trail_nodes'));

CREATE POLICY "Admins can view all ai_config"
ON public.ai_config FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
