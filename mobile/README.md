# FMS móvil: app Android «Finanzas» (FMS-4)

React Native con **Expo SDK 58** (React Native 0.88, Expo Router). Habla con la **misma API** que la web (`/api/fms/v1/`) y con el cliente `app` de
allauth (`/_allauth/app/v1/`) del backend del CV. Paquete `com.sebasmoralesd.finanzas`. Android primero.

**Distribución**: un **APK firmado de descarga directa**. Sin tiendas, sin EAS, sin cuenta de Expo y sin el servicio de push de Expo. Se compila en
tu máquina con `expo prebuild` + Gradle (más abajo). Las notificaciones van por FCM directo.

Estado de esta entrega: base (`core/` compartido con la web), sesión + bloqueo (entrar con contraseña y código, «Recordarme», activar el FMS y el segundo
factor, dispositivos, reautenticación, bloqueo biométrico) y, encima, **Resumen, alta rápida, movimientos y avisos** (más abajo). Lo demás del FMS (cuentas y
tarjetas, pagos, créditos, presupuestos, informes, configuración) dice «Disponible en la web» en la pestaña «Más».

## Reglas que no se rompen (las vigilan `eslint.config.mjs` y `guards.test.ts`)

* **Nada financiero en disco.** Lo único que se guarda es el **token de sesión**, en `expo-secure-store` (Keystore de Android) con
  `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, y **solo si se marca «Recordarme»**. Todo lo demás vive en memoria y se borra al bloquear o cerrar sesión. Sin
  AsyncStorage, MMKV, SQLite, `expo-file-system`, ni analítica o reporte de fallos. Android `allowBackup: false`. **Portapapeles**: una sola excepción (propietario, 2026-12-15), copiar un dato sensible
  que se acaba de ver con el ojito, solo desde `src/ui/clipboard.ts` (`expo-clipboard`), que lo vacía a los 30 segundos si aún tiene lo copiado.
* **Un módulo por API sensible**: el llavero solo en `src/auth/token-store.ts`, la biometría solo en `src/lock/biometric.ts`, la captura de
  pantalla solo en `src/lock/privacy-shield.tsx`, las peticiones solo por `src/api/http.ts`.
* **Dinero = cadenas decimales** y `BigInt` (`core/money.ts`, compartido con la web). Nunca `Number`, `parseFloat`, `toFixed` ni `Intl.NumberFormat`.
* **Sin montos en rutas ni enlaces profundos**: las rutas no llevan parámetros (`src/auth/routes.ts`). Lo que pasa de una pantalla a otra (la plantilla de un atajo) va
  por un almacén **en memoria** (`features/quick-add/store.ts`), y los enlaces `finanzas://…` pasan por una lista blanca que descarta toda consulta (`src/nav/deeplink.ts`).
* **Nada en la URL de una petición que sea un monto** (`features/common/paths.ts` lanza si una clave lo parece). Los filtros con montos van en el cuerpo de `POST movements/search`.
* **Todo lo que la persona ve vive en memoria y se borra al bloquear o cerrar sesión** (`features/common/memory.ts`): ámbito, ojo de «ocultar montos», borrador, claves de idempotencia.
* **Una `Idempotency-Key` por intención** de la persona, con `expo-crypto` (`src/api/ids.ts`).
* Bogotá es **UTC−5 fijo** en `core/dates.ts` (Hermes no siempre trae datos de zonas horarias).

## Sesión y bloqueo

