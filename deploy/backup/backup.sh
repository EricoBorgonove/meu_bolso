#!/usr/bin/env bash
# Backup diário do banco: às BACKUP_HOUR:00 (padrão 00:00) no fuso BACKUP_TIME_ZONE, grava um
# pg_dump em /backups e apaga os arquivos com mais de BACKUP_KEEP_DAYS dias.
# A hora vem do próprio PostgreSQL, que tem a base de fusos; o contêiner não precisa de tzdata.
# Uso: backup.sh (laço contínuo) ou backup.sh now (um backup agora e sai).
set -euo pipefail

dir="${BACKUP_DIR:-/backups}"
zone="${BACKUP_TIME_ZONE:-America/Manaus}"
hour="${BACKUP_HOUR:-0}"
keep="${BACKUP_KEEP_DAYS:-14}"
db="${PGDATABASE:-meu_bolso}"

[[ "$hour" =~ ^([01]?[0-9]|2[0-3])$ ]] || { echo "BACKUP_HOUR deve ser de 0 a 23." >&2; exit 1; }
[[ "$keep" =~ ^[1-9][0-9]*$ ]] || { echo "BACKUP_KEEP_DAYS deve ser um número inteiro maior que zero." >&2; exit 1; }
[[ "$zone" =~ ^[A-Za-z0-9_+/-]+$ ]] || { echo "BACKUP_TIME_ZONE inválido." >&2; exit 1; }
umask 077
mkdir -p "$dir"

# "AAAA-MM-DD HH" no fuso configurado.
clock() {
  psql -X -d "$db" -tAc "SELECT to_char(now() AT TIME ZONE '$zone', 'YYYY-MM-DD HH24')"
}

run_backup() {
  local stamp file
  stamp="$(psql -X -d "$db" -tAc "SELECT to_char(now() AT TIME ZONE '$zone', 'YYYY-MM-DD_HH24MI')")"
  file="$dir/meu-bolso-$stamp.dump"
  # Grava num arquivo temporário e só renomeia no fim: um backup pela metade nunca parece completo.
  if pg_dump -d "$db" -Fc -f "$file.partial"; then
    mv "$file.partial" "$file"
    echo "Backup criado: $(basename "$file") ($(du -h "$file" | cut -f1))"
  else
    rm -f "$file.partial"
    echo "Falha no backup de $stamp." >&2
    return 1
  fi
  find "$dir" -maxdepth 1 -name 'meu-bolso-*.dump' -mtime +"$((keep - 1))" -print -delete \
    | sed 's|.*/|Backup antigo removido: |'
}

if [[ "${1:-}" == "now" ]]; then
  run_backup
  exit
fi

printf -v target '%02d' "$((10#$hour))"
echo "Backup diário às $target:00 ($zone), guardando $keep dias em $dir."
last=""
while true; do
  if now="$(clock 2>/dev/null)"; then
    day="${now% *}"
    if [[ "${now#* }" == "$target" && "$day" != "$last" ]]; then
      # Uma falha não derruba o serviço; tenta de novo na próxima volta enquanto for a mesma hora.
      run_backup && last="$day"
    fi
  else
    echo "Banco indisponível; nova tentativa em 1 minuto." >&2
  fi
  sleep 60
done
