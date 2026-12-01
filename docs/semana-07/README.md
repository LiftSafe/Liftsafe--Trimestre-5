# Semana 7 — Los flujos críticos de LiftSafe en E2E

Tema común: todo el grupo trabaja **E2E** (columna S7 de la matriz; no cuenta para la rotación).

## Los 3 flujos críticos (y por qué)

| # | Flujo | Por qué es crítico | Archivo |
|---|---|---|---|
| 1 | **Iniciar sesión y acceso por rol** | Es la puerta de toda la app y controla el **acceso**: si falla nadie trabaja, y si deja ver pantallas de otro rol se exponen datos personales de los clientes. | `e2e/tests/flujo1-acceso.spec.js` |
| 2 | **El asesor registra un cliente** | Mueve **datos personales** (nombre, documento, correo, teléfono, contraseña) y es la entrada de los clientes: sin clientes no hay ascensores, solicitudes ni inspecciones. | `e2e/tests/flujo2-crear-cliente.spec.js` |
| 3 | **El cliente solicita la inspección de su ascensor** | Es lo que el cliente hace en la app y el inicio de todo el trabajo de la empresa (programar → inspeccionar → informar). Es el flujo que se muestra en la sustentación. | `e2e/tests/flujo3-solicitud.spec.js` |

Reparto sugerido (5 integrantes): un flujo por persona y la cuarta y quinta persona se reparten la Parte 3 (`tiempos.spec.js`).

## Parte 2 — Base de la suite

- `e2e/playwright.config.js`: `baseURL`, reporte HTML, `trace: 'on-first-retry'`, proyecto `setup` + `chromium`.
- **BD de pruebas, nunca la de desarrollo.** El backend E2E corre en el puerto **8001** con `DB_NAME=liftsafe_test` (el frontend E2E en el **5174**, apuntando a ese backend). La base se crea desde cero en cada corrida con `e2e/db/01-esquema.sql` (estructura sin datos personales) y `e2e/db/02-semilla-e2e.sql` (3 personas inventadas, correos `*.e2e@example.com`).
  - Con Docker: el `docker-compose.test.yml` de la **semana 6** (MySQL 8.0, puerto 3307, datos en memoria). Después de levantarlo, `e2e/db/preparar_bd.py` carga el esquema completo y los usuarios E2E.
  - Sin Docker: la misma `liftsafe_test` dentro del MySQL de XAMPP (3306), creada por `e2e/db/preparar_bd.py` con un usuario `liftsafe_e2e` que solo ve esa base.
  - Si el backend apuntara por error a `liftsafe_db`, `auth.setup.js` falla de una vez: los usuarios `*.e2e@example.com` solo existen en `liftsafe_test`.
- **Sesión preparada una sola vez** (`tests/auth.setup.js`): login **por API** de admin, asesor y cliente. LiftSafe guarda la sesión en `sessionStorage` (que el `storageState` de Playwright no guarda), así que se aplica la receta "session storage" de la guía *Authentication*: se guarda el token en `.auth/<rol>.json` y `support/fixtures.js` lo inyecta con `addInitScript` antes de que cargue la app. El único flujo que pasa por el formulario de login es el 1, porque es justo lo que prueba.
- **Datos por API con valores únicos** (`support/fixtures.js` → `datos.crearCliente()`, `datos.crearAscensorDelCliente()`), con `unico()` (hora + pid + contador + azar): dos tests en paralelo o `--repeat-each=5` nunca chocan.
- **Objetos de página sin aserciones**: `e2e/pages/LoginPage.js`, `UsuariosPage.js`, `SolicitudesPage.js`.
- **Locators accesibles** (`getByRole`, `getByLabel`), ningún `getByTestId` ni `waitForTimeout`.
- **Defecto de accesibilidad corregido**: las cajas de búsqueda (`SearchBar`) no tenían nombre accesible; ahora usan el placeholder como `aria-label` (con su test unitario).