| Qué | Cómo |
|---|---|
| Entrar | `POST auth/login` (correo o usuario + contraseña). Si falta el segundo factor: `auth/2fa/authenticate` (visitantes) o `auth/staff/otp` (personal), con TOTP o código de recuperación |
| «Recordarme» | Manda `X-Remember-Me: 1` (el servidor renueva la sesión al usarla) **y** guarda el token en el llavero. Sin marcarlo, el token solo está en memoria: al cerrar la app hay que entrar de nuevo |
| Dispositivo | Cada petición de entrada declara `X-Device-Platform`, `X-Device-Model` (modelo, no el nombre que le pusiste al teléfono) y `X-App-Version`; el servidor lo lista en «Dispositivos» |
| Activar el FMS | Pantalla `setup`: activar un TOTP si la cuenta no tiene (`account/authenticators/totp`; se muestra la clave y un enlace `otpauth://`, más los códigos de recuperación), aceptar términos y privacidad (`POST /activation`). El personal activa su segundo factor por consola, no desde la app |
| Bloqueo | Huella, rostro o PIN del teléfono al **abrir en frío** y tras **60 s en segundo plano** (`src/lock/policy.ts`). Sin ningún bloqueo de pantalla en el teléfono, la app no se usa. Con «Recordarme», el token ni siquiera se lee del llavero hasta que desbloqueas |
| Privacidad | `FLAG_SECURE` en toda la app (sin capturas, grabación ni miniatura en recientes) y un velo opaco cuando la app no está en primer plano |
| Reautenticación | El FMS contesta `403 reauthentication_required` (allauth: `401` con el flujo `reauthenticate`/`mfa_reauthenticate`): la app pide la contraseña o un código, llama a `auth/reauthenticate` o `auth/2fa/reauthenticate` y **repite la petición** una vez (con la misma `Idempotency-Key`) |
| Sesión terminada | `401 device_expired`, `device_revoked` o `invalid_token` del FMS, o `410` de allauth: se borra todo, se vuelve a la entrada y se dice por qué |
| Dispositivos | Lista, cerrar uno y «cerrar las demás» (con reautenticación). Cerrar el propio es cerrar sesión |

## Pantallas

| Pestaña | Qué hace |
|---|---|
| **Resumen** (`(app)/(tabs)/home.tsx`) | El tablero del servidor (`GET dashboard`): *Te queda*, gastado, disponible hoy, liquidez 15/30/60/90, riel de próximos pagos, rejilla de gastos fijos, atajos y la alerta más urgente. Selector de periodo (12 meses), ojo de «ocultar montos» y ámbito **Personal / Hogar / Ambos** (Hogar: `households/{id}/dashboard`; Ambos: `GET summary?scope=both`). Montos con `<Money>` (`core/money`, `•••••` al ocultar, el lector dice «monto oculto») |
| **+ Nuevo movimiento** (`(app)/quick-add.tsx`) | Hoja con el **teclado numérico propio** (nunca el del sistema): el monto es una cadena decimal (`features/quick-add/keypad-logic.ts`). Un atajo del Resumen la abre con monto, descripción y categoría **desde memoria**: atajo → «Guardar» son dos toques. Una `Idempotency-Key` por intención: «Reintentar» reenvía **la misma** clave mientras no cambie lo enviado. Egreso e ingreso; la transferencia se hace en la web |
| **Datos del pago** (hoja del Resumen, `features/info/`) | Tocar un gasto fijo abre las notas y los datos de su recurrencia (referencia de pago, usuario del portal, dirección para pagar —se abre fuera de la app, solo https— y la clave oculta): `GET occurrences/{id}` → `GET recurrences/{id}`. El ojito (`POST …/info/{id}/reveal`, con reautenticación si hace falta) muestra un valor sensible 20 segundos (se oculta antes al pasar la app a segundo plano), «Copiar» lo manda al portapapeles (se limpia a los 30 s). Solo lectura: editar las notas se hace en la web. Solo en lo personal |
| **Movimientos** (`(app)/(tabs)/movements.tsx`) | Historial agrupado por día con neto, filtros (tipo, estado, periodo, cuenta, monto mínimo y máximo con el mismo teclado) por `POST movements/search`, «Cargar más» |
| **Avisos** (`(app)/(tabs)/notifications.tsx`) | Centro de avisos: Hoy / Esta semana / Anteriores, leído, «Marcar todo», **Posponer** y **Marcar pagado** (gasto fijo: paga lo que falta con confirmación y clave de idempotencia; tarjeta y cuota de préstamo dicen «Pagar en la web») |
| **Extractos** (`(app)/statements.tsx`, desde «Más») | Meses cerrados y proyectados de tus tarjetas (`GET cards/statements/timeline`): selector de mes, barras desplazables (la proyectada con borde discontinuo y «estimado»), «Gráfica» a tabla, Todos / Por tarjeta, líneas con detalle. «Abonar» dice «Disponible en la web». La lógica es `core/statements.ts` (compartida con la web) |
| **Conexiones de correo** (`(app)/connections.tsx`, «Más») | Bancos por correo, solo lectura (`docs/bank-integration-plan.md`, M1): lista con salud, asistente (dirección única mostrada **una vez** como texto seleccionable —la app no tiene portapapeles—, filtro paso a paso, código de Gmail, monto mínimo, «Comprobar»), pausar, rotar y borrar con reautenticación (el cliente abre el aviso y repite la petición). Los interruptores de **Nequi y Nu** solo existen aquí: encender crea la conexión, apagar la pausa. Sin permisos nuevos. Lógica en `core/sync.ts` |
| **Por revisar** (`(app)/review.tsx`, «Más»; el aviso push de un movimiento propuesto abre esta pantalla) | Propuestas leídas del correo (M2): Aprobar, Modificar (todos los campos, el monto incluido; se envía solo lo que cambió), Descartar y Deshacer, y «Ir al correo» (se abre fuera de la app, solo HTTPS a un servidor de correo conocido: `nav/deeplink.ts::sanitizeMailLink`; el correo nunca se muestra). El número va en la insignia de «Más» |
| **Reglas de autoconfirmación** (`(app)/rules.tsx`, «Más») | Lista con la condición en lenguaje de persona, pausar, reactivar, borrar y sugerencias (aceptar o descartar). Crear o editar a mano se hace en la web. En un Hogar son las reglas del hogar (el visor las ve sin botones) |
| **Más** | «Disponible en la web» para lo que falta, seguridad, dispositivos y cerrar sesión |

