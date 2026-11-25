// Objeto de página de Usuarios (el Asesor crea clientes). Sin aserciones.
export class UsuariosPage {
  constructor(page) {
    this.page = page;
    this.botonNuevoCliente = page.getByRole('button', { name: 'Nuevo cliente' });
    this.dialogo = page.getByRole('dialog', { name: 'Crear cliente' });
    this.botonCrear = this.dialogo.getByRole('button', { name: 'Crear cliente' });
    this.alertaDelDialogo = this.dialogo.getByRole('alert');
    this.buscador = page.getByRole('textbox', { name: 'Buscar usuario...' });
  }

  async abrir() {
    await this.page.goto('/dashboard/usuarios');
  }

  async abrirNuevoCliente() {
    await this.botonNuevoCliente.click();
  }

  async llenar({ nombre, correo, documento, telefono, contrasena, confirmacion = contrasena }) {
    const d = this.dialogo;
    await d.getByLabel('Nombre completo').fill(nombre);
    await d.getByLabel('Correo electrónico').fill(correo);
    await d.getByLabel('Número de documento').fill(documento);
    if (telefono) await d.getByLabel('Teléfono').fill(telefono);
    await d.getByLabel('Contraseña', { exact: true }).fill(contrasena);
    await d.getByLabel('Confirmar contraseña').fill(confirmacion);
  }

  async crear() {
    await this.botonCrear.click();
  }

  async buscar(texto) {
    await this.buscador.fill(texto);
  }

  fila(texto) {
    return this.page.getByRole('row').filter({ hasText: texto });
  }
}
