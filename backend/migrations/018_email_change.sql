-- Troca do e-mail principal e e-mail secundário (para recuperar a senha).

-- E-mail secundário: fica pendente (verified_at nulo) até a pessoa abrir o link enviado a ele. Só os
-- confirmados são únicos, para ninguém bloquear o endereço de outra pessoa deixando-o pendente.
ALTER TABLE app_users
  ADD COLUMN secondary_email text
    CHECK (secondary_email IS NULL OR (secondary_email = lower(secondary_email) AND length(secondary_email) <= 254)),
  ADD COLUMN secondary_email_verified_at timestamptz,
  ADD CONSTRAINT app_users_secondary_distinct CHECK (secondary_email IS DISTINCT FROM email);
CREATE UNIQUE INDEX app_users_secondary_email_key ON app_users (secondary_email)
  WHERE secondary_email_verified_at IS NOT NULL;

GRANT UPDATE (email, secondary_email, secondary_email_verified_at) ON app_users TO meu_bolso_app;

-- Endereço para onde o link foi enviado: obrigatório na troca de e-mail e no secundário (é o
-- endereço a confirmar); na redefinição de senha, diz se o link foi ao principal ou ao secundário.
ALTER TABLE auth_tokens ADD COLUMN email text CHECK (email IS NULL OR length(email) <= 254);
ALTER TABLE auth_tokens DROP CONSTRAINT auth_tokens_type_check;
ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_type_check
  CHECK (type IN ('verify_email', 'reset_password', 'change_email', 'verify_secondary'));
ALTER TABLE auth_tokens ADD CONSTRAINT auth_tokens_email_required
  CHECK (type NOT IN ('change_email', 'verify_secondary') OR email IS NOT NULL);
