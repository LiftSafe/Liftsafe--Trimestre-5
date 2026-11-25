// Semana 7 · Sesión preparada UNA sola vez por rol, por API (no por la UI).
// LiftSafe guarda la sesión en sessionStorage (cada pestaña tiene la suya),
// y el storageState de Playwright no guarda sessionStorage. Por eso aquí se
// guarda el token en .auth/<rol>.json y support/fixtures.js lo inyecta en cada
// página con addInitScript antes de que cargue la app (receta "Session storage"
// de la guía Authentication de Playwright).
import fs from 'node:fs';
import path from 'node:path';
import { expect, test as setup } from '@playwright/test';
import { API_URL, USUARIOS, archivoSesion, idDesdeToken } from '../support/datos.js';

for (const [rol, usuario] of Object.entries(USUARIOS)) {
  setup(`prepara la sesión de ${rol} por API`, async ({ request }) => {
    const respuesta = await request.post(`${API_URL}/auth/login`, {
      data: { correo: usuario.correo, contrasena: usuario.contrasena },
    });

    // Si falla aquí, casi seguro el backend NO está usando la BD de pruebas
    // (los usuarios *.e2e@example.com solo existen en liftsafe_test).
    expect(respuesta.status(), `login de ${usuario.correo} contra la BD de pruebas`).toBe(200);

    const datos = await respuesta.json();
    const sesion = {
      token: datos.access_token,
      idUsuario: idDesdeToken(datos.access_token),
      // Mismo objeto que arma AuthContext.login() en el frontend
      user: { name: datos.nombre, email: usuario.correo, role: datos.rol, token: datos.access_token },
    };
    fs.mkdirSync(path.dirname(archivoSesion(rol)), { recursive: true });
    fs.writeFileSync(archivoSesion(rol), JSON.stringify(sesion, null, 2));
  });
}
