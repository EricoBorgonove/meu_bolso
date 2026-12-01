-- Cartões de crédito: compras entram na fatura pelo dia de fechamento, e o pagamento debita uma conta.
CREATE TABLE credit_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  limit_amount numeric(14, 2) NOT NULL CHECK (limit_amount > 0),
  closing_day smallint NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
  due_day smallint NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX credit_cards_user_name_idx ON credit_cards (user_id, lower(name));

-- Mês (AAAA-MM) do vencimento da fatura em que cai uma compra feita em "purchase".
-- Compras até o dia de fechamento entram na fatura que fecha no mesmo mês; depois dele, na seguinte.
-- Se o vencimento é num dia menor ou igual ao do fechamento, a fatura vence no mês seguinte ao fechamento.
CREATE FUNCTION card_invoice_month(closing_day int, due_day int, purchase date) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT to_char(
    date_trunc('month', purchase)
    + CASE WHEN extract(day FROM purchase) > least(
        closing_day,
        extract(day FROM date_trunc('month', purchase) + interval '1 month - 1 day')
      ) THEN interval '1 month' ELSE interval '0' END
    + CASE WHEN due_day <= closing_day THEN interval '1 month' ELSE interval '0' END,
    'YYYY-MM')
$$;

-- Um lançamento sai de uma conta ou de um cartão (só despesas). Compras no cartão guardam a fatura.
ALTER TABLE transactions
  ALTER COLUMN account_id DROP NOT NULL,
  ADD COLUMN card_id uuid,
  ADD COLUMN invoice_month text,
  ADD FOREIGN KEY (user_id, card_id) REFERENCES credit_cards (user_id, id) ON DELETE RESTRICT,
  ADD CONSTRAINT transactions_source_check CHECK ((account_id IS NULL) <> (card_id IS NULL)),
  ADD CONSTRAINT transactions_card_expense_check CHECK (card_id IS NULL OR type = 'expense'),
  ADD CONSTRAINT transactions_invoice_check CHECK (
    (card_id IS NULL AND invoice_month IS NULL)
    OR (card_id IS NOT NULL AND invoice_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
  );
CREATE INDEX transactions_user_card_idx ON transactions (user_id, card_id, invoice_month)
  WHERE card_id IS NOT NULL;

CREATE TABLE card_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  card_id uuid NOT NULL,
  account_id uuid NOT NULL,
  invoice_month text NOT NULL CHECK (invoice_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, card_id) REFERENCES credit_cards (user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT
);
CREATE INDEX card_payments_user_card_idx ON card_payments (user_id, card_id, invoice_month);
CREATE INDEX card_payments_user_account_idx ON card_payments (user_id, account_id, date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON credit_cards, card_payments TO meu_bolso_app;
REVOKE ALL ON FUNCTION card_invoice_month(int, int, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION card_invoice_month(int, int, date) TO meu_bolso_app;
