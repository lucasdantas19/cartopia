#!/usr/bin/env bash
# Root installs this file at /usr/local/bin/cartopia-staging-receive.
# The dedicated restricted SSH key runs only this command as cartopia_stage.
set -euo pipefail
umask 027
base=/srv/cartopia-staging
[[ "$(id -un)" = cartopia_stage ]] || { echo 'Wrong deployment account' >&2; exit 1; }
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^deploy-cartopia\ ([0-9a-f]{40})$ ]] || { echo 'Invalid deployment command' >&2; exit 1; }
sha="${BASH_REMATCH[1]}"
test -d "$base/releases"
test -f "$base/shared/.env"
grep -qx 'DB_DATABASE=cartopia_staging' "$base/shared/.env"
grep -qx 'DB_USERNAME=cartopia_stage' "$base/shared/.env"
grep -qx 'DB_HOST=/var/run/postgresql' "$base/shared/.env"
grep -qx 'MAIL_MAILER=array' "$base/shared/.env"
grep -qx 'APP_ENV=staging' "$base/shared/.env"
exec 9>"$base/shared/deploy.lock"
flock -w 90 9
release="$base/releases/$sha"
if [[ -d "$release" ]]; then
  # A duplicate workflow may only report an already-active release.
  [[ $(readlink -f "$base/current" 2>/dev/null || true) = "$release" ]] && { echo "Already deployed: $sha"; exit 0; }
  echo "A non-active release with this SHA exists; review before retrying." >&2
  exit 1
fi
work="$(mktemp -d "$base/releases/.incoming.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
chmod 0755 "$work"
archive="$work/bundle.tgz"
# Limit the incoming artifact to 300 MiB, leaving substantial VPS disk headroom.
head -c 314572801 > "$archive"
[[ $(stat -c %s "$archive") -le 314572800 ]] || { echo 'Artifact exceeds 300 MiB' >&2; exit 1; }
mkdir -m 0755 "$work/extracted"
python3 - "$archive" "$work/extracted" <<'PY'
import pathlib, sys, tarfile
archive, dest = sys.argv[1:]
with tarfile.open(archive, "r:gz") as t:
    members = t.getmembers()
    size = 0
    for m in members:
        p = pathlib.PurePosixPath(m.name)
        if p.is_absolute() or ".." in p.parts or not p.parts or p.parts[0] not in ("backend", "frontend"):
            raise SystemExit("Unexpected archive path")
        if not (m.isfile() or m.isdir()):
            raise SystemExit("Only ordinary files and directories are allowed")
        if p.parts[-1] == ".env":
            raise SystemExit("Environment files must stay on the server")
        size += m.size
    if size > 1024 * 1024 * 1024:
        raise SystemExit("Unpacked artifact too large")
    t.extractall(dest, members=members)
PY
test -f "$work/extracted/backend/artisan"
test -f "$work/extracted/backend/vendor/autoload.php"
test -f "$work/extracted/frontend/dist/index.html"
# Nginx serves only compiled frontend assets; the backend is never a static root.
find "$work/extracted/frontend" -type d -exec chmod 755 {} +
find "$work/extracted/frontend" -type f -exec chmod 644 {} +
mkdir -p "$base/shared/storage/app/private" "$base/shared/storage/app/public" \
  "$base/shared/storage/framework/cache/data" "$base/shared/storage/framework/sessions" \
  "$base/shared/storage/framework/views" "$base/shared/storage/logs"
rm -rf -- "$work/extracted/backend/storage"
ln -s "$base/shared/storage" "$work/extracted/backend/storage"
ln -s "$base/shared/.env" "$work/extracted/backend/.env"
mkdir -p "$work/extracted/backend/bootstrap/cache"
# Move only this verified incoming release; leave previous versions untouched.
mv "$work/extracted" "$release"
cd "$release/backend"
# Do not trust any caller-supplied database, environment or mail overrides.
unset DB_URL DB_DATABASE DB_USERNAME DB_PASSWORD DB_CONNECTION DB_HOST DB_PORT APP_ENV MAIL_MAILER
/usr/bin/php8.4 artisan package:discover --ansi
/usr/bin/php8.4 artisan config:cache
# Verify the effective configuration, not just dotenv text.
 /usr/bin/php8.4 -r 'require "vendor/autoload.php"; $app=require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); if(config("database.default")!=="pgsql" || config("database.connections.pgsql.database")!=="cartopia_staging" || config("database.connections.pgsql.username")!=="cartopia_stage" || config("mail.default")!=="array" || config("app.env")!=="staging") exit(1); echo "Staging environment verified\n";'
/usr/bin/php8.4 artisan migrate --force --no-interaction
/usr/bin/php8.4 artisan route:list --path=api/health --no-interaction
ln -s "$release" "$base/.current-$sha"
mv -Tf "$base/.current-$sha" "$base/current"
echo "Deployed staging release: $sha"
