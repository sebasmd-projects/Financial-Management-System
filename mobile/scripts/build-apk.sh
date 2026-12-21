#!/usr/bin/env bash
# Compila el APK de release de «Finanzas» EN TU MÁQUINA (WSL/Linux), lo firma con TU llave (fuera del repositorio), comprueba la firma y deja en
# mobile/dist/apk/ el APK y su manifiesto (finanzas.json), listos para `deploy/bin/ship.sh apk` del repositorio del CV (DEPLOYMENT.md §41).
# Sin EAS, sin cuenta de Expo: `expo prebuild` + Gradle (mobile/README.md, «Compilar el APK»).
#
#   FINANZAS_KEYSTORE=$HOME/.finanzas-android/finanzas-release.jks mobile/scripts/build-apk.sh [--out DIR] [--abis LISTA] [--skip-install] [--check]
#
# Entorno:
#   FINANZAS_KEYSTORE            (obligatorio) ruta ABSOLUTA del .jks; se niega si está dentro de un repositorio git
#   FINANZAS_KEYSTORE_PASSWORD   contraseña del almacén; si falta y hay terminal, la pregunta sin mostrarla
#   FINANZAS_KEY_ALIAS           alias de la llave (por omisión «finanzas»)
#   FINANZAS_KEY_PASSWORD        contraseña de la llave (por omisión, la del almacén)
#   FINANZAS_CERT_SHA256         opcional: la huella SHA-256 que DEBE tener el certificado (64 hexadecimales); si no coincide, no publica nada
#   FINANZAS_ABIS                arquitecturas (por omisión arm64-v8a,armeabi-v7a: casi todos los teléfonos; con x86_64 el APK crece)
#   ANDROID_HOME / ANDROID_SDK_ROOT   el SDK de Android (herramientas de línea de comandos; sdkmanager --licenses)
#   FMS_API_ORIGIN               origen del sitio que se graba en la app (por omisión https://sebasmoralesd.com)
# Las contraseñas viajan SOLO por el entorno de este proceso: no se escriben en ningún archivo. --check solo comprueba lo previo.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mobile="$(cd "$here/.." && pwd)"

log() { printf 'build-apk: %s\n' "$*" >&2; }
die() { printf 'build-apk: ERROR: %s\n' "$*" >&2; exit 1; }
# `printf | grep -Eq` acepta «bueno\nmalo»: los valores que acaban en una orden se validan de una pieza (CLAUDE.md del CV).
matches() { [[ $1 =~ $2 ]]; }

out="$mobile/dist/apk" skip_install=0 check_only=0
abis="${FINANZAS_ABIS:-arm64-v8a,armeabi-v7a}"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --out) out="${2:?--out pide un directorio}"; shift 2 ;;
    --abis) abis="${2:?--abis pide una lista}"; shift 2 ;;
    --skip-install) skip_install=1; shift ;;
    --check) check_only=1; shift ;;
    -h | --help) sed -n '2,/^set -euo/{/^set -euo/!p}' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) die "opción desconocida: $1 (usa --help)" ;;
  esac
done

# --- 1. Lo previo -----------------------------------------------------------------------------------------------------
matches "$abis" '^(arm64-v8a|armeabi-v7a|x86_64|x86)(,(arm64-v8a|armeabi-v7a|x86_64|x86))*$' || die "--abis no es válido: '$abis' (p. ej. arm64-v8a,armeabi-v7a)"

command -v node >/dev/null || die "falta Node 22"
node_major="$(node -p 'process.versions.node.split(".")[0]')"
[ "$node_major" -ge 22 ] || die "hace falta Node 22 o más (hay $(node -v))"

