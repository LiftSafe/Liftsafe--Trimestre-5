// Semana 7 · FLUJO CRÍTICO 3: el cliente solicita la inspección de su ascensor.
// Por qué es crítico: es lo que el cliente hace en la app y el inicio de todo
// el trabajo de la empresa (programar, inspeccionar, informar). Si falla, no
// entra trabajo nuevo. Es el flujo que se muestra en la sustentación.
import { expect, test } from '../support/fixtures.js';
import { SolicitudesPage } from '../pages/SolicitudesPage.js';

test.use({ rol: 'cliente' });

// Fecha local (Bogotá) en formato del input date: AAAA-MM-DD
const fechaLocal = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

test.describe('Flujo 3 · El cliente solicita una inspección', () => {
  test('crea la solicitud y queda Pendiente en su lista', async ({ page, datos }) => {
    // Arrange por API: un ascensor nuevo del cliente, con código único
    const ascensor = await datos.crearAscensorDelCliente();
    const solicitudes = new SolicitudesPage(page);

    await solicitudes.abrir();
    await solicitudes.abrirNueva();
    await solicitudes.llenar({ codigoAscensor: ascensor.codigo_interno, prioridad: 'Alta' });
    await solicitudes.crear();

    await expect(solicitudes.dialogo).toBeHidden();
    await solicitudes.buscar(ascensor.codigo_interno);
    const fila = solicitudes.fila(ascensor.codigo_interno);
    await expect(fila).toHaveCount(1);
    await expect(fila).toContainText('Pendiente');
    await expect(fila).toContainText('Alta');
  });

  test('no deja pedir una fecha que ya pasó', async ({ page, datos }) => {
    const ascensor = await datos.crearAscensorDelCliente();
    const solicitudes = new SolicitudesPage(page);
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);

    await solicitudes.abrir();
    await solicitudes.abrirNueva();
    await solicitudes.llenar({ codigoAscensor: ascensor.codigo_interno, fecha: fechaLocal(ayer) });
    await solicitudes.crear();

    await expect(solicitudes.dialogo.getByText('No se puede seleccionar una fecha anterior a hoy')).toBeVisible();
    await expect(solicitudes.dialogo).toBeVisible();
  });

  test('si no elige ascensor le pide elegirlo', async ({ page }) => {
    const solicitudes = new SolicitudesPage(page);

    await solicitudes.abrir();
    await solicitudes.abrirNueva();
    await solicitudes.llenar({});
    await solicitudes.crear();

    await expect(solicitudes.dialogo.getByText('Selecciona un ascensor')).toBeVisible();
  });
});
