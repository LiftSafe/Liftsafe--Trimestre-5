# Matriz de 20 casos de prueba · LiftSafe

ADSO 228118 · ficha 3228973A · Trimestre 6 · 1 de diciembre de 2026

20 casos sobre los flujos principales de la aplicación: **10 positivos** (el sistema hace lo que
debe con datos válidos) y **10 negativos** (el sistema rechaza datos o acciones inválidas y lo dice
con claridad). Cada caso trae los datos, los pasos y el resultado esperado, y la prueba automática
que lo cubre cuando existe. La matriz completa de T6 (35 casos) está en
[t6/05-matriz-casos-de-prueba.md](t6/05-matriz-casos-de-prueba.md).

**Ambiente:** frontend `http://localhost:5173`, backend `http://localhost:8000` y la base de
pruebas `liftsafe_test` (nunca la base real). Los usuarios de prueba `admin.e2e@example.com`,
`asesor.e2e@example.com` y `cliente.e2e@example.com` se crean con la tarea
"LiftSafe: S7 - E2E (suite una vez)"; sus contraseñas están en `e2e/support/datos.js`.

## Resumen

| ID | Tipo | Requisito | Caso |
|---|---|---|---|
| CP-01 | Positivo | RF-001 | Iniciar sesión con datos correctos |
| CP-02 | Negativo | RF-001 | Iniciar sesión con contraseña incorrecta |
| CP-03 | Negativo | RNF-013 | Abrir una pantalla sin permiso |
| CP-04 | Positivo | RF-002 | Registrarse como cliente |
| CP-05 | Negativo | RNF-002 | Registrarse con contraseña débil |
| CP-06 | Negativo | RF-002 | Registrar un correo que ya existe |
| CP-07 | Positivo | RF-020 | El asesor crea un cliente |
| CP-08 | Positivo | RF-019 | El administrador registra un ascensor |
| CP-09 | Positivo | RF-005 | El cliente solicita una inspección |
| CP-10 | Negativo | RF-005 | Solicitud sin elegir ascensor |
| CP-11 | Negativo | RF-005 | Solicitud con fecha que ya pasó |
| CP-12 | Positivo | RF-003 | Recuperar la contraseña con código válido |
| CP-13 | Negativo | RF-003 | Recuperar la contraseña con código inválido |
| CP-14 | Negativo | RF-011 | Cerrar una inspección con ítems sin calificar |
| CP-15 | Negativo | RF-007 | Cerrar con un ítem "No cumple" sin foto |
| CP-16 | Positivo | RF-012 | Firma presencial del cliente |
| CP-17 | Positivo | RF-023 | Aprobar un informe |
| CP-18 | Negativo | RF-023 | Rechazar un informe sin motivo |
| CP-19 | Positivo | RF-024 | Descargar el reporte de productividad |
| CP-20 | Positivo | RNF-012 | La auditoría registra un cambio |

## Casos

