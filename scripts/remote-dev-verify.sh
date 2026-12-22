#!/usr/bin/env bash
set -Eeuo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source "$root/scripts/remote-dev-common.sh"
check_runtimes
pgbin=$(pg_config --bindir)
for tool in initdb pg_ctl createdb; do
  [[ -x "$pgbin/$tool" ]] || { echo "Ausente: $pgbin/$tool" >&2; exit 1; }
done
[[ $(id -u) != 0 ]] || { echo "Execute como usuário comum para iniciar PostgreSQL." >&2; exit 1; }
prepare_sandbox
pg_started=0
cleanup() {
  if [[ $pg_started == 1 ]]; then
    if ! clean_run "$pgbin/pg_ctl" -D "$sandbox/pg" -m fast -w stop >/dev/null; then
      echo "Não foi possível encerrar PostgreSQL. Preservando $sandbox." >&2
      return
    fi
  fi
  if [[ ${KEEP_CARTOPIA_VERIFY:-0} == 1 ]]; then
    echo "Arquivos de diagnóstico preservados em $sandbox"
  else
    remove_sandbox
  fi
}
trap cleanup EXIT
mkdir -p "$sandbox/work" "$sandbox/logs" "$sandbox/socket"
chmod 700 "$sandbox/socket"

report_branch "$root"
# Copy tracked and non-ignored source files only. Never copy local environment files.
python3 - "$root" "$sandbox/work" <<'PY'
import pathlib, shutil, subprocess, sys
root, dest = map(pathlib.Path, sys.argv[1:])
files = subprocess.check_output(
    ['git', '-C', str(root), 'ls-files', '-z', '--cached', '--others', '--exclude-standard',
     '--', 'backend', 'frontend', 'mobile']
).split(b'\0')
for raw in files:
    if not raw:
        continue
    rel = pathlib.Path(raw.decode())
    if any(part in {'node_modules', 'vendor', '.git', '.expo', 'dist', 'auth.json', '.npmrc'}
           or part.startswith('.env') or part.endswith(('.pem', '.key', '.p12'))
           for part in rel.parts):
        continue
    src = root / rel
    if src.is_symlink():
        raise SystemExit(f'Link simbólico exige revisão manual: {rel}')
    if not src.is_file():
        continue
    target = dest / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, target)
PY
# An empty local file avoids dotenv warnings without loading any existing configuration.
: > "$sandbox/work/backend/.env"

failures=0
run_check() {
  local label=$1 dir=$2
  shift 2
  local log="$sandbox/logs/$label.log"
  echo "Executando $label"
  if (cd "$sandbox/work/$dir" && clean_run "$@") >"$log" 2>&1; then
    echo "OK $label"
    return 0
  fi
  echo "FALHOU $label"
  tail -n 18 "$log"
  failures=$((failures + 1))
  return 1
}

backend_ready=0
frontend_ready=0
mobile_ready=0
backend_assets_ready=0
if run_check composer-platform backend composer check-platform-reqs --lock &&
   run_check composer-install backend composer install --prefer-dist --no-interaction; then
  backend_ready=1
fi
if run_check backend-npm-ci backend npm ci --no-audit --no-fund; then backend_assets_ready=1; fi
if run_check frontend-npm-ci frontend npm ci --no-audit --no-fund; then frontend_ready=1; fi
if run_check mobile-npm-ci mobile npm ci --no-audit --no-fund; then mobile_ready=1; fi

if [[ $backend_ready == 1 ]]; then
  if ! clean_run "$pgbin/initdb" -D "$sandbox/pg" -U cartopia_test_owner --auth-local=trust --auth-host=reject --no-locale --encoding=UTF8 >"$sandbox/logs/initdb.log" 2>&1; then
    tail -n 18 "$sandbox/logs/initdb.log" >&2
    exit 1
  fi
  clean_run "$pgbin/pg_ctl" -D "$sandbox/pg" -l "$sandbox/logs/postgres.log" \
    -o "-c listen_addresses='' -c unix_socket_directories='$sandbox/socket' -p 55439" -w start >/dev/null
  pg_started=1
  clean_run "$pgbin/createdb" -h "$sandbox/socket" -p 55439 -U cartopia_test_owner cartopia_test
  app_key=$(php -r 'echo "base64:".base64_encode(random_bytes(32));')
  if run_check backend-tests backend env APP_ENV=testing APP_KEY="$app_key" APP_DEBUG=true \
      DB_CONNECTION=pgsql DB_HOST="$sandbox/socket" DB_PORT=55439 DB_DATABASE=cartopia_test \
      DB_USERNAME=cartopia_test_owner DB_PASSWORD= DB_URL= CACHE_STORE=array SESSION_DRIVER=array \
      QUEUE_CONNECTION=sync MAIL_MAILER=array BROADCAST_CONNECTION=null php artisan test; then :; fi
fi
if [[ $backend_assets_ready == 1 ]]; then
  if run_check backend-build backend npm run build; then :; fi
fi
if [[ $frontend_ready == 1 ]]; then
  if run_check frontend-tests frontend npm test; then :; fi
  if run_check frontend-build frontend env VITE_API_URL=https://cartopia-api.example.test/api/v1 npm run build; then :; fi
fi
if [[ $mobile_ready == 1 ]]; then
  if run_check mobile-tests mobile npm test; then :; fi
  if run_check mobile-types mobile npx --no-install tsc --noEmit; then :; fi
  if run_check mobile-export mobile env EXPO_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1 \
      EXPO_PUBLIC_WEB_URL=http://127.0.0.1:5173 npx --no-install expo export --platform all --output-dir "$sandbox/mobile-export"; then :; fi
fi
if (( failures > 0 )); then
  echo "$failures verificação(ões) falharam."
  exit 1
fi
echo "Todas as verificações concluídas."
