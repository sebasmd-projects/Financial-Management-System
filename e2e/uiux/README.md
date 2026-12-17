# Suite UI/UX del FMS (Gherkin + Playwright)

Escenarios en **Gherkin en español** (`features/*.feature`) que corren con [`playwright-bdd`](https://vitalets.github.io/playwright-bdd/)
sobre Playwright, con el patrón **Page Object** (`pages/fms.ts`) y pasos genéricos reutilizables (`steps/`). Sirve como **humo**
(`@smoke`, minutos) y como **regresión** (`@regression`, todo), contra **Django y fms-web reales** y un PostgreSQL 16 desechable.
Cada paso de cada escenario deja una **captura**; el informe las recoge en una galería y en un `REPORT.md`.

## Un solo comando

```bash
cd e2e/uiux
./run-uiux.sh --tag @smoke        # humo local: pantallas principales, en/es, oscuro, 390 px y 1440 px
./run-uiux.sh --tag @regression   # todo (≈ 40–60 min): vacíos, formularios vacíos, altas (3+ de cada), editar/eliminar/restaurar, teclado, derivados
```

Hace, en este orden: instala dependencias (`npm ci`, Chromium) → localiza el backend del CV → levanta PostgreSQL 16 (**Docker** si hay; si no,
el **local** en 5432 con `postgres/postgres`) → **vacía y migra** una base `cv_e2e_fms_uiux` → **siembra** cuentas y datos →
construye y arranca Django (`uvicorn`, puerto 8110) y `fms-web` (puerto 3110) → entra con cada cuenta (**login real: contraseña + TOTP**) →
corre las etiquetas → escribe el informe → para los servidores.

### Requisitos

* Node 22, `uv` (Python 3.12), y **uno** de: Docker o PostgreSQL 16 local.
* El repositorio del **CV** (donde vive Django) clonado **al lado** de este (`../cv-all-in-one-resume`), o `CV_REPO=/ruta`.
  La suite solo **lee** ese repositorio: no lo modifica.
* WSL/Ubuntu: `sudo apt install postgresql` + `sudo service postgresql start` si no usas Docker (la base se crea sola).

### Opciones

| Opción | Efecto |
|---|---|
| `--tag EXPR` | Etiquetas de Cucumber: `@smoke`, `@regression`, `"@regression and @create"`, `"@empty or @empty-forms"`… |
| `--project desktop\|mobile` | Solo 1440×900 o solo 390×844 (por defecto los dos; en móvil corren los `@responsive`) |
| `--headed` | Muestra el navegador |
| `--keep` / `--reuse` | Deja Django y la web arriba / los reutiliza (iterar sin reconstruir ni resembrar) |
| `--skip-build` | Reutiliza el build de `fms-web` |
| `--list` | Solo lista los escenarios que casan |

## Etiquetas

| Etiqueta | Significado |
|---|---|
| `@smoke` | Camino crítico, minutos. Los `@readonly` además valen contra un sitio desplegado |
| `@regression` | Todo, incluidos los estados vacíos y las altas |
| `@readonly` | No escribe nada |
| `@responsive` | Corre también a 390 px (el resto, solo a 1440 px) |
| `@empty`, `@empty-forms` | Cuenta vacía: cada pantalla, y cada formulario con todo vacío / solo espacios / obligatorio vacío con opcionales llenos |
| `@create`, `@edit-delete`, `@derived`, `@activation`, `@keyboard`, `@ux`, `@dark` | Áreas |
| `@as-vacio`, `@as-crea`, `@as-demo`, `@as-nuevo` | Con qué cuenta de prueba corre el escenario |
| `@demo-data`, `@local-only` | Necesitan los datos sembrados o una cuenta vacía (solo local; se excluyen en modo remoto) |
| `@known-bug` | Reservada para un fallo ya documentado que se deja en rojo (hoy no hay) |

## Cuentas y datos sembrados (sintéticos, deterministas, idempotentes)

`support/seed_users.py` (se ejecuta con `manage.py shell` del CV; **se niega a tocar una base cuyo nombre no lleve `e2e`**) crea, con correo
verificado, contraseña de prueba y **TOTP de secreto fijo de prueba** (`support/env.ts`; público a propósito, no protege nada fuera de esta base):

| Cuenta | Estado | Para qué |
|---|---|---|
| `vacio@example.test` | FMS activo, sin datos | Combinaciones de vacíos (nunca guarda nada) |
| `crea@example.test` | FMS activo, sin datos | Las altas, edición, papelera y derivados (en serie, en este orden) |
| `demo@example.test` | FMS activo + datos (`support/seed-data.ts`, por la API real) | Humo con datos: 3 cuentas, categorías, etiquetas, centros de costo, 3 movimientos, 3 tarjetas, 3 créditos, 3 deudas, 3 recurrencias, 1 presupuesto, 3 metas |
| `nuevo@example.test` | FMS **sin activar** | El flujo de activación (consentimiento) |

## Contra un sitio ya desplegado (SOLO LECTURA)

```bash
export UIUX_EMAIL='tu@correo' UIUX_PASSWORD='…' UIUX_TOTP_SECRET='BASE32DEL2FA'   # solo en tu entorno: nunca en git
./run-uiux.sh --base-url https://tu-dominio --tag @smoke
```

Fuerza `@readonly` y excluye `@demo-data`; no levanta nada ni siembra; entra con **tu** cuenta (un inicio de sesión normal) y **el navegador
aborta cualquier POST/PATCH/PUT/DELETE** a `/api/fms/` y `/_allauth/` (y lo cuenta). Las capturas de ese modo **muestran tus datos reales**: no las
compartas. Sigue la regla del humo de producción del CV (`SMOKE_MUTATE` no existe aquí: esta suite nunca muta un sitio remoto).

## El informe

Tras cada ejecución, en `report/` (ignorado por git):

* `REPORT.md` — tabla de escenarios (estado, etiquetas, enlaces a la primera y la última captura).
* `gallery.html` — **la captura de cada paso de cada escenario**, ábrelo con doble clic (sin servidor).
* `html/` — informe de Playwright (`npx playwright show-report report/html`): trazas de los fallos y adjuntos.
* `shots/<vista>/<característica>/<escenario>/NN-paso.png` — las capturas sueltas.

## Qué comprueba cada flujo (UI/UX)

Etiquetas y mensajes **por campo** visibles, `aria-invalid` y mensaje enlazado por `aria-describedby`; el foco pasa al primer campo con error (`@ux`);
formulario completo **solo con teclado** (Tab hasta el botón, Enter, escribir, Enter); axe (WCAG 2 A/AA: sin `serious`/`critical`); sin desborde horizontal
y diálogos que caben a **390 px y 1440 px**; estados vacíos con mensaje; es/en en los humos; tema claro y oscuro (`prefers-color-scheme`);
nada guardado cuando el formulario es inválido; ningún 5xx ni excepción de página; ninguna petición de la API que falle.

## Añadir un escenario

1. Escribe el `.feature` (Esquema del escenario + Ejemplos con una fila por variante) reutilizando los pasos de `steps/*.steps.ts`
   (`abro la pantalla`, `abro el formulario`, `completo los campos "Campo=valor; …"`, `guardo con`, `veo … en la lista`…).
2. Pantallas nuevas: `support/screens.ts` (ids de `src/nav/routes.ts`) y `support/names.ts` (nombre en español).
3. `./run-uiux.sh --tag @tu-etiqueta --list` para verlo; luego sin `--list`.

## Notas

* Un solo worker y en serie: las altas comparten la cuenta `crea` y los listados dependen del orden.
* El `next build` de la web lleva la URL de Django (reescritura `/api/fms/` y `/_allauth/`), por eso se construye en cada ejecución (o `--skip-build`).
* Los importes de la suite son cadenas decimales y los datos, sintéticos (`example.test`). No hay secretos en el repositorio: el TOTP de
  `support/env.ts` es solo de la base desechable.
