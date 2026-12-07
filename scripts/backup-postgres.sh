#!/usr/bin/env bash
set -euo pipefail

# Encrypted PostgreSQL Backup Script (Uganda DPPA 2019 compliant)
# Usage: BACKUP_ENCRYPTION_PASSPHRASE="..." SQL_HOST="..." SQL_USER="..." SQL_DB_NAME="..." ./scripts/backup-postgres.sh

BACKUP_DIR="${BACKUP_DIR:-./backups/postgres}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/doctorian_ehr_${TIMESTAMP}.sql.gz"
ENC_FILE="${DUMP_FILE}.enc"

mkdir -p "${BACKUP_DIR}"

if [[ -z "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ]]; then
  echo "ERROR: BACKUP_ENCRYPTION_PASSPHRASE must be set in environment." >&2
  exit 1
fi

echo "[Backup] Dumping PostgreSQL database ${SQL_DB_NAME:-doctorian_ehr} from ${SQL_HOST:-127.0.0.1}..."
pg_dump \
  --host="${SQL_HOST:-127.0.0.1}" \
  --port="${SQL_PORT:-5432}" \
  --username="${SQL_USER:-doctorian_app}" \
  --format=plain \
  --no-owner \
  --no-privileges \
  "${SQL_DB_NAME:-doctorian_ehr}" | gzip -9 > "${DUMP_FILE}"

echo "[Backup] Encrypting dump with AES-256-CBC PBKDF2..."
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 100000 \
  -in "${DUMP_FILE}" \
  -out "${ENC_FILE}" \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE

shred -u "${DUMP_FILE}" 2>/dev/null || rm -f "${DUMP_FILE}"
sha256sum "${ENC_FILE}" > "${ENC_FILE}.sha256"

echo "[Backup] Completed encrypted backup: ${ENC_FILE}"
