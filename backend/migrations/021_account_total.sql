-- Contas que não entram no saldo total (ex.: dinheiro guardado para outra pessoa).
ALTER TABLE accounts ADD COLUMN include_in_total boolean NOT NULL DEFAULT true;