| ID | Tipo | Datos de prueba | Pasos | Resultado esperado | Prueba automática | Obtenido (2 dic 2026) |
|---|---|---|---|---|---|---|
| **CP-01** Iniciar sesión con datos correctos | Positivo | Correo `asesor.e2e@example.com` y su contraseña | 1. Abrir `/login`.<br>2. Escribir correo y contraseña.<br>3. Pulsar «Iniciar sesión». | Entra al panel del Asesor. El menú muestra solo Inicio, Solicitudes, Reportes, Usuarios y Mi cuenta. | E2E `flujo1-acceso.spec.js` | ✅ Pasó (automático) |
| **CP-02** Contraseña incorrecta | Negativo | Correo `asesor.e2e@example.com`, contraseña `Incorrecta#1` | 1. Abrir `/login`.<br>2. Escribir los datos.<br>3. Pulsar «Iniciar sesión». | Mensaje «Credenciales incorrectas» (401). Sigue en `/login` y no se guarda ningún token. | E2E `flujo1-acceso.spec.js` | ✅ Pasó (automático) |
| **CP-03** Pantalla sin permiso | Negativo | Sesión de `cliente.e2e@example.com` | 1. Iniciar sesión como Cliente.<br>2. Escribir en la barra `/dashboard/usuarios`. | No muestra Usuarios: vuelve a su inicio. El backend también responde 403 si se llama al API directamente. | E2E `flujo1-acceso.spec.js` · `roles.test.js` | ✅ Pasó (automático) |
| **CP-04** Registrarse como cliente | Positivo | Nombre `Cliente Prueba`, correo nuevo único (ej. `cliente.nuevo.0112@example.com`), documento de 10 dígitos, contraseña `Segura#2026` repetida igual | 1. Abrir `/register`.<br>2. Llenar todos los campos.<br>3. Pulsar «Registrarse». | Cuenta creada con rol Cliente y entra a su panel. La contraseña queda cifrada con AES-256 en la base. | E2E `07-registro-ui-contra-bd-real.spec.js` | ✅ Pasó (automático) |
| **CP-05** Contraseña débil | Negativo | Correo nuevo, contraseña `abc123` | 1. Abrir `/register`.<br>2. Llenar los campos con esa contraseña.<br>3. Pulsar «Registrarse». | No crea la cuenta. Indica lo que falta: mínimo 8 caracteres, una mayúscula y sin dígitos seguidos como `123`. | E2E `04-registro-contrasena-debil.spec.js` · `test_password_validator.py` | ✅ Pasó (automático) |
| **CP-06** Correo repetido | Negativo | Sesión de Asesor, correo de un cliente que ya existe | 1. Usuarios → «Nuevo cliente».<br>2. Llenar el formulario con ese correo.<br>3. Pulsar «Crear cliente». | Mensaje «El correo ya está registrado» (409). El formulario queda abierto con los datos y no se crea un segundo usuario. | E2E `flujo2-crear-cliente.spec.js` · `test_api_usuarios_doble_envio.py` | ✅ Pasó (automático) |
| **CP-07** El asesor crea un cliente | Positivo | Sesión de Asesor; nombre `Cliente E2E`, correo único, documento único, contraseña `Segura#2026` | 1. Usuarios → «Nuevo cliente».<br>2. Llenar los campos.<br>3. Pulsar «Crear cliente». | El formulario se cierra y el cliente aparece en la lista con el rol Cliente. Un doble clic no crea dos. | E2E `flujo2-crear-cliente.spec.js` · `tiempos.spec.js` | ✅ Pasó (automático) |
| **CP-08** Registrar un ascensor | Positivo | Sesión de Administrador; código `ASC-901`, marca, modelo, tipo, capacidad 630 kg, 8 paradas, cliente y edificio existentes | 1. Ascensores → «Nuevo ascensor».<br>2. Llenar los campos.<br>3. Guardar. | El ascensor aparece en la lista y en los edificios del cliente. | `Elevators.test.jsx` · `test_api_ascensores.py` | ✅ Pasó (automático) |
| **CP-09** Solicitar una inspección | Positivo | Sesión de Cliente con un ascensor propio; tipo «Inspección Periódica», prioridad «Media», fecha deseada dentro de 7 días | 1. Solicitudes → «Nueva solicitud».<br>2. Elegir edificio, ascensor, tipo y prioridad.<br>3. Pulsar «Crear». | La solicitud aparece en su lista como **Pendiente** (201). Coordinadores y Administradores reciben una notificación. | E2E `flujo3-solicitud.spec.js` | ✅ Pasó (automático) |
| **CP-10** Solicitud sin ascensor | Negativo | Sesión de Cliente; formulario sin ascensor | 1. Solicitudes → «Nueva solicitud».<br>2. No elegir ascensor.<br>3. Pulsar «Crear». | Mensaje «Selecciona un ascensor» junto al campo. No se envía nada al servidor. | E2E `flujo3-solicitud.spec.js` · `Solicitudes.test.jsx` | ✅ Pasó (automático) |
| **CP-11** Fecha que ya pasó | Negativo | Sesión de Cliente; fecha deseada de ayer | 1. «Nueva solicitud».<br>2. Elegir ascensor y la fecha de ayer.<br>3. Pulsar «Crear». | El formulario no acepta la fecha. Si se llama al API directamente, responde 400 «La fecha deseada (…) no puede ser anterior a hoy». A las 10 p. m. la fecha de hoy sí se acepta. | E2E `flujo3-solicitud.spec.js` · `tiempos.spec.js` | ✅ Pasó (automático) |
| **CP-12** Recuperar contraseña | Positivo | Correo de un usuario existente, código de 6 dígitos recibido, nueva contraseña `Nueva#2026x` | 1. `/login` → «¿Olvidaste tu contraseña?».<br>2. Escribir el correo y pedir el código.<br>3. Escribir el código y la nueva contraseña. | «Contraseña actualizada exitosamente». Entra con la nueva y el código ya no sirve una segunda vez. | `test_autenticacion.py::test_reset_clave_con_codigo_valido_cambia_la_clave` · `test_reset_codes.py` | ✅ Pasó (automático) |
| **CP-13** Código inválido o vencido | Negativo | Correo existente, código `000000` o uno de hace más de 1 hora | 1. Pedir el código.<br>2. Escribir un código equivocado y la nueva contraseña. | 400 «Código inválido o expirado». La contraseña no cambia. | `test_autenticacion.py::test_reset_clave_con_codigo_invalido_…` · `test_reset_codes.py` | ✅ Pasó (automático) |
| **CP-14** Cerrar con ítems pendientes | Negativo | Sesión de Inspector; inspección en curso con 2 ítems del checklist sin calificar | 1. Abrir la inspección.<br>2. Pulsar «Finalizar». | No la cierra e indica cuántos ítems faltan por calificar. | `test_cierre_inspeccion.py::test_no_deja_finalizar_con_items_pendientes` | ✅ Pasó (automático) |
| **CP-15** "No cumple" sin foto | Negativo | Inspección con el ítem «Iluminación del foso» en «No cumple» y sin fotografía | 1. Calificar el ítem como «No cumple».<br>2. No subir foto.<br>3. Pulsar «Finalizar». | Bloquea el cierre y nombra el ítem que necesita la foto. | `test_foto_obligatoria.py::test_bloquea_si_falta_la_foto` | ✅ Pasó (automático) |
| **CP-16** Firma presencial del cliente | Positivo | Inspector asignado; firma dibujada, nombre `Ana Ruiz`, documento `52123456` | 1. Abrir la inspección terminada.<br>2. «Firma del cliente» → dibujar la firma y escribir nombre y documento.<br>3. Guardar. | Firma guardada cifrada, la inspección pasa a **Pendiente revisión** y la auditoría registra la firma como presencial. | `test_regresion_defectos.py::test_mej01_inspector_asignado_recoge_firma_presencial` | ✅ Pasó (automático) |
| **CP-17** Aprobar un informe | Positivo | Sesión de Coordinador; informe en estado «Generado»; concepto técnico opcional | 1. Reportes → buscar el informe.<br>2. Pulsar aprobar y confirmar. | El informe queda **Aprobado**, se envía el PDF al cliente y se crea su encuesta de satisfacción. | `Reports.test.jsx` (frontend) · manual en el backend | ✅ Pasó (automático) |
| **CP-18** Rechazar sin motivo | Negativo | Sesión de Coordinador; informe «Generado»; motivo vacío | 1. Reportes → pulsar rechazar.<br>2. Dejar el motivo vacío. | El botón de confirmar no se activa. Por API responde 400 «Escribe el motivo del rechazo para orientar al inspector». | `Reports.test.jsx` (frontend) · manual en el backend | ✅ Pasó (automático) |
| **CP-19** Reporte de productividad | Positivo | Sesión de Coordinador o Director Técnico; periodo del 1 al 30 de noviembre de 2026 | 1. Abrir «Productividad».<br>2. Elegir desde/hasta.<br>3. Pulsar «Descargar Excel». | Resumen y una fila por inspector; se descarga el Excel del periodo. Cuenta también las inspecciones terminadas antes de la fecha programada (DEF-03). | `Productividad.test.jsx` · `test_regresion_defectos.py::test_def03_…` | ✅ Pasó (automático) |
| **CP-20** La auditoría registra un cambio | Positivo | Sesión de Inspector y luego de Administrador; cambiar la observación de una inspección | 1. Como Inspector, editar una observación.<br>2. Como Administrador abrir «Auditoría».<br>3. Buscar el cambio. | Aparece con usuario, fecha, valor anterior y nuevo. La base no deja editar ni borrar ese registro («El log de auditoria es inmutable»). | `Auditoria.test.jsx` · triggers de `migrations/auditoria_inmutable.sql` | ✅ Pasó (automático) |