command -v java >/dev/null || die "falta el JDK 17 o 21 (sudo apt install openjdk-21-jdk)"
java_text="$(java -version 2>&1 || true)"
java_major=""
if [[ $java_text =~ version\ \"([0-9]+) ]]; then java_major="${BASH_REMATCH[1]}"; fi
[ -n "$java_major" ] || die "no pude leer la versión de Java"
{ [ "$java_major" -ge 17 ] && [ "$java_major" -le 21 ]; } || die "hace falta el JDK 17 a 21 (hay el $java_major)"

sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
[ -n "$sdk" ] || die "define ANDROID_HOME con el SDK de Android (herramientas de línea de comandos)"
[ -d "$sdk" ] || die "ANDROID_HOME no es un directorio: $sdk"
export ANDROID_HOME="$sdk"
[ -f "$sdk/licenses/android-sdk-license" ] || log "AVISO: no hay licencias aceptadas en $sdk/licenses; Gradle no podrá bajar plataformas ni build-tools (yes | sdkmanager --licenses)"

ks="${FINANZAS_KEYSTORE:-}"
[ -n "$ks" ] || die "define FINANZAS_KEYSTORE con la ruta absoluta de tu .jks (mobile/README.md, «Crear la llave de firma»)"
matches "$ks" '^/' || die "FINANZAS_KEYSTORE tiene que ser una ruta absoluta"
[ -f "$ks" ] || die "no existe el almacén de llaves: $ks"
ks_real="$(realpath "$ks")"
if repo_root="$(git -C "$(dirname "$ks_real")" rev-parse --show-toplevel 2>/dev/null)"; then
  die "el almacén de llaves está dentro de un repositorio git ($repo_root): sácalo (p. ej. ~/.finanzas-android/) para que nunca pueda subirse"
fi
repo_here="$(git -C "$mobile" rev-parse --show-toplevel 2>/dev/null || true)"
case "$ks_real/" in "$mobile"/* | "${repo_here:-/nonexistent}"/*) die "el almacén de llaves está dentro del repositorio: $ks_real" ;; *) ;; esac
alias="${FINANZAS_KEY_ALIAS:-finanzas}"
matches "$alias" '^[A-Za-z0-9._-]{1,64}$' || die "FINANZAS_KEY_ALIAS no es válido"
cert_pin="${FINANZAS_CERT_SHA256:-}"
if [ -n "$cert_pin" ]; then
  cert_pin="${cert_pin//:/}"
  cert_pin="${cert_pin,,}"
  matches "$cert_pin" '^[0-9a-f]{64}$' || die "FINANZAS_CERT_SHA256 tiene que ser una huella SHA-256 (64 hexadecimales)"
fi

if [ -z "${FINANZAS_KEYSTORE_PASSWORD:-}" ]; then
  [ -t 0 ] || die "falta FINANZAS_KEYSTORE_PASSWORD (y no hay terminal para preguntarla)"
  read -r -s -p "Contraseña del almacén de llaves: " FINANZAS_KEYSTORE_PASSWORD
  printf '\n' >&2
  [ -n "$FINANZAS_KEYSTORE_PASSWORD" ] || die "contraseña vacía"
fi
export FINANZAS_KEYSTORE="$ks_real" FINANZAS_KEYSTORE_PASSWORD FINANZAS_KEY_ALIAS="$alias"
[ -z "${FINANZAS_KEY_PASSWORD:-}" ] || export FINANZAS_KEY_PASSWORD
if [ -f "$mobile/keystore.properties" ]; then log "AVISO: hay mobile/keystore.properties; se ignora, manda FINANZAS_KEYSTORE"; fi

# La llave y la contraseña tienen que ser las correctas ANTES de esperar la compilación.
keytool -list -keystore "$ks_real" -alias "$alias" -storepass:env FINANZAS_KEYSTORE_PASSWORD >/dev/null 2>&1 \
  || die "keytool no abre el almacén con ese alias y esa contraseña (alias '$alias')"
log "previo en orden: Node $node_major, JDK $java_major, SDK $sdk, llave '$alias'"
[ "$check_only" = 0 ] || exit 0

# --- 2. Compilar ------------------------------------------------------------------------------------------------------
cd "$mobile"
if [ "$skip_install" = 0 ]; then
  log "npm ci --ignore-scripts"
  npm ci --ignore-scripts --no-audit --no-fund
fi
log "expo prebuild (genera android/, que no se versiona)"
npm run prebuild
node scripts/check-prebuild.mjs
log "gradle assembleRelease (ABIs: $abis); la primera vez baja Gradle y las dependencias: varios minutos"
(cd android && ./gradlew assembleRelease --no-daemon "-PreactNativeArchitectures=$abis")

apk="$mobile/android/app/build/outputs/apk/release/app-release.apk"
[ -f "$apk" ] || die "Gradle terminó pero no dejó $apk"

# --- 3. Comprobar lo compilado ----------------------------------------------------------------------------------------
tools=""
if [ -d "$sdk/build-tools" ]; then
  tools_name="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -V | tail -n 1)"
  [ -z "$tools_name" ] || tools="$sdk/build-tools/$tools_name"
fi
[ -x "$tools/apksigner" ] && [ -x "$tools/aapt2" ] || die "no encuentro apksigner y aapt2 en $sdk/build-tools"

sign_report="$("$tools/apksigner" verify --verbose --print-certs "$apk" 2>&1)" || die "apksigner no valida la firma del APK: $sign_report"
cert=""
while IFS= read -r line; do
  if [[ $line =~ certificate\ SHA-256\ digest:\ ([0-9a-fA-F]{64})$ ]]; then cert="${BASH_REMATCH[1],,}"; break; fi
done <<< "$sign_report"
[ -n "$cert" ] || die "no pude leer la huella del certificado del APK"
if [[ $sign_report == *"CN=Android Debug"* ]]; then die "el APK está firmado con la llave de DEPURACIÓN: no se publica"; fi
if [ -n "$cert_pin" ] && [ "$cert" != "$cert_pin" ]; then die "la huella del certificado ($cert) no es la esperada (FINANZAS_CERT_SHA256)"; fi

badging="$("$tools/aapt2" dump badging "$apk")"
version="" code="" min_sdk="" pkg=""
while IFS= read -r line; do
  if [[ $line =~ ^package:\ name=\'([^\']+)\'\ versionCode=\'([0-9]+)\'\ versionName=\'([^\']+)\' ]]; then pkg="${BASH_REMATCH[1]}"; code="${BASH_REMATCH[2]}"; version="${BASH_REMATCH[3]}"; fi
  if [[ $line =~ ^minSdkVersion:\'([0-9]+)\'$ ]]; then min_sdk="${BASH_REMATCH[1]}"; fi
done <<< "$badging"
[ "$pkg" = "com.sebasmoralesd.finanzas" ] || die "el paquete del APK no es el esperado: '$pkg'"
matches "$version" '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$' || die "la versión '$version' no es X.Y.Z (app.config.ts)"
matches "$code" '^[1-9][0-9]{0,8}$' || die "versionCode no válido: '$code'"
matches "$min_sdk" '^[0-9]{2}$' || die "minSdk no válido: '$min_sdk'"

# --- 4. Dejar el APK y el manifiesto ----------------------------------------------------------------------------------
file="finanzas-$version-$code.apk"
sha="$(sha256sum "$apk" | cut -d' ' -f1)"
size="$(stat -c %s "$apk")"
matches "$sha" '^[0-9a-f]{64}$' || die "sha256sum devolvió algo inesperado"
date_bogota="$(TZ=America/Bogota date +%F)"
mkdir -p "$out"
if [ -f "$out/$file" ] && [ "$(sha256sum "$out/$file" | cut -d' ' -f1)" != "$sha" ]; then
  log "AVISO: $out/$file ya existía con OTRO contenido; sube android.versionCode en app.config.ts antes de publicar (el servidor no sobrescribe una versión)"
fi
cp -- "$apk" "$out/.$file.tmp" && mv -f -- "$out/.$file.tmp" "$out/$file"
printf '{\n  "version": "%s",\n  "versionCode": %s,\n  "size": %s,\n  "sha256": "%s",\n  "minSdk": %s,\n  "date": "%s",\n  "file": "%s"\n}\n' \
  "$version" "$code" "$size" "$sha" "$min_sdk" "$date_bogota" "$file" > "$out/.finanzas.json.tmp"
mv -f -- "$out/.finanzas.json.tmp" "$out/finanzas.json"

log "listo: $out/$file"
log "  versión $version (código $code), $size bytes, minSdk $min_sdk, $date_bogota"
log "  SHA-256 del APK:         $sha"
log "  SHA-256 del certificado: $cert   (guárdala: un APK firmado con otra llave no actualiza este)"
log "Siguiente (en el repositorio del CV): deploy/bin/ship.sh apk cvvps --from $out"
