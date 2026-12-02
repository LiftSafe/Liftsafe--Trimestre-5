// Objeto de página de Solicitudes (el Cliente pide una inspección). Sin aserciones.
export class SolicitudesPage {
  constructor(page) {
    this.page = page;
    this.botonNueva = page.getByRole('button', { name: 'Nueva solicitud' });
    this.dialogo = page.getByRole('dialog', { name: 'Nueva solicitud de inspección' });
    this.botonCrear = this.dialogo.getByRole('button', { name: 'Crear' });
    this.buscador = page.getByRole('textbox', { name: 'Buscar por ascensor, cliente o estado...' });
  }

  async abrir() {
    await this.page.goto('/dashboard/solicitudes');
  }

  async abrirNueva() {
    await this.botonNueva.click();
  }

  // Los selects de MUI son un combobox + una lista de opciones
  async elegir(campo, opcion) {
    await this.dialogo.getByRole('combobox', { name: campo }).click();
    await this.page.getByRole('option', { name: opcion }).click();
  }

  async llenar({ codigoAscensor, tipo = 'Inspección Periódica', prioridad = 'Media', fecha, observaciones }) {
    if (codigoAscensor) await this.elegir(/^Ascensor/, new RegExp(`^${codigoAscensor} `));
    await this.elegir(/^Tipo de servicio/, tipo);
    await this.elegir(/^Prioridad/, prioridad);
    if (fecha) await this.dialogo.getByLabel('Fecha deseada').fill(fecha);
    if (observaciones) await this.dialogo.getByLabel('Observaciones').fill(observaciones);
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
