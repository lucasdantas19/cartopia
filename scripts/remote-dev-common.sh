#!/usr/bin/env bash

check_runtimes() {
  for tool in node npm php composer git python3 pg_config; do
    command -v "$tool" >/dev/null || { echo "Ausente: $tool" >&2; return 1; }
  done
  node -e 'const [a,b]=process.versions.node.split(".").map(Number); if(a<22 || (a===22 && b<13)) process.exit(1)' ||
    { echo "Node.js >= 22.13.0 é necessário; prefira a versão de .nvmrc." >&2; return 1; }
  php -r 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);' ||
    { echo "PHP >= 8.3 é necessário." >&2; return 1; }
}

clean_run() {
  env -i \
    HOME="$sandbox/home" PATH="$PATH" TMPDIR="$sandbox/tmp" \
    COMPOSER_HOME="$sandbox/composer" COMPOSER_NO_INTERACTION=1 \
    npm_config_userconfig="$sandbox/user-npmrc" npm_config_globalconfig="$sandbox/global-npmrc" \
    npm_config_registry=https://registry.npmjs.org npm_config_update_notifier=false \
    CI=1 EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 \
    "$@"
}

prepare_sandbox() {
  sandbox=$(mktemp -d /tmp/cartopia-remote.XXXXXX)
  mkdir -p "$sandbox/home" "$sandbox/tmp" "$sandbox/composer"
  : > "$sandbox/user-npmrc"
  : > "$sandbox/global-npmrc"
}

remove_sandbox() {
  python3 - "$sandbox" <<'PY'
import pathlib, shutil, sys
path = pathlib.Path(sys.argv[1])
if path.parent != pathlib.Path('/tmp') or not path.name.startswith('cartopia-remote.'):
    raise SystemExit('Diretório temporário inválido')
shutil.rmtree(path)
PY
}

require_clean_environment() {
  local root=$1 dir file
  for dir in "$root" "$root/backend" "$root/frontend" "$root/mobile"; do
    for file in "$dir"/.env* "$dir"/.npmrc "$dir"/auth.json; do
      [[ -e "$file" ]] || continue
      case "$file" in
        *.example) continue ;;
        */backend/.env) [[ ! -s "$file" ]] && continue ;;
      esac
      echo "Configuração local existente protegida: $file" >&2
      echo "Use uma cópia limpa ou execute scripts/remote-dev-verify.sh." >&2
      return 1
    done
  done
  [[ ! -e "$root/backend/bootstrap/cache/config.php" ]] ||
    { echo "Cache de configuração Laravel existente; use uma cópia limpa." >&2; return 1; }
}

report_branch() {
  local branch
  branch=$(git -C "$1" branch --show-current 2>/dev/null || true)
  if [[ "$branch" == develop ]]; then
    echo "Branch atual: develop"
  else
    echo "Aviso: branch atual: ${branch:-detached}. A referência recomendada é develop." >&2
  fi
}
