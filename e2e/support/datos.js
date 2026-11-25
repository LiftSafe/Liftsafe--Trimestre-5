// Datos compartidos de la suite E2E (semana 7).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const API_PORT = Number(process.env.E2E_API_PORT ?? 8001);
export const FRONT_PORT = Number(process.env.E2E_FRONT_PORT ?? 5174);
export const API_URL = `http://localhost:${API_PORT}`;

// Usuarios sembrados en e2e/db/02-semilla-e2e.sql (personas inventadas)
export const USUARIOS = {
  admin: { correo: 'admin.e2e@example.com', contrasena: 'Admin#E2e2026', nombre: 'Andrea Rojas Salcedo' },
  asesor: { correo: 'asesor.e2e@example.com', contrasena: 'Asesor#E2e2026', nombre: 'Mauricio Peña Ortiz' },
  cliente: { correo: 'cliente.e2e@example.com', contrasena: 'Cliente#E2e2026', nombre: 'Lucía Fernández Gómez' },
};

const carpeta = path.dirname(fileURLToPath(import.meta.url));
export const archivoSesion = (rol) => path.join(carpeta, '..', '.auth', `${rol}.json`);

export function leerSesion(rol) {
  return JSON.parse(fs.readFileSync(archivoSesion(rol), 'utf8'));
}

// Valor único por test: dos tests en paralelo (o la misma prueba repetida con
// --repeat-each) nunca chocan por un correo o un código ya usado.
let contador = 0;
export function unico(prefijo = 'e2e') {
  contador += 1;
  const azar = Math.random().toString(36).slice(2, 7);
  return `${prefijo}-${Date.now().toString(36)}-${process.pid}-${contador}-${azar}`;
}

// Número de documento único de 10 dígitos (al azar: no choca entre workers)
export function documentoUnico() {
  return String(Math.floor(1e9 + Math.random() * 9e9));
}

// El JWT trae el id del usuario (user_id): lo usamos para crear sus datos por API
export function idDesdeToken(token) {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  return payload.user_id;
}
