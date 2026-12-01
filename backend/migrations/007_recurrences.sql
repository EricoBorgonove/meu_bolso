-- Lançamentos recorrentes: a regra gera um lançamento em cada data, à medida que as datas chegam.
CREATE TABLE recurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  account_id uuid,
  card_id uuid,
  category_id uuid,
  description text CHECK (description IS NULL OR length(description) <= 200),
  frequency text NOT NULL CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
  start_date date NOT NULL,
  end_date date CHECK (end_date IS NULL OR end_date >= start_date),
  -- Última data já transformada em lançamento; excluir um lançamento gerado não o recria.
  generated_until date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, card_id) REFERENCES credit_cards (user_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (user_id, category_id) REFERENCES categories (user_id, id) ON DELETE SET NULL (category_id),
  CHECK ((account_id IS NULL) <> (card_id IS NULL)),
  CHECK (card_id IS NULL OR type = 'expense')
);
CREATE INDEX recurrences_user_idx ON recurrences (user_id);

-- Data da n-ésima ocorrência (n = 0 é o início). No mês curto, vale o último dia do mês.
CREATE FUNCTION recurrence_date(start date, frequency text, n int) RETURNS date
LANGUAGE sql IMMUTABLE AS $$
  SELECT (start + CASE frequency
    WHEN 'weekly' THEN make_interval(weeks => n)
    WHEN 'monthly' THEN make_interval(months => n)
    ELSE make_interval(years => n)
  END)::date
$$;

ALTER TABLE transactions
  ADD COLUMN recurrence_id uuid,
  ADD COLUMN recurrence_date date,
  ADD FOREIGN KEY (user_id, recurrence_id) REFERENCES recurrences (user_id, id)
    ON DELETE SET NULL (recurrence_id);
CREATE UNIQUE INDEX transactions_recurrence_idx ON transactions (recurrence_id, recurrence_date)
  WHERE recurrence_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON recurrences TO meu_bolso_app;
REVOKE ALL ON FUNCTION recurrence_date(date, text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION recurrence_date(date, text, int) TO meu_bolso_app;
