// Objeto de página del login: solo pasos, ninguna aserción (las hace el test).
export class LoginPage {
  constructor(page) {
    this.page = page;
    this.correo = page.getByLabel('Correo electrónico');
    // La etiqueta es "Contraseña *" (campo obligatorio): se busca por el comienzo
    this.contrasena = page.getByLabel(/^Contraseña/);
    this.botonIngresar = page.getByRole('button', { name: 'Iniciar sesión' });
    this.alerta = page.getByRole('alert');
  }

  async abrir() {
    await this.page.goto('/login');
  }

  async ingresar(correo, contrasena) {
    await this.correo.fill(correo);
    await this.contrasena.fill(contrasena);
    await this.botonIngresar.click();
  }
}
