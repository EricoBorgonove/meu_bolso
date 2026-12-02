-- Sessões abertas. O cookie leva o id da sessão (claim sid do JWT) e a API confere a linha a cada
-- requisição: apagar a linha encerra a sessão na hora. Tokens antigos, sem sid, deixam de valer.
CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  user_agent text CHECK (length(user_agent) <= 300),
  ip text CHECK (length(ip) <= 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id, last_seen_at DESC);

GRANT SELECT, INSERT, DELETE ON sessions TO meu_bolso_app;
GRANT UPDATE (last_seen_at) ON sessions TO meu_bolso_app;
