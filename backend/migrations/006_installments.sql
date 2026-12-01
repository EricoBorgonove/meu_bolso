-- Compra parcelada: cada parcela é um lançamento do mesmo grupo, um mês depois do outro.
ALTER TABLE transactions
  ADD COLUMN installment_group uuid,
  ADD COLUMN installment_number smallint,
  ADD COLUMN installment_count smallint,
  ADD CONSTRAINT transactions_installment_check CHECK (
    (installment_group IS NULL AND installment_number IS NULL AND installment_count IS NULL)
    OR (installment_group IS NOT NULL AND installment_count BETWEEN 2 AND 72
        AND installment_number BETWEEN 1 AND installment_count)
  );
CREATE INDEX transactions_installment_idx ON transactions (user_id, installment_group)
  WHERE installment_group IS NOT NULL;
