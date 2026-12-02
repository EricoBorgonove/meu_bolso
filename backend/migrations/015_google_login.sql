-- Login com Google. google_sub é o identificador fixo da conta Google (claim sub do ID token),
-- que não muda quando a pessoa troca o e-mail. Contas criadas pelo Google começam sem senha.
ALTER TABLE app_users
  ADD COLUMN google_sub text CONSTRAINT app_users_google_sub_key UNIQUE
    CHECK (google_sub IS NULL OR length(google_sub) BETWEEN 1 AND 255),
  ALTER COLUMN password_hash DROP NOT NULL,
  ADD CONSTRAINT app_users_login_method CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL);

GRANT UPDATE (google_sub) ON app_users TO meu_bolso_app;