## Avisos push (FCM directo)

* El permiso del sistema **solo se pide cuando la persona toca «Activar avisos»** en el centro de avisos (nunca al abrir). Al abrir, si el permiso ya está concedido, se
  sincroniza el token; si no, no se pregunta nada. Sin permiso todo llega dentro de la app; con «no volver a preguntar» la banda manda a Ajustes.
* Token **nativo** de FCM (`getDevicePushTokenAsync`; nada de `getExpoPushTokenAsync`): `PUT push/endpoints/fcm` (idempotente, un token por dispositivo) y, si el servidor lo
  tiene apagado, `PATCH notification-prefs {push_enabled: true}`. El token no se guarda ni se escribe en ningún registro. Si Firebase lo rota, se registra el nuevo.
* **Cerrar sesión revoca el destino** (`DELETE push/endpoints/{id}`; con la sesión recordada se busca el `fcm` de este dispositivo en `GET push/endpoints`). Revocar el dispositivo
  desde el servidor también lo borra.
* Canales de Android (diseño §3.16): `due` (Vencimientos, alta; es el canal por defecto de FCM), `confirm`, `alerts`, `digest` (baja) y `security` (alta). El servidor manda por
  `due` o `security`.
* **Tocar un aviso**: la carga lleva **solo ids** (`type`, `notification_id`, `object_kind`, `object_id`). `routing.ts` valida su forma, la app **no navega a la `path`** del
  servidor: guarda los ids en memoria (`pending.ts`) y abre `/notifications` (ruta literal) **cuando la sesión esté lista**, es decir, después de desbloquear; el aviso llega resaltado.
  El texto del aviso lo decide el servidor (sin cifras salvo que la persona lo haya pedido allí); la app nunca lo lee.
* `expo-notifications` solo lo importa `src/features/notifications/native.ts` (ESLint y `guards.test.ts`).

## Desarrollo

```bash
cd mobile && npm ci --ignore-scripts
npm run lint && npm run typecheck && npm test      # sin dispositivo
npx expo-doctor && npx expo export --platform android
```

Para probar en un emulador con el backend local (`http://10.0.2.2:8000` es el `localhost` de tu máquina; solo se admite `http` en depuración):

```bash
FMS_API_ORIGIN=http://10.0.2.2:8000 npx expo run:android      # necesita Android SDK y un emulador
```

`core/` (en la raíz del repositorio, fuera de `mobile/`) es código sin dependencias que comparten la web y la app: dinero, fechas y el cliente de la API.
Metro lo ve por `metro.config.js`; los tipos del contrato salen de `core/api/openapi-fms.yaml` (`npm run api:types` en la raíz).

## Compilar el APK firmado (en tu máquina)

Requisitos: Node 22, **JDK 17 o 21**, Android SDK (`ANDROID_HOME`; Gradle baja la plataforma y las build-tools que pida si aceptas las licencias con
`sdkmanager --licenses`). Gradle 9.4.1 lo baja el propio wrapper.

### 1. Crear la llave de firma (una sola vez)

```bash
mkdir -p ~/.fms-android
keytool -genkeypair -v -keystore ~/.fms-android/finanzas-release.jks -alias finanzas \
  -keyalg RSA -keysize 4096 -validity 10000
```

