#!/usr/bin/env bash
# Suite UI/UX del FMS (Gherkin + Playwright). UN comando: levanta lo necesario, siembra, corre y deja el informe.
#
#   ./run-uiux.sh --tag @smoke                       # humo local (minutos)
#   ./run-uiux.sh --tag @regression                  # todo: vacíos, altas (3+), edición, papelera, teclado, en/es, oscuro
#   ./run-uiux.sh --tag "@regression and @create"    # cualquier expresión de etiquetas de Cucumber
#   UIUX_EMAIL=… UIUX_PASSWORD=… UIUX_TOTP_SECRET=… ./run-uiux.sh --base-url https://tu-sitio --tag @smoke   # SOLO LECTURA
#
# Opciones: --headed  --project desktop|mobile  --keep (deja Django y la web arriba)  --reuse (reutiliza la pila de un --keep)
#           --skip-build (reutiliza el build de la web)  --list (solo lista los escenarios)  -h
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
SUITE_DIR=$PWD
FMS_DIR=$(cd ../.. && pwd)

TAG="@smoke"; BASE_URL=""; HEADED=""; PROJECT=""; LIST=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --tag) TAG=$2; shift 2 ;;
    --base-url) BASE_URL=$2; shift 2 ;;
    --headed) HEADED="--headed"; shift ;;
    --project) PROJECT=$2; shift 2 ;;
    --keep) export UIUX_KEEP=1; shift ;;
    --reuse) export UIUX_REUSE=1; export UIUX_SKIP_BUILD=1; shift ;;
    --skip-build) export UIUX_SKIP_BUILD=1; shift ;;
    --list) LIST="--list"; shift ;;
    -h|--help) sed -n '2,12p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "Opción desconocida: $1 (usa -h)"; exit 2 ;;
  esac
done

say() { printf '\n\033[1m== %s\033[0m\n' "$*"; }
die() { printf '\033[31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

command -v node >/dev/null || die "Falta Node 22 (https://nodejs.org o nvm)."
[[ $(node -p 'process.versions.node.split(".")[0]') -ge 22 ]] || die "Hace falta Node 22 o más (tienes $(node -v))."

say "Dependencias de la suite"
[[ -d node_modules ]] || npm ci
if [[ -z "${UIUX_CHROMIUM:-}" ]]; then npx playwright install chromium || echo "(aviso) no pude descargar Chromium; define UIUX_CHROMIUM=/ruta/a/chrome"; fi

if [[ -n "$BASE_URL" ]]; then
  export UIUX_BASE_URL=$BASE_URL
  : "${UIUX_EMAIL:?Define UIUX_EMAIL}" "${UIUX_PASSWORD:?Define UIUX_PASSWORD}" "${UIUX_TOTP_SECRET:?Define UIUX_TOTP_SECRET}"
  [[ "$BASE_URL" =~ ^https?:// ]] || die "--base-url debe empezar por http:// o https://"
  # Solo lectura: se fuerzan @readonly y se excluyen los datos sembrados y los escenarios de cuenta vacía (@demo-data, @local-only: solo existen en local).
  export UIUX_TAGS="($TAG) and @readonly and not @demo-data and not @local-only"
  say "Modo REMOTO de SOLO LECTURA contra $BASE_URL (no escribe: el navegador aborta cualquier POST/PATCH/DELETE)"
else
  export UIUX_TAGS=$TAG
  # --- repositorio del CV (Django) ---------------------------------------------------------------------------------
  CV_REPO=${CV_REPO:-$FMS_DIR/../cv-all-in-one-resume}
  [[ -f $CV_REPO/backend/manage.py ]] || die "No encuentro el backend del CV en $CV_REPO. Clónalo al lado del FMS (git clone <repo del CV> $FMS_DIR/../cv-all-in-one-resume) o define CV_REPO=/ruta."
  export CV_REPO
  command -v uv >/dev/null || die "Falta uv (https://docs.astral.sh/uv/)."
  say "Backend del CV: $CV_REPO"
  (cd "$CV_REPO/backend" && uv sync --locked)
  [[ -d "$FMS_DIR/node_modules" ]] || (cd "$FMS_DIR" && npm ci)

  # --- PostgreSQL 16 desechable: Docker si hay, si no el local ------------------------------------------------------
  if [[ -z "${UIUX_DATABASE_URL:-}" ]]; then
    DB=cv_e2e_fms_uiux
    if command -v docker >/dev/null && docker info >/dev/null 2>&1; then
      say "PostgreSQL en Docker (contenedor fms-uiux-pg, puerto 55432)"
      docker start fms-uiux-pg >/dev/null 2>&1 || docker run -d --name fms-uiux-pg -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=postgres postgres:16 >/dev/null
      for _ in $(seq 1 60); do docker exec fms-uiux-pg pg_isready -U postgres >/dev/null 2>&1 && break; sleep 1; done
      docker exec fms-uiux-pg psql -U postgres -tc "select 1 from pg_database where datname='$DB'" | grep -q 1 || docker exec fms-uiux-pg createdb -U postgres "$DB"
      export UIUX_DATABASE_URL="postgres://postgres:postgres@127.0.0.1:55432/$DB"
    elif command -v pg_isready >/dev/null && pg_isready -h 127.0.0.1 -p 5432 >/dev/null 2>&1; then
      say "PostgreSQL local (127.0.0.1:5432, usuario postgres/postgres)"
      psql "postgres://postgres:postgres@127.0.0.1:5432/postgres" -tc "select 1 from pg_database where datname='$DB'" | grep -q 1 \
        || psql "postgres://postgres:postgres@127.0.0.1:5432/postgres" -c "create database $DB" >/dev/null
      export UIUX_DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5432/$DB"
    else
      die "No hay PostgreSQL: arranca Docker, o 'sudo apt install postgresql && sudo service postgresql start' (usuario postgres/postgres), o define UIUX_DATABASE_URL con una base cuyo nombre lleve «e2e»."
    fi
  fi
  say "Base desechable: ${UIUX_DATABASE_URL##*/} (la suite la VACÍA en cada ejecución)"
fi

say "Escenarios ($UIUX_TAGS)"
rm -rf report test-results
npx bddgen
if [[ -n "$LIST" ]]; then npx playwright test --list; exit 0; fi

set +e
npx playwright test ${PROJECT:+--project "$PROJECT"} $HEADED
CODE=$?
set -e

say "Informe"
node scripts/make-report.mjs || true
echo
echo "  Resumen y tabla : $SUITE_DIR/report/REPORT.md"
echo "  Galería (capturas de cada paso, abre con doble clic): $SUITE_DIR/report/gallery.html"
echo "  Informe Playwright: cd $SUITE_DIR && npx playwright show-report report/html"
echo "  Servidores (si no usaste --keep ya están parados): logs en $SUITE_DIR/.state/logs"
exit $CODE
