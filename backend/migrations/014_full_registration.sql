-- Cadastro completo: CPF (um por conta), nascimento, celular, cidade, UF e aceite da política de
-- privacidade. As contas existentes eram só de teste e são apagadas com todos os dados, para os
-- campos novos serem obrigatórios. As tabelas ligadas a contas e cartões por RESTRICT vão antes.
DELETE FROM card_payments;
DELETE FROM transactions;
DELETE FROM recurrences;
DELETE FROM app_users;
DELETE FROM auth_attempts;

ALTER TABLE app_users
  ALTER COLUMN name SET NOT NULL,
  ADD COLUMN cpf text NOT NULL CONSTRAINT app_users_cpf_key UNIQUE CHECK (cpf ~ '^[0-9]{11}$'),
  ADD COLUMN birth_date date NOT NULL CHECK (birth_date >= '1900-01-01'),
  ADD COLUMN phone text NOT NULL CHECK (phone ~ '^[1-9]{2}9[0-9]{8}$'),
  ADD COLUMN city text NOT NULL CHECK (city = btrim(city) AND length(city) BETWEEN 2 AND 80),
  ADD COLUMN state text NOT NULL CHECK (state IN (
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
    'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
  )),
  ADD COLUMN terms_accepted_at timestamptz NOT NULL;

GRANT UPDATE (phone, city, state) ON app_users TO meu_bolso_app;