Guarda el `.jks` y sus dos contraseñas **fuera de este equipo también** (gestor de contraseñas y una copia sin conexión). Android solo actualiza una app instalada
si el APK nuevo está firmado con la **misma llave**; si la pierdes tendrás que desinstalar e instalar de nuevo (no se pierde ningún dato: todo está en el servidor).
**Nunca** la subas al repositorio (`.gitignore` ya excluye `*.jks`, `*.keystore` y `keystore.properties`).

Crea `mobile/keystore.properties` (también ignorado por git):

```properties
storeFile=/home/tu-usuario/.fms-android/finanzas-release.jks
storePassword=…
keyAlias=finanzas
keyPassword=…
```

El plugin `plugins/release-signing.js` hace que el release use esta llave y **se niega a compilar** si el archivo no existe (el valor por defecto de Expo sería
la llave de depuración, que cualquiera tiene).

### 2. Compilar

```bash
cd mobile
npm ci --ignore-scripts
# Opcional: otro origen del sitio. Por defecto https://sebasmoralesd.com (se fija al compilar, en app.config.ts).
# export FMS_API_ORIGIN=https://sebasmoralesd.com
npm run prebuild                       # expo prebuild --platform android --clean → genera android/ (no se versiona)
node scripts/check-prebuild.mjs        # el release va firmado con tu llave; allowBackup y permisos como se espera
cd android && ./gradlew assembleRelease
```

El APK queda en `mobile/android/app/build/outputs/apk/release/app-release.apk`. Compruébalo antes de repartirlo:

```bash
"$ANDROID_HOME"/build-tools/<versión>/apksigner verify --print-certs app-release.apk   # el SHA-256 del certificado debe ser el de TU llave
sha256sum app-release.apk                                                              # publícalo junto al enlace de descarga
```

Para actualizar: sube `android.versionCode` (y `version`) en `app.config.ts`, repite los pasos y firma con **la misma llave**. Instalar: abre el APK en el teléfono
(permite «instalar apps desconocidas» para tu navegador) o `adb install -r app-release.apk`.

### Con un solo comando: `scripts/build-apk.sh` (el camino recomendado)

Hace lo de los pasos 1 y 2 de arriba **sin escribir contraseñas en ningún archivo** y deja el APK listo para publicarlo en el sitio. Vive aquí (no en el repositorio del CV)
porque compila `mobile/` y lee su `app.config.ts` y su plugin de firma; el CV solo *entrega* el resultado (`deploy/bin/ship.sh apk`, `DEPLOYMENT.md` §41 del CV).

```bash
export ANDROID_HOME=$HOME/android-sdk                                   # SDK de Android (DEPLOYMENT.md §41.1 del CV: herramientas, licencias, plataforma 36)
export FINANZAS_KEYSTORE=$HOME/.finanzas-android/finanzas-release.jks  # ruta ABSOLUTA, fuera de cualquier repositorio (el script se niega si está dentro de uno)
mobile/scripts/build-apk.sh --check     # JDK 17 a 21, Node 22, SDK, llave y contraseña: sin compilar
mobile/scripts/build-apk.sh             # npm ci + expo prebuild + Gradle + apksigner; pregunta la contraseña del almacén sin mostrarla
```

| Variable | Para qué |
|---|---|
| `FINANZAS_KEYSTORE` | **Obligatoria.** Ruta absoluta del `.jks` (se crea con el `keytool` del paso 1) |
| `FINANZAS_KEYSTORE_PASSWORD` | La contraseña del almacén; si falta y hay terminal, la pregunta |
| `FINANZAS_KEY_ALIAS` / `FINANZAS_KEY_PASSWORD` | Alias (`finanzas`) y contraseña de la llave (por omisión, la del almacén) |
| `FINANZAS_CERT_SHA256` | Opcional y muy recomendable: la huella SHA-256 que **debe** tener el certificado (`keytool -list -v … \| grep SHA256`); con otra llave, no publica nada |
| `FINANZAS_ABIS` | Arquitecturas (`arm64-v8a,armeabi-v7a`: casi todos los teléfonos y un APK mucho más pequeño; añade `x86_64` para un emulador) |
| `FMS_API_ORIGIN` | El sitio que se graba en la app (por omisión `https://sebasmoralesd.com`) |