## Resultado de la ejecución (2 de diciembre de 2026)

Ejecutado con la tarea de VS Code «LiftSafe: ejecutar matriz de 20 casos» sobre `main`
(base de pruebas `liftsafe_test` para E2E). Salidas completas en
[matriz-20-evidencias/](matriz-20-evidencias/).

| Suite | Herramienta | Resultado | Evidencia |
|---|---|---|---|
| Backend (8 archivos) | pytest | **111 pasaron, 0 fallaron** | [backend-pytest.txt](matriz-20-evidencias/backend-pytest.txt) |
| Frontend (6 archivos) | Vitest | **84 pasaron, 0 fallaron** | [frontend-vitest.txt](matriz-20-evidencias/frontend-vitest.txt) |
| E2E (navegador real) | Playwright | **28 pasaron, 0 fallaron** | [e2e-playwright.txt](matriz-20-evidencias/e2e-playwright.txt) |

**20 de 20 casos pasaron** en sus pruebas automáticas. CP-17 y CP-18 se verificaron en el
frontend; la parte del backend (aprobar y rechazar informe por API) queda como ejecución manual.

## Cómo registrar la ejecución

Para cada caso anoten **Pasó / No pasó**, la fecha, quién lo ejecutó y una captura si falla. Si un
caso no pasa, se registra como defecto (issue en GitHub) con los mismos pasos y datos de esta matriz.
