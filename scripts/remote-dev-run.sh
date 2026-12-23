#!/usr/bin/env bash
set -Eeuo pipefail
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source "$root/scripts/remote-dev-common.sh"
app=${1:-}
case "$app" in backend|frontend|mobile) ;; *) echo "Uso: $0 backend|frontend|mobile" >&2; exit 2 ;; esac
api_port=${CARTOPIA_API_PORT:-8000}
[[ "$api_port" =~ ^[0-9]{1,5}$ ]] && (( 10#$api_port >= 1 && 10#$api_port <= 65535 )) ||
  { echo "Porta de API inválida." >&2; exit 2; }
check_runtimes
require_clean_environment "$root"
prepare_sandbox
pg_started=0
cleanup() {
  if [[ $pg_started == 1 ]]; then
    clean_run "$pgbin/pg_ctl" -D "$state/pg" -m fast -w stop >/dev/null || true
  fi
  remove_sandbox
}
trap cleanup EXIT

case "$app" in
  frontend)
    cd "$root/frontend"
    clean_run env CI= "VITE_API_URL=http://127.0.0.1:${api_port}/api/v1" VITE_REVERB_ENABLED=false \
      npm run dev -- --host 127.0.0.1 --port 5173
    ;;
  mobile)
    cd "$root/mobile"
    clean_run env CI= "EXPO_PUBLIC_API_URL=http://127.0.0.1:${api_port}/api/v1" \
      EXPO_PUBLIC_WEB_URL=http://127.0.0.1:5173 npm run start -- --localhost
    ;;
  backend)
    [[ $(id -u) != 0 ]] || { echo "Execute como usuário comum." >&2; exit 1; }
    pgbin=$(pg_config --bindir)
    for tool in initdb pg_ctl createdb; do
      [[ -x "$pgbin/$tool" ]] || { echo "Ausente: $pgbin/$tool" >&2; exit 1; }
    done
    state=${CARTOPIA_DEV_STATE:-"${XDG_STATE_HOME:-$HOME/.local/state}/cartopia-remote-dev"}
    [[ "$state" = /* && ${#state} -lt 75 && "$state" != *"'"* && "$state" != *" "* ]] ||
      { echo "Use um caminho absoluto curto, sem espaços ou aspas." >&2; exit 1; }
    umask 077
    if [[ ! -e "$state" ]]; then
      mkdir -p "$(dirname "$state")"
      mkdir -m 700 "$state"
      printf '%s\n' cartopia-remote-dev-v1 > "$state/.cartopia-dev-state"
    fi
    [[ -f "$state/.cartopia-dev-state" && $(cat "$state/.cartopia-dev-state") == cartopia-remote-dev-v1 && -O "$state" ]] ||
      { echo "Diretório de estado não reconhecido." >&2; exit 1; }
    mkdir -p "$state/socket"
    chmod 700 "$state" "$state/socket"
    if [[ ! -f "$state/pg/PG_VERSION" ]]; then
      clean_run "$pgbin/initdb" -D "$state/pg" -U cartopia_dev_owner --auth-local=trust --auth-host=reject --no-locale --encoding=UTF8 >/dev/null
    fi
    if ! clean_run "$pgbin/pg_ctl" -D "$state/pg" status >/dev/null 2>&1; then
      clean_run "$pgbin/pg_ctl" -D "$state/pg" -l "$state/postgres.log" \
        -o "-c listen_addresses='' -c unix_socket_directories='$state/socket' -p 55440" -w start >/dev/null
      pg_started=1
    fi
    if [[ ! -f "$state/database-ready" ]]; then
      clean_run "$pgbin/createdb" -h "$state/socket" -p 55440 -U cartopia_dev_owner cartopia_dev
      touch "$state/database-ready"
    fi
    if [[ ! -f "$state/app-key" ]]; then
      php -r 'echo "base64:".base64_encode(random_bytes(32));' > "$state/app-key"
    fi
    app_key=$(cat "$state/app-key")
    admin_token=''
    if [[ ${CARTOPIA_DEV_ADMIN:-0} == 1 ]]; then
      admin_token=$(php -r 'echo bin2hex(random_bytes(32));')
      printf '%s\n' "$admin_token" > "$sandbox/admin-token"
      echo "Token administrativo local disponível durante esta sessão em $sandbox/admin-token"
    fi
    backend_run() {
      clean_run env CARTOPIA_ADMIN_TOKEN="$admin_token" APP_ENV=local APP_DEBUG=true APP_KEY="$app_key" "APP_URL=http://127.0.0.1:${api_port}" \
        DB_CONNECTION=pgsql DB_HOST="$state/socket" DB_PORT=55440 DB_DATABASE=cartopia_dev \
        DB_USERNAME=cartopia_dev_owner DB_PASSWORD= DB_URL= CACHE_STORE=array SESSION_DRIVER=array \
        QUEUE_CONNECTION=sync MAIL_MAILER=array BROADCAST_CONNECTION=null php artisan "$@"
    }
    cd "$root/backend"
    [[ -e .env ]] || : > .env
    backend_run migrate --force
    backend_run serve --no-reload --host=127.0.0.1 "--port=$api_port"
    ;;
esac
