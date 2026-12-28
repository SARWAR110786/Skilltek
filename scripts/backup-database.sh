#!/usr/bin/env bash
# Weekly backup: dump -> restore into an empty database -> upload to Drive.
# Only reads from the live database. See BACKUP.md.
set -euo pipefail
umask 077

for name in BACKUP_DATABASE_URL RCLONE_CONF CHECK_DATABASE_URL; do
  if [ -z "${!name:-}" ]; then echo "Missing setting: $name (see BACKUP.md)"; exit 1; fi
done

FOLDER="${BACKUP_FOLDER:-SkillTek Backups}"
KEEP="${BACKUP_KEEP:-180d}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
file="skilltek-$(TZ=Asia/Karachi date +%Y-%m-%d-%H%M).dump"

echo "1/4 Copying the database"
pg_dump "$BACKUP_DATABASE_URL" --format=custom --no-owner --no-acl \
  --schema=public --schema=mips --lock-wait-timeout=30000 --file="$work/$file"

echo "2/4 Restoring the copy into an empty test database"
psql "$CHECK_DATABASE_URL" -qX -v ON_ERROR_STOP=1 -c 'drop schema public cascade; create schema public'
pg_restore --list "$work/$file" | grep -v ' SCHEMA - public ' > "$work/list"
# Details are hidden on failure because an error can quote a row and logs are public.
if ! pg_restore --exit-on-error --no-owner --no-acl --use-list="$work/list" \
  --dbname="$CHECK_DATABASE_URL" "$work/$file" 2> "$work/errors"; then
  echo "The copy did not restore. Nothing was uploaded."; exit 1
fi

echo "3/4 Checking the restored copy"
tables="$(psql "$CHECK_DATABASE_URL" -qXAt -v ON_ERROR_STOP=1 -c \
  "select count(*) from pg_tables where schemaname in ('public','mips')")"
expected="$(grep -c ' TABLE DATA ' "$work/list")"
filled="$(psql "$CHECK_DATABASE_URL" -qXAt -v ON_ERROR_STOP=1 -c \
  'select exists(select from public."Student") and exists(select from public."Challan") and exists(select from public."User")')"
if [ "$tables" != "$expected" ] || [ "$filled" != t ]; then
  echo "The restored copy is incomplete. Nothing was uploaded."; exit 1
fi

echo "4/4 Sending to Google Drive"
printf '%s\n' "$RCLONE_CONF" > "$work/rclone.conf"
rc() { rclone --config "$work/rclone.conf" "$@"; }
rc copyto "$work/$file" "gdrive:$FOLDER/$file"
rc check "$work" "gdrive:$FOLDER" --include "/$file" --one-way
# Only reached after a good upload, so old copies go only when a new one exists.
rc delete "gdrive:$FOLDER" --include "/skilltek-*.dump" --min-age "$KEEP"
echo "Done: $file"
