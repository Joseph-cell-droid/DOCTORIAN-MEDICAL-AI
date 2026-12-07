#!/usr/bin/env bash
set -euo pipefail

# Encrypted PostgreSQL Restore Verification Script
# Usage: BACKUP_ENCRYPTION_PASSPHRASE="..." ./scripts/restore-postgres.sh ./backups/postgres/file.sql.gz.enc

ENC_FILE="${1:?Provide encrypted .sql.gz.enc backup path}"
if [[ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
  echo "ERROR: BACKUP_ENCRYPTION_PASSPHRASE must be set in environment." >&2
  exit 1
fi

if [[ -f "${ENC_FILE}.sha256" ]]; then
  sha256sum -c "${ENC_FILE}.sha256"
fi

TMP_GZ="$(mktemp /tmp/doctorian_restore_XXXXXX.sql.gz)"
trap 'rm -f "${TMP_GZ}"' EXIT

openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
  -in "${ENC_FILE}" \
  -out "${TMP_GZ}" \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE

gunzip -c "${TMP_GZ}" | psql \
  --host="${SQL_HOST:-127.0.0.1}" \
  --port="${SQL_PORT:-5432}" \
  --username="${SQL_USER:-doctorian_app}" \
  --dbname="${SQL_DB_NAME:-doctorian_ehr}" \
  --set ON_ERROR_STOP=on

echo "[Restore] Database restore completed successfully from ${ENC_FILE}"
