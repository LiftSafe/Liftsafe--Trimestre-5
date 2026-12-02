import { defineConfig, devices } from '@playwright/test';
import { API_PORT, API_URL, FRONT_PORT } from './support/datos.js';

// Semana 7: la suite E2E corre contra su PROPIO backend (puerto 8001) y su
// PROPIO frontend (puerto 5174), y ese backend usa la BD de PRUEBAS
// (docker-compose.test.yml de la semana 6, liftsafe_test en el puerto 3307). Así nunca toca
// la base de desarrollo, aunque tengas el proyecto normal abierto en 8000/5173.
//
// Antes de correr:  docker compose -f ../docker-compose.test.yml up -d --wait

// Los E2E de la semana 6 (07 y 08) llaman al API con process.env.API_URL:
// se apunta al backend E2E, no al de desarrollo.
process.env.API_URL = API_URL;

// Python del entorno virtual del backend (Windows o Linux/macOS)
const python = process.platform === 'win32' ? '.venv\\Scripts\\python.exe' : '.venv/bin/python';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${FRONT_PORT}`,
    // Guarda la traza solo cuando un test falla y se reintenta
    trace: 'on-first-retry',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  },
  projects: [
    // 1) Prepara UNA vez la sesión de cada rol por API (sin pasar por la UI)
    { name: 'setup', testMatch: /.*\.setup\.js/ },
    // 2) Los tests reutilizan esas sesiones
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      testIgnore: /.*\.setup\.js/,
    },
  ],

  webServer: [
    {
      // Backend FastAPI contra la BD de pruebas. Las variables de entorno mandan
      // sobre el .env, así que aunque el .env diga liftsafe_db, aquí usa liftsafe_test.
      command: `${python} -m uvicorn app.main:app --port ${API_PORT}`,
      cwd: '../liftsafe-backend',
      url: `${API_URL}/docs`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        DB_HOST: process.env.E2E_DB_HOST ?? '127.0.0.1',
        // Docker de pruebas (3307, el de la semana 6) por defecto; .vscode/semana7.ps1 cambia a la
        // misma base liftsafe_test dentro de XAMPP (3306) si Docker no arranca.
        DB_PORT: process.env.E2E_DB_PORT ?? '3307',
        DB_USER: process.env.E2E_DB_USER ?? 'root',
        DB_PASSWORD: process.env.E2E_DB_PASSWORD ?? 'test_root',
        DB_NAME: 'liftsafe_test', // NUNCA liftsafe_db (la de desarrollo)
        SECRET_KEY: 'e2e-clave-jwt-solo-para-pruebas-0123',
        SECRET_KEY_MYSQL: 'e2e-clave-aes-solo-pruebas',
        // Una semana: los tests que fijan la hora del navegador (page.clock)
        // no ven la sesión vencida.
        ACCESS_TOKEN_EXPIRE_MINUTES: '10080',
        MAIL_USERNAME: 'e2e@example.com',
        MAIL_PASSWORD: 'sin-configurar',
        MAIL_FROM: 'e2e@example.com',
        PYTHONIOENCODING: 'utf-8',
      },
    },
    {
      // Frontend apuntando al backend E2E. Se lanza vite con node (sin npm de
      // por medio) para que Playwright pueda detenerlo.
      command: `node node_modules/vite/bin/vite.js --port ${FRONT_PORT} --strictPort`,
      cwd: '../LiftSafe_FrontendV2',
      url: `http://localhost:${FRONT_PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_URL: API_URL },
    },
  ],
});
