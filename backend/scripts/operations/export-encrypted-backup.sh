#!/usr/bin/env bash
# One read-only export of the live database, encrypted to a public key. Holds no private key and runs no migration.
set -uo pipefail
say() { echo "[export] $*"; }; die() { say "FAIL $*"; rm -rf /dev/shm/x; exit 1; }
umask 077; B=${BACKUP_DIR:-/backup}; F=$B/production.dump.age
[ -d "$B" ] || die "no backup volume"
[ -e "$F" ] && { say "an export already exists; production was not read again"; say "sha256 $(cut -d' ' -f1 "$F.sha256")"; say DONE; exit 0; }
which age >/dev/null || { (apt-get update -qq && apt-get install -y -qq age) >/dev/null 2>&1 || die "encryption tool"; }
case "${AGE_PUBLIC_KEY:-}" in age1*) ;; *) die "no public key";; esac
export PGOPTIONS="-c default_transaction_read_only=on -c lock_timeout=5s -c statement_timeout=120s"; mkdir -p /dev/shm/x
[ "$(psql -X "$SOURCE_DATABASE_URL" -Atc 'SHOW transaction_read_only' 2>/dev/null)" = on ] || die "the server did not confirm a read-only session"
say "ok   server confirms the session is read-only"
pg_dump -Fc --no-owner --no-acl -f /dev/shm/x/d "$SOURCE_DATABASE_URL" 2>/dev/shm/x/e || die "export ($(grep -c . /dev/shm/x/e) message lines, not shown)"
unset SOURCE_DATABASE_URL
N=$(pg_restore --list /dev/shm/x/d | grep -c 'TABLE DATA') || die "export unreadable"
age -r "$AGE_PUBLIC_KEY" -o "$F.part" /dev/shm/x/d || die "encryption"
sha256sum </dev/shm/x/d | cut -d' ' -f1 >"$B/plain.sha256"; (cd "$B" && mv production.dump.age.part production.dump.age && sha256sum production.dump.age >production.dump.age.sha256); sync; rm -rf /dev/shm/x
grep -aq '^age-encryption.org' "$F" || die "file is not encrypted"
say "ok   encrypted export saved: $N tables, $(stat -c %s "$F") bytes, sha256 $(cut -d' ' -f1 "$F.sha256")"; say DONE
