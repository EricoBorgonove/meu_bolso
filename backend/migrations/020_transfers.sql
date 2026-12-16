-- Transferências entre contas do mesmo usuário. Não são receita nem despesa: tiram o valor de uma
-- conta e põem na outra, então o saldo total não muda.
CREATE TABLE transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  from_account_id uuid NOT NULL,
  to_account_id uuid NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  date date NOT NULL,
  description text CHECK (length(description) <= 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_account_id <> to_account_id),
  FOREIGN KEY (user_id, from_account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, to_account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT
);
CREATE INDEX transfers_user_date_idx ON transfers (user_id, date DESC);
CREATE INDEX transfers_from_idx ON transfers (user_id, from_account_id);
CREATE INDEX transfers_to_idx ON transfers (user_id, to_account_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON transfers TO meu_bolso_app;
