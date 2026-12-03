DROP POLICY IF EXISTS "Anyone can view engine notices" ON public.engine_notices;
CREATE POLICY "Public can view active engine alerts" ON public.engine_notices
FOR SELECT TO anon, authenticated
USING (status <> 'active' OR show_banner = true);
CREATE POLICY "Admins can view all engine notices" ON public.engine_notices
FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));