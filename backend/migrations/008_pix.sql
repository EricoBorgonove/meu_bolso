-- Pix: forma de pagamento de lançamentos em conta e de recorrências, com favorecido e chave.
ALTER TABLE transactions
  ADD COLUMN method text CHECK (method IN ('pix')),
  ADD CONSTRAINT transactions_method_account_check CHECK (method IS NULL OR account_id IS NOT NULL);

ALTER TABLE recurrences
  ADD COLUMN method text CHECK (method IN ('pix')),
  ADD COLUMN pix_recipient text CHECK (length(btrim(pix_recipient)) BETWEEN 1 AND 80),
  ADD COLUMN pix_key text CHECK (length(pix_key) BETWEEN 1 AND 140),
  ADD CONSTRAINT recurrences_method_account_check CHECK (method IS NULL OR account_id IS NOT NULL),
  ADD CONSTRAINT recurrences_pix_check CHECK (
    (method = 'pix' AND pix_recipient IS NOT NULL)
    OR (method IS NULL AND pix_recipient IS NULL AND pix_key IS NULL)
  );