Qué comprueba antes de dar algo por bueno: que el release **no** está firmado con la llave de depuración, que `apksigner verify` valida la firma, que el paquete es
`com.sebasmoralesd.finanzas`, que la versión es `X.Y.Z`, y (con `FINANZAS_CERT_SHA256`) que el certificado es el tuyo. Las contraseñas viajan por el entorno del proceso a Gradle
(`plugins/release-signing.js` lee `FINANZAS_KEYSTORE…`; sin ellas usa `keystore.properties`, el camino manual). Deja en `mobile/dist/apk/` (ignorado por git):

* `finanzas-<versión>-<versionCode>.apk` (el nombre lleva los dos números: nginx lo sirve con caché de un año y el servidor nunca lo sobrescribe con otro contenido).
* `finanzas.json`: `{ version, versionCode, size, sha256, minSdk, date, file }`, lo que muestra la pantalla `/es/finanzas/app` de la web (`src/features/app-download/manifest.ts`).

Publicar es otro paso, desde el repositorio del CV: `deploy/bin/ship.sh apk cvvps --from ~/fms/mobile/dist/apk --check-url https://sebasmoralesd.com` (`DEPLOYMENT.md` §41.2 del CV).
**Antes de cada versión** sube `android.versionCode` en `app.config.ts`: el servidor rechaza el mismo código con otro contenido.

### 3. `google-services.json` (para los avisos push)

Los avisos van por Firebase Cloud Messaging directo (`expo-notifications`, token nativo de FCM; sin servicio de push de Expo). Sin este archivo la app compila y funciona, pero
no obtiene token (el centro de avisos muestra «No pudimos activar los avisos»). Para activarlos:

1. En la consola de Firebase crea un proyecto y añade una app Android con el paquete **`com.sebasmoralesd.finanzas`**.
2. Descarga `google-services.json` y déjalo en **`mobile/google-services.json`** (ignorado por git), o apunta a otra ruta con `GOOGLE_SERVICES_JSON=/ruta/google-services.json`.
   `app.config.ts` lo incluye solo si existe. La cuenta de servicio del servidor es aparte (`DEPLOYMENT.md` §33 del CV).
3. Repite el `prebuild`.

Sin Firebase, el resto de la app no cambia.

## Dependencias

* **SDK 58** (`expo 58.0.21`): la versión más reciente de Expo (SDK 58.0.0 salió el 2026-09-29) con un parche publicado hace al menos dos semanas. Regla del repositorio:
  toda dependencia, directa o transitiva, con **≥ 2 semanas** de publicada. Se consigue instalando con `npm install --before=<hoy − 14 días>` (los árboles ya van
  resueltos en `package-lock.json`).
* Versiones exactas (sin `^` ni `~`) y bloqueo versionado; **sin workspaces** (Expo fija su React y la web el suyo).
* `expo-doctor` compara con el parche más reciente de cada paquete; los que salieron hace menos de una semana están en `expo.install.exclude` de `package.json` para que no
  fallen. Al subir de parche, quítalos de esa lista a medida que cumplan la semana.
* El `overrides.zod` repite el de la web (aviso de memoria de `zod < 4.6.6`); `npm audit --omit=dev --audit-level=high` corre en CI.

## Qué NO se ha podido comprobar

**Compilado de verdad (2026-12-21)**: `scripts/build-apk.sh` se ejecutó de punta a punta en un contenedor Linux (JDK 21, SDK 36, Gradle 9.4.1): `expo prebuild`, Gradle `assembleRelease`
(arm64-v8a y armeabi-v7a, ≈ 13 min), `apksigner verify`, lectura de versión y `minSdk` con `aapt2`; salió un APK de ≈ 44 MB. Esa compilación se firmó con una llave **desechable de prueba**
(no la tuya): sirve para probar el camino, no se reparte. La compilación de esa ejecución encontró un fallo real del script (`aapt2` imprime `minSdkVersion`, no `sdkVersion`), ya corregido.

Sigue **sin** comprobarse en un teléfono ni emulador: no se ha visto la app en pantalla ni se ha instalado el APK. Revisa a mano en un teléfono real: **Resumen y alta rápida en pantalla** (la geometría del diseño §2.2 a 390×844 y 360×740 no se ha medido; el Resumen se desplaza en vertical), el teclado propio, el permiso de notificaciones de Android 13+, que un aviso FCM real llegue, se vea con el texto genérico y abra el centro de avisos tras desbloquear, el aviso de huella al abrir, el bloqueo a los 60 s, que no se pueda capturar la pantalla
ni ver la miniatura en recientes, el aviso de reautenticación y que `usePreventScreenCapture` no choque con el diálogo de huella.
