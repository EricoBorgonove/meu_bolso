-- Investimentos: contas de investimento (corretoras e bancos), ativos dentro delas e as
-- movimentações de cada ativo. Aportes, resgates e proventos podem sair de uma conta comum ou
-- voltar para ela (cash_account_id); isso mexe no saldo da conta, mas não é receita nem despesa.
CREATE TABLE investment_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 60),
  institution text CHECK (institution IS NULL OR length(institution) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX investment_accounts_name_idx ON investment_accounts (user_id, lower(name));

-- Ativos com cotação (ações, FIIs, ETFs, BDRs, cripto) têm quantidade e preço; os demais (renda
-- fixa, fundos, previdência, outros) são acompanhados pelo valor.
CREATE TABLE investment_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  investment_account_id uuid NOT NULL,
  name text NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 60),
  kind text NOT NULL CHECK (kind IN (
    'stock', 'fii', 'etf', 'bdr', 'crypto', 'fixed_income', 'fund', 'pension', 'other'
  )),
  price numeric(20, 8) CHECK (price IS NULL OR price > 0),
  price_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, investment_account_id) REFERENCES investment_accounts (user_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX investment_assets_name_idx ON investment_assets (investment_account_id, lower(name));

-- buy: aporte/compra; sell: resgate/venda; income: provento; gain/loss: rendimento/perda (só
-- ativos por valor). amount é o total em reais, já com as taxas.
CREATE TABLE investment_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  asset_id uuid NOT NULL,
  type text NOT NULL CHECK (type IN ('buy', 'sell', 'income', 'gain', 'loss')),
  date date NOT NULL,
  quantity numeric(24, 8) CHECK (quantity IS NULL OR quantity > 0),
  unit_price numeric(20, 8) CHECK (unit_price IS NULL OR unit_price > 0),
  fees numeric(14, 2) NOT NULL DEFAULT 0 CHECK (fees >= 0),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  cash_account_id uuid,
  note text CHECK (note IS NULL OR length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((quantity IS NULL) = (unit_price IS NULL)),
  CHECK (cash_account_id IS NULL OR type IN ('buy', 'sell', 'income')),
  FOREIGN KEY (user_id, asset_id) REFERENCES investment_assets (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, cash_account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT
);
CREATE INDEX investment_movements_asset_idx ON investment_movements (asset_id, date, created_at);
CREATE INDEX investment_movements_cash_idx ON investment_movements (user_id, cash_account_id)
  WHERE cash_account_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON investment_accounts, investment_assets, investment_movements TO meu_bolso_app;
