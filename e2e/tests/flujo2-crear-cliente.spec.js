// Semana 7 · FLUJO CRÍTICO 2: el asesor registra un cliente nuevo.
// Por qué es crítico: es la entrada de los clientes al sistema y mueve datos
// personales (nombre, documento, correo, teléfono, contraseña). Sin clientes no
// hay ascensores, ni solicitudes, ni inspecciones.
import { expect, test } from '../support/fixtures.js';
import { UsuariosPage } from '../pages/UsuariosPage.js';
import { documentoUnico, unico } from '../support/datos.js';

test.use({ rol: 'asesor' });

const clienteNuevo = () => ({
  nombre: 'Gloria Patiño Restrepo',
  correo: `${unico('gloria')}@example.com`,
  documento: documentoUnico(),
  telefono: '3125550144',
  contrasena: 'Torre#Norte8',
});

test.describe('Flujo 2 · El asesor registra un cliente', () => {
  test('crea el cliente y queda en la lista con el rol Cliente', async ({ page }) => {
    const usuarios = new UsuariosPage(page);
    const cliente = clienteNuevo();

    await usuarios.abrir();
    await usuarios.abrirNuevoCliente();
    await usuarios.llenar(cliente);
    await usuarios.crear();

    await expect(usuarios.dialogo).toBeHidden();
    await expect(page.getByRole('alert').filter({ hasText: 'Usuario creado exitosamente' })).toBeVisible();
    await usuarios.buscar(cliente.correo);
    await expect(usuarios.fila(cliente.correo)).toHaveCount(1);
    await expect(usuarios.fila(cliente.correo)).toContainText('Cliente');
  });

  test('si el correo ya está registrado lo dice y no cierra el formulario', async ({ page, datos }) => {
    // Arrange por API: un cliente que YA existe con ese correo
    const existente = await datos.crearCliente();
    const usuarios = new UsuariosPage(page);

    await usuarios.abrir();
    await usuarios.abrirNuevoCliente();
    await usuarios.llenar({ ...clienteNuevo(), correo: existente.correo });
    await usuarios.crear();

    await expect(usuarios.alertaDelDialogo).toHaveText('El correo ya está registrado');
    await expect(usuarios.dialogo).toBeVisible();
    await expect(usuarios.botonCrear).toBeEnabled();
  });

  test('si las contraseñas no coinciden avisa sin enviar nada al servidor', async ({ page }) => {
    const usuarios = new UsuariosPage(page);
    const envios = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/usuarios')) envios.push(r.url());
    });

    await usuarios.abrir();
    await usuarios.abrirNuevoCliente();
    await usuarios.llenar({ ...clienteNuevo(), confirmacion: 'Otra#Clave8' });
    await usuarios.crear();

    await expect(usuarios.alertaDelDialogo).toHaveText('Las contraseñas no coinciden');
    expect(envios).toHaveLength(0);
  });
});