| Flujo | Caso feliz | Casos de error visibles |
|---|---|---|
| 1 | El asesor inicia sesión y ve solo su menú | Contraseña incorrecta (401 real) · El cliente abre `/dashboard/usuarios` (permiso denegado) y vuelve a su inicio |
| 2 | Crea el cliente y aparece en la lista con rol Cliente | Correo ya registrado (409 real) · Contraseñas distintas (no sale ninguna petición) |
| 3 | Crea la solicitud y queda Pendiente | Fecha pasada · Sin elegir ascensor |

## Parte 3 — Defectos de tiempos (`e2e/tests/tiempos.spec.js`)

El retraso va dentro del manejador de `page.route` (simula un servidor lento): **1,5 s** en los POST y **2,5–3 s** en los GET.

| Prueba | Qué se hizo | Resultado |
|---|---|---|
| Doble envío · login | `dblclick` en "Iniciar sesión" con el POST retrasado | Sale **1** petición. Sin defecto: el botón se deshabilita mientras espera. |
| Doble envío · crear cliente | `dblclick` en "Crear cliente"; se cuentan POST y registros en la BD | **1** POST y **1** cliente en la BD. Sin defecto en la pantalla; el mutante M4 destapó uno en el backend (DEF-S7-02). |
| Doble envío · crear solicitud | `dblclick` en "Crear"; se cuentan POST y solicitudes del ascensor en la BD | **1** POST y **1** solicitud. Sin defecto. |
| Red lenta · lista de usuarios | La 1.ª carga tarda 3 s y llega DESPUÉS de crear un cliente: ¿pisa la lista nueva? | No la pisa: `useDashboardData` descarta la respuesta vieja. Sin defecto. |
| Red lenta · ascensores del cliente | Con `/ascensores/listado` lento, ¿se puede abrir la solicitud antes de tener los ascensores? | No: se ve el indicador de carga y el botón "Nueva solicitud" aparece cuando ya están. Sin defecto. |
| **Hora del día** · fecha de hoy a las 10 p. m. | `page.clock` fija el navegador a las 22:00 de Bogotá | **DEFECTO encontrado y corregido** (abajo) |

### DEF-S7-01 — "Hoy" calculado en UTC (corregido)

La app calculaba la fecha de hoy con `new Date().toISOString().slice(0, 10)`, que es la fecha **UTC**. En Colombia (UTC-5), desde las **7:00 p. m.** eso ya es el día siguiente: el formulario rechazaba la fecha de hoy con "No se puede seleccionar una fecha anterior a hoy" y el mínimo del calendario saltaba a mañana. Afectaba Solicitudes, Inspecciones, Inicio del Coordinador y asignaciones del Administrador (10 lugares).

- Reproducción: `tiempos.spec.js › flujo 3: a las 10 p. m. acepta la fecha de hoy` (falla siempre sin la corrección).
- Corrección: `src/utils/fechas.js` (`hoyLocal()`), con `fechas.test.js`.

### DEF-S7-02 — Dos envíos simultáneos del mismo cliente daban error 500 (corregido)

Al quitar `disabled={saving}` (mutante M4) salen 2 POST con el mismo correo: los dos pasan la validación "¿ya existe?" y el segundo choca con el índice único de MySQL (`IntegrityError 1062`) → **500**. La pantalla ya lo evita, pero cualquier cliente de la API (o una red que reintente) lo provoca.

- Corrección: `app/routes/usuarios.py` atrapa el `IntegrityError`, deshace la transacción y responde **409 "El correo ya está registrado"**.
- Prueba: `tests/test_api_usuarios_doble_envio.py`.

## Mutantes (uno por flujo + uno de tiempos)

Tarea `LiftSafe: S7 - mutantes` (`.vscode/semana7.ps1 -Modo mutantes`): rompe una cosa, corre el E2E que debe detectarla y deja el archivo como estaba. Evidencia: `evidencias/mutantes.txt`.

