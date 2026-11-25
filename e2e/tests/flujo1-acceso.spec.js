// Semana 7 · FLUJO CRÍTICO 1: iniciar sesión y acceso según el rol.
// Por qué es crítico: es la puerta de toda la app. Si falla, nadie trabaja; y
// si deja ver pantallas de otro rol, se exponen datos personales de clientes.
//
// Este es el único flujo que pasa por el formulario de login, porque es justo
// lo que prueba. Los demás flujos reutilizan la sesión preparada por API.
import { expect, test } from '../support/fixtures.js';
import { LoginPage } from '../pages/LoginPage.js';
import { USUARIOS } from '../support/datos.js';

test.describe('Flujo 1 · Iniciar sesión y acceso por rol', () => {
  test('el asesor inicia sesión y ve solo el menú de su rol', async ({ page }) => {
    const login = new LoginPage(page);

    await login.abrir();
    await login.ingresar(USUARIOS.asesor.correo, USUARIOS.asesor.contrasena);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('link', { name: /^Usuarios/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Solicitudes/ })).toBeVisible();
    // Pantallas de otros roles: el asesor no las tiene en el menú
    await expect(page.getByRole('link', { name: /^Auditoría/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Ascensores/ })).toHaveCount(0);
  });

  test('con una contraseña incorrecta muestra el error y no entra', async ({ page }) => {
    const login = new LoginPage(page);

    await login.abrir();
    await login.ingresar(USUARIOS.asesor.correo, 'NoEsLaClave#9');

    // Respuesta REAL del backend (401), sin dobles de red
    await expect(login.alerta).toHaveText('Credenciales incorrectas');
    await expect(page).toHaveURL(/\/login$/);
    await expect(login.botonIngresar).toBeEnabled();
  });

  test.describe('con la sesión del cliente', () => {
    test.use({ rol: 'cliente' });

    test('si abre una pantalla sin permiso (Usuarios) vuelve a su inicio', async ({ page }) => {
      await page.goto('/dashboard/usuarios');

      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('link', { name: /^Mis edificios/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Nuevo cliente' })).toHaveCount(0);
    });
  });
});
