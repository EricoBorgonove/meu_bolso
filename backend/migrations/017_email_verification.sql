-- Verificação de e-mail e recuperação de senha por e-mail.

-- Nulo = e-mail ainda não confirmado. Quem entrou pelo Google já teve o e-mail verificado por ele.
ALTER TABLE app_users ADD COLUMN email_verified_at timestamptz;
UPDATE app_users SET email_verified_at = now() WHERE google_sub IS NOT NULL;
GRANT UPDATE (email_verified_at) ON app_users TO meu_bolso_app;

-- Links enviados por e-mail. Guarda só o hash SHA-256 do token: quem lê o banco não consegue usar
-- o link. Cada token vale uma vez (used_at) e até expires_at.
CREATE TABLE auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('verify_email', 'reset_password')),
  token_hash text NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX auth_tokens_hash_idx ON auth_tokens (token_hash);
CREATE INDEX auth_tokens_user_type_idx ON auth_tokens (user_id, type);

GRANT SELECT, INSERT, DELETE ON auth_tokens TO meu_bolso_app;
GRANT UPDATE (used_at) ON auth_tokens TO meu_bolso_app;

-- Novos tipos de tentativa: pedidos de envio de e-mail (mail) e usos de links recebidos por e-mail (link).
ALTER TABLE auth_attempts DROP CONSTRAINT auth_attempts_kind_check;
ALTER TABLE auth_attempts ADD CONSTRAINT auth_attempts_kind_check
  CHECK (kind IN ('login', 'register', 'mail', 'link'));
