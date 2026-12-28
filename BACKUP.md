# Weekly database backup

Every Sunday at about 11:17 pm (Pakistan time) GitHub copies the SkillTek
database, restores the copy into an empty test database to prove it works, and
saves it in the Google Drive folder **SkillTek Backups**. Copies older than 180
days are removed after a new one is saved. The live database is only read.

It covers the `public` schema (the portal) and the `mips` schema.

## Setup (once)

GitHub repo → Settings → Secrets and variables → Actions → New repository secret:

| Secret | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | Supabase → SkillTek → Connect → **Session pooler** (port 5432, user `postgres.…`) with the password filled in, ending `?sslmode=require`. URL-encode special characters in the password. |
| `RCLONE_CONF` | Google Drive access, made as below. |

For `RCLONE_CONF`: install rclone (https://rclone.org) on a computer, run
`rclone authorize "drive" --drive-scope drive.file`, sign in to Google, and put
the token it prints in this text:

```
[gdrive]
type = drive
scope = drive.file
token = PASTE_THE_TOKEN_LINE_HERE
```

`drive.file` means it can only see files it made itself, not the rest of Drive.

Then Actions → Weekly database backup → **Run workflow** to test it.

Never paste these values in code, issues or chat: this repository is public.
GitHub pauses scheduled jobs in a public repo after 60 days without a commit;
if that happens, press **Enable workflow** on the same page.

## Restore

Restore into a new, empty database first, never straight over the live one:

```bash
pg_restore --no-owner --no-acl --dbname="NEW_DATABASE_URL" skilltek-DATE.dump
```

A message that schema `public` already exists is harmless. Needs PostgreSQL 17 tools.
