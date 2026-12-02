-- Tentativas de login e de cadastro, para limitar ataques de força bruta e cadastros em massa.
-- Guardam só o e-mail tentado, o IP e o resultado; a API apaga as que têm mais de um dia.
CREATE TABLE auth_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('login', 'register')),
  email text NOT NULL,
  ip text NOT NULL,
  succeeded boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_attempts_email_idx ON auth_attempts (email, created_at);
CREATE INDEX auth_attempts_ip_idx ON auth_attempts (ip, kind, created_at);
CREATE INDEX auth_attempts_created_idx ON auth_attempts (created_at);

GRANT SELECT, INSERT, DELETE ON auth_attempts TO meu_bolso_app;