| Mutante | Cambio en la app | Test que lo detecta | Mensaje |
|---|---|---|---|
| M1 · flujo 1 | Botón "Iniciar sesión" → "Entrar" (texto) | `con una contraseña incorrecta muestra el error y no entra` | `locator.click: Test timeout of 30000ms exceeded` (no encuentra el botón por su nombre) |
| M2 · flujo 2 | Se quita la validación de contraseñas iguales | `si las contraseñas no coinciden avisa sin enviar nada al servidor` | `expect(locator).toHaveText` · Expected: "Las contraseñas no coinciden" · element(s) not found |
| M3 · flujo 3 | Se quita la validación "Selecciona un ascensor" | `si no elige ascensor le pide elegirlo` | `expect(locator).toBeVisible()` · element(s) not found |
| M4 · tiempos | Se quita `disabled={saving}` del botón "Crear cliente" | `doble clic en "Crear cliente" crea un solo cliente` | `Expected length: 1 · Received length: 2` (dos POST /usuarios). Destapó DEF-S7-02. |

## Estabilidad

`pnpm exec playwright test --repeat-each=5` → **113 passed** (3 de preparación + 22 tests × 5), en paralelo, sin reintentos y sin `waitForTimeout`. Evidencia: `evidencias/e2e-repeat-each-5.txt`.

## Parte 4 — Cierre y umbral del 75 %

| Parte | Cobertura real | Umbral nuevo |
|---|---|---|
| Frontend (Vitest, líneas) | **75,60 %** (antes 58,09 %) · 585 tests | `lines: 75` en `vite.config.js` |
| Backend (pytest, total) | **76,13 %** (antes 66,05 %) · 388 tests | `fail_under = 76` en `pyproject.toml` |

Evidencias: `evidencias/frontend-vitest.txt` y `evidencias/backend-pytest.txt`.

Tests agregados para llegar al umbral:
- Frontend: `Elevators.test.jsx`, `Buildings.test.jsx`, `Reports.test.jsx`, `Solicitudes.test.jsx`, `fechas.test.js` y 2 casos de `SearchBar`.
- Backend (API con sesión falsa, técnicas de las semanas 2 y 4): `test_api_usuarios_doble_envio.py`, `test_api_solicitudes.py`, `test_api_observaciones.py`, `test_api_usuario_ascensor.py`, `test_api_dashboard.py`, `test_api_checklist.py`.

## Cómo se corre

```powershell
# 1) BD de pruebas — con Docker (semana 6):
docker compose -f docker-compose.test.yml up -d --wait
$env:E2E_DB_PORT="3307"; $env:E2E_ROOT_PASSWORD="test_root"
liftsafe-backend\.venv\Scripts\python.exe e2e\db\preparar_bd.py
#    — o sin Docker, en el MySQL de XAMPP (root sin clave):
liftsafe-backend\.venv\Scripts\python.exe e2e\db\preparar_bd.py

# 2) Correr la suite (el backend E2E toma la conexión de E2E_DB_*)
$env:E2E_DB_USER="liftsafe_e2e"; $env:E2E_DB_PASSWORD="e2e_clave_pruebas"   # solo en el caso XAMPP
$env:E2E_DB_PORT="3306"                                                      # solo en el caso XAMPP
cd e2e
pnpm exec playwright test --repeat-each=5
```

## Preparación para el vocero aleatorio

- **¿Qué espera Playwright antes de cada acción?** Antes de `click`/`fill` espera a que el elemento exista, sea visible, esté estable, habilitado y reciba eventos (*actionability checks*). Las aserciones web-first (`await expect(locator).toBeVisible()`, `toHaveText`, `toHaveCount`, `toHaveURL`) **reintentan** hasta que se cumplen o pasa el timeout (5 s).
- **Lectura única**: `expect(await usuarios.fila(correo).count()).toBe(1)` lee **una sola vez**: si la tabla todavía no recargó tras crear el cliente, lee 0 y falla aunque un instante después estaría bien (test inestable).
- **¿Cómo prepara sus datos?** Por API, con valores únicos (`unico()`): si el mismo test corre dos veces en paralelo, cada uno crea su propio correo/ascensor y busca solo el suyo, así no chocan. Con datos fijos, el segundo fallaría por "El correo ya está registrado" o vería filas del otro.
