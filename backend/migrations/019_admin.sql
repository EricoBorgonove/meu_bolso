-- Painel de administração. O administrador não é um usuário do app: as credenciais dele ficam no
-- ambiente da API (ADMIN_EMAIL, ADMIN_PASSWORD_HASH, ADMIN_TOTP_SECRET), e nada aqui permite criar
-- outro administrador.

-- Último acesso de cada conta, para saber quais estão ativas (as sessões são apagadas ao sair).
ALTER TABLE app_users
  ADD COLUMN last_seen_at timestamptz,
  ADD COLUMN blocked_at timestamptz;
UPDATE app_users u SET last_seen_at = (SELECT max(last_seen_at) FROM sessions s WHERE s.user_id = u.id);
CREATE INDEX app_users_last_seen_idx ON app_users (last_seen_at DESC NULLS LAST);
GRANT UPDATE (last_seen_at, blocked_at) ON app_users TO meu_bolso_app;

-- Sessões do administrador, separadas das dos usuários.
CREATE TABLE admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_agent text CHECK (length(user_agent) <= 300),
  ip text CHECK (length(ip) <= 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
GRANT SELECT, INSERT, DELETE ON admin_sessions TO meu_bolso_app;
GRANT UPDATE (last_seen_at) ON admin_sessions TO meu_bolso_app;

-- Último passo do código do autenticador aceito: o mesmo código não serve duas vezes.
CREATE TABLE admin_state (
  id int PRIMARY KEY CHECK (id = 1),
  last_totp_step bigint NOT NULL DEFAULT 0
);
INSERT INTO admin_state (id) VALUES (1);
GRANT SELECT ON admin_state TO meu_bolso_app;
GRANT UPDATE (last_totp_step) ON admin_state TO meu_bolso_app;

-- Registro do que o administrador fez. A API só pode incluir e ler: não altera nem apaga.
CREATE TABLE admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  action text NOT NULL CHECK (length(action) <= 40),
  target_user_id uuid,
  target_email text CHECK (length(target_email) <= 254),
  details text CHECK (length(details) <= 300),
  ip text CHECK (length(ip) <= 64),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_created_idx ON admin_audit (created_at DESC);
CREATE INDEX admin_audit_target_idx ON admin_audit (target_user_id, created_at DESC);
GRANT SELECT, INSERT ON admin_audit TO meu_bolso_app;

-- Tentativas de login do administrador (senha ou código), com limite próprio.
ALTER TABLE auth_attempts DROP CONSTRAINT auth_attempts_kind_check;
ALTER TABLE auth_attempts ADD CONSTRAINT auth_attempts_kind_check
  CHECK (kind IN ('login', 'register', 'mail', 'link', 'admin'));
