-- Dívidas (empréstimos, financiamentos, acordos). Não entram no saldo total.
CREATE TABLE debts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  creditor text CHECK (length(creditor) <= 60),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  start_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX debts_user_name_idx ON debts (user_id, lower(name));

-- Pagamentos abatem a dívida. Com conta, saem do saldo dela; não contam como despesa.
CREATE TABLE debt_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  debt_id uuid NOT NULL,
  account_id uuid,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, debt_id) REFERENCES debts (user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT
);
CREATE INDEX debt_payments_debt_idx ON debt_payments (user_id, debt_id, date DESC);
CREATE INDEX debt_payments_account_idx ON debt_payments (user_id, account_id) WHERE account_id IS NOT NULL;
CREATE INDEX debt_payments_date_idx ON debt_payments (user_id, date);

GRANT SELECT, INSERT, UPDATE, DELETE ON debts, debt_payments TO meu_bolso_app;
