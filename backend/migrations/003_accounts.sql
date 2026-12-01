CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  type text NOT NULL CHECK (type IN ('checking', 'savings', 'wallet', 'investment', 'other')),
  initial_balance numeric(14, 2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX accounts_user_name_idx ON accounts (user_id, lower(name));

CREATE FUNCTION default_account(target_user uuid) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO accounts (user_id, name, type)
  SELECT target_user, 'Carteira', 'wallet'
  WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE user_id = target_user)
$$;

CREATE FUNCTION app_users_default_account() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM default_account(NEW.id);
  RETURN NULL;
END
$$;

CREATE TRIGGER app_users_default_account
AFTER INSERT ON app_users
FOR EACH ROW EXECUTE FUNCTION app_users_default_account();

SELECT default_account(id) FROM app_users;

ALTER TABLE transactions ADD COLUMN account_id uuid;
UPDATE transactions t SET account_id = a.id
FROM accounts a
WHERE a.user_id = t.user_id AND a.name = 'Carteira';
ALTER TABLE transactions
  ALTER COLUMN account_id SET NOT NULL,
  ADD FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id) ON DELETE RESTRICT;
CREATE INDEX transactions_user_account_idx ON transactions (user_id, account_id, date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON accounts TO meu_bolso_app;
REVOKE ALL ON FUNCTION default_account(uuid), app_users_default_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION default_account(uuid), app_users_default_account() TO meu_bolso_app;
