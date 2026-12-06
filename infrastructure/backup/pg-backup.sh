#!/usr/bin/env bash
set -euo pipefail

# PlayHub PostgreSQL Logical Backup Script
# Usage: DATABASE_URL=postgres://... ./pg-backup.sh

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL is not set."
  exit 1
fi

OUT_FILE="${BACKUP_DIR}/playhub_${TIMESTAMP}.sql.gz"
echo "[PlayHub Backup] Dumping database to ${OUT_FILE}..."
pg_dump "$DATABASE_URL" --no-owner --no-privileges | gzip > "$OUT_FILE"
echo "[PlayHub Backup] Backup completed: $(du -h "$OUT_FILE" | cut -f1)"
