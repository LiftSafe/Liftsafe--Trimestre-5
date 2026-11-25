// Fecha LOCAL en formato AAAA-MM-DD (el de los <input type="date">).
//
// Semana 7 (defecto de tiempos): antes se usaba new Date().toISOString().slice(0, 10),
// que es la fecha en UTC. En Colombia (UTC-5), desde las 7:00 p. m. eso ya es
// el día siguiente: la app rechazaba "hoy" como fecha anterior a hoy y el
// mínimo del calendario saltaba a mañana. Lo encontró el E2E de tiempos.spec.js.
export function fechaLocal(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function hoyLocal() {
  return fechaLocal(new Date());
}
