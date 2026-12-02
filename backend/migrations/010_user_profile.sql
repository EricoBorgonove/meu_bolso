-- Nome de quem usa o app. Contas antigas ficam sem nome até a pessoa preencher no perfil.
ALTER TABLE app_users
  ADD COLUMN name text CHECK (name IS NULL OR (name = btrim(name) AND length(name) BETWEEN 1 AND 80));

GRANT UPDATE (name) ON app_users TO meu_bolso_app;
