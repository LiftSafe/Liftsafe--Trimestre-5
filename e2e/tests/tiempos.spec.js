// Semana 7 · Parte 3: cazar defectos de TIEMPOS en los 3 flujos críticos.
//
// - Doble envío: doble clic en cada botón que crea o envía algo, con la
//   respuesta del POST retrasada. Se cuentan las peticiones que salen y los
//   registros que quedan en la BD de pruebas.
// - Red lenta: se retrasan los GET de carga y se usa la app mientras carga.
// - Hora del día: con page.clock se fija la hora del navegador (22:00 Bogotá).
//
// El retraso va DENTRO del manejador de page.route (simula un servidor lento);
// los tests nunca esperan con waitForTimeout: esperan con aserciones web-first.
import { expect, test } from '../support/fixtures.js';
import { LoginPage } from '../pages/LoginPage.js';
import { SolicitudesPage } from '../pages/SolicitudesPage.js';
import { UsuariosPage } from '../pages/UsuariosPage.js';
import { USUARIOS, documentoUnico, unico } from '../support/datos.js';

const RETRASO_MS = 1500;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Retrasa las peticiones de un método y las cuenta
async function retrasar(page, patron, metodo, ms = RETRASO_MS) {
  const vistas = [];
  await page.route(patron, async (route) => {
    if (route.request().method() !== metodo) return route.fallback();
    vistas.push(route.request().url());
    await esperar(ms);
    await route.fallback();
  });
  return vistas;
}

const clienteNuevo = () => ({
  nombre: 'Jairo Villamizar Duarte',
  correo: `${unico('jairo')}@example.com`,
  documento: documentoUnico(),
  contrasena: 'Torre#Norte8',
});

test.describe('Doble envío (POST retrasado + doble clic)', () => {
  test('flujo 1: doble clic en "Iniciar sesión" manda un solo login', async ({ page }) => {
    const login = new LoginPage(page);
    const posts = await retrasar(page, '**/auth/login', 'POST');

    await login.abrir();
    await login.correo.fill(USUARIOS.asesor.correo);
    await login.contrasena.fill(USUARIOS.asesor.contrasena);
    await login.botonIngresar.dblclick();

    await expect(page).toHaveURL(/\/dashboard$/);
    expect(posts).toHaveLength(1);
  });

  test.describe('asesor', () => {
    test.use({ rol: 'asesor' });

    test('flujo 2: doble clic en "Crear cliente" crea un solo cliente', async ({ page, datos }) => {
      const usuarios = new UsuariosPage(page);
      const cliente = clienteNuevo();
      const posts = await retrasar(page, '**/usuarios', 'POST');

      await usuarios.abrir();
      await usuarios.abrirNuevoCliente();
      await usuarios.llenar(cliente);
      await usuarios.botonCrear.dblclick();

      await expect(page.getByRole('alert').filter({ hasText: 'Usuario creado exitosamente' })).toBeVisible();
      expect(posts).toHaveLength(1);
      expect(await datos.contarUsuarios(cliente.correo)).toBe(1);
    });
  });

  test.describe('cliente', () => {
    test.use({ rol: 'cliente' });

    test('flujo 3: doble clic en "Crear" deja una sola solicitud', async ({ page, datos }) => {
      const ascensor = await datos.crearAscensorDelCliente();
      const solicitudes = new SolicitudesPage(page);
      const posts = await retrasar(page, '**/solicitudes/', 'POST');

      await solicitudes.abrir();
      await solicitudes.abrirNueva();
      await solicitudes.llenar({ codigoAscensor: ascensor.codigo_interno });
      await solicitudes.botonCrear.dblclick();

      await expect(solicitudes.dialogo).toBeHidden();
      await expect(solicitudes.botonNueva).toBeVisible();
      expect(posts).toHaveLength(1);
      expect(await datos.contarSolicitudes(ascensor.id_ascensor)).toBe(1);
    });
  });
});

test.describe('Red lenta (GET de carga retrasados)', () => {
  test.describe('asesor', () => {
    test.use({ rol: 'asesor' });

    test('flujo 2: si crea un cliente antes de que cargue la lista, el cliente no se pierde', async ({ page }) => {
      const usuarios = new UsuariosPage(page);
      const cliente = clienteNuevo();
      // Solo la PRIMERA carga de la lista es lenta: la respuesta vieja llega
      // DESPUÉS de la recarga que hace la app al crear. No debe pisarla.
      let primera = true;
      await page.route('**/usuarios/listado', async (route) => {
        if (primera) {
          primera = false;
          await esperar(3000);
        }
        await route.fallback();
      });

      await usuarios.abrir();
      await usuarios.abrirNuevoCliente();
      await usuarios.llenar(cliente);
      await usuarios.crear();
      await expect(usuarios.dialogo).toBeHidden();

      await usuarios.buscar(cliente.correo);
      await expect(usuarios.fila(cliente.correo)).toHaveCount(1, { timeout: 8000 });
    });
  });

  test.describe('cliente', () => {
    test.use({ rol: 'cliente' });

    test('flujo 3: mientras cargan sus ascensores no puede abrir una solicitud a medias', async ({ page, datos }) => {
      const ascensor = await datos.crearAscensorDelCliente();
      const solicitudes = new SolicitudesPage(page);
      await retrasar(page, '**/ascensores/listado', 'GET', 2500);

      await solicitudes.abrir();
      // Mientras carga: indicador de carga y SIN botón para crear
      await expect(page.getByRole('progressbar')).toBeVisible();
      await expect(solicitudes.botonNueva).toHaveCount(0);

      // Cuando aparece el botón, sus ascensores ya están en el formulario
      await solicitudes.abrirNueva();
      await solicitudes.dialogo.getByRole('combobox', { name: /^Ascensor/ }).click();
      await expect(page.getByRole('option', { name: new RegExp(`^${ascensor.codigo_interno} `) })).toBeVisible();
    });
  });
});

test.describe('Hora del día (reloj del navegador fijado)', () => {
  test.use({ rol: 'cliente' });

  // DEFECTO encontrado: el formulario calculaba "hoy" con toISOString(), que
  // es la fecha en UTC. En Bogotá (UTC-5), desde las 7:00 p. m. "hoy" ya era
  // mañana y la app rechazaba la fecha de hoy como "anterior a hoy".
  // Corregido con utils/fechas.js (fecha local).
  test('flujo 3: a las 10 p. m. acepta la fecha de hoy', async ({ page, datos }) => {
    const ascensor = await datos.crearAscensorDelCliente();
    const solicitudes = new SolicitudesPage(page);
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
    await page.clock.setFixedTime(new Date(`${hoy}T22:00:00-05:00`));

    await solicitudes.abrir();
    await solicitudes.abrirNueva();
    await solicitudes.llenar({ codigoAscensor: ascensor.codigo_interno, fecha: hoy });
    await solicitudes.crear();

    await expect(solicitudes.dialogo).toBeHidden();
    await expect(solicitudes.dialogo.getByText('No se puede seleccionar una fecha anterior a hoy')).toHaveCount(0);
    expect(await datos.contarSolicitudes(ascensor.id_ascensor)).toBe(1);
  });
});
