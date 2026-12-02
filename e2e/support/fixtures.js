// Fixtures de la suite E2E (semana 7).
//
//   import { test, expect } from '../support/fixtures.js';
//   test.use({ rol: 'asesor' });   // la página ya abre con la sesión del asesor
//
// - page: si el test pide un rol, la sesión guardada por auth.setup.js se pone
//   en sessionStorage antes de que cargue la app. No hay login por la UI.
// - datos: crea por API lo que el test necesita, con valores únicos.
import { test as base, expect } from '@playwright/test';
import { API_URL, documentoUnico, leerSesion, unico } from './datos.js';

class DatosPorApi {
  constructor(request) {
    this.request = request;
  }

  async #post(ruta, cuerpo, token) {
    const respuesta = await this.request.post(`${API_URL}${ruta}`, {
      data: cuerpo,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    expect(respuesta.ok(), `POST ${ruta}: ${respuesta.status()} ${await respuesta.text()}`).toBeTruthy();
    return respuesta.json();
  }

  // Cliente nuevo registrado por el endpoint público (/auth/register)
  async crearCliente(cambios = {}) {
    const cliente = {
      nombre_completo: 'Hernán Castaño Ruiz',
      correo: `${unico('cliente')}@example.com`,
      contrasena: 'Clave#Segura7',
      tipo_documento: 'CC',
      documento_identidad: documentoUnico(),
      telefono: '3115550199',
      id_rol: 6,
      ...cambios,
    };
    await this.#post('/auth/register', cliente);
    return cliente;
  }

  // Ascensor nuevo del cliente sembrado (lo crea el Administrador)
  async crearAscensorDelCliente(cambios = {}) {
    const cliente = leerSesion('cliente');
    const ascensor = {
      id_cliente: cliente.idUsuario,
      codigo_interno: unico('ASC').toUpperCase(),
      marca: 'Orona',
      modelo: '3G 2010',
      numero_serie: unico('SN'),
      tipo_ascensor: 'Pasajeros',
      capacidad_kg: 630,
      numero_pisos: 9,
      ubicacion_exacta: 'Torre B, punto fijo',
      direccion_completa: 'Calle 45 # 13-20',
      ciudad: 'Bogotá',
      estado: 'Activo',
      ...cambios,
    };
    const creado = await this.#post('/ascensores/', ascensor, leerSesion('admin').token);
    return { ...ascensor, id_ascensor: creado.id_ascensor };
  }
}

// Lecturas por API para contar lo que quedó guardado en la BD de pruebas
DatosPorApi.prototype.contarUsuarios = async function contarUsuarios(correo) {
  const respuesta = await this.request.get(`${API_URL}/usuarios/listado`, {
    headers: { Authorization: `Bearer ${leerSesion('admin').token}` },
  });
  expect(respuesta.ok()).toBeTruthy();
  return (await respuesta.json()).filter((u) => u.correo === correo).length;
};

DatosPorApi.prototype.contarSolicitudes = async function contarSolicitudes(idAscensor) {
  const respuesta = await this.request.get(`${API_URL}/solicitudes/`, {
    headers: { Authorization: `Bearer ${leerSesion('cliente').token}` },
  });
  expect(respuesta.ok()).toBeTruthy();
  return (await respuesta.json()).filter((s) => s.id_ascensor === idAscensor).length;
};

export const test = base.extend({
  rol: [null, { option: true }],

  page: async ({ page, rol }, use) => {
    if (rol) {
      const { token, user } = leerSesion(rol);
      await page.addInitScript(
        ([t, u]) => {
          // Solo si la pestaña aún no tiene sesión (no pisa un logout a mitad del test)
          if (!window.sessionStorage.getItem('token')) {
            window.sessionStorage.setItem('token', t);
            window.sessionStorage.setItem('liftsafe_user', JSON.stringify(u));
          }
        },
        [token, user],
      );
    }
    await use(page);
  },

  datos: async ({ request }, use) => {
    await use(new DatosPorApi(request));
  },
});

export { expect };
