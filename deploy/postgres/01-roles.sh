#!/usr/bin/env bash
set -euo pipefail

psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<'SQL'
\getenv migrator_password DB_MIGRATOR_PASSWORD
\getenv app_password DB_APP_PASSWORD
CREATE ROLE meu_bolso_migrator LOGIN PASSWORD :'migrator_password';
CREATE ROLE meu_bolso_app LOGIN PASSWORD :'app_password';
REVOKE ALL ON DATABASE meu_bolso FROM PUBLIC;
GRANT CONNECT ON DATABASE meu_bolso TO meu_bolso_migrator, meu_bolso_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO meu_bolso_migrator;
GRANT USAGE ON SCHEMA public TO meu_bolso_app;
SQL
