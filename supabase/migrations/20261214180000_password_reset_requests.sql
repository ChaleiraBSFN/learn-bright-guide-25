-- Pedidos de código de recuperação de senha, só para limitar abuso (no máximo 1 por minuto e 5 por hora
-- por e-mail, 20 por hora por IP). Guarda apenas hashes: nem o e-mail nem o IP ficam legíveis.
-- Só a função password-reset-code (chave de serviço) lê e escreve; ninguém do site tem acesso.
CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email_hash text NOT NULL,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_requests_email_idx ON public.password_reset_requests (email_hash, created_at);
CREATE INDEX IF NOT EXISTS password_reset_requests_ip_idx ON public.password_reset_requests (ip_hash, created_at);

ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.password_reset_requests FROM anon, authenticated;
