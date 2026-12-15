-- Diz se existe conta com o e-mail, sem tocar na recuperação de senha.
-- A função password-reset-code usava generateLink para saber se a conta existe, mas isso marca
-- "recuperação enviada agora" e o login recusa outro envio por 1 minuto (o site mostrava
-- "muitas tentativas" quando caía no e-mail com link). Só a chave de serviço pode chamar.
CREATE OR REPLACE FUNCTION public.auth_email_exists(_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = lower(trim(_email)));
$$;

REVOKE ALL ON FUNCTION public.auth_email_exists(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_email_exists(text) TO service_role;
