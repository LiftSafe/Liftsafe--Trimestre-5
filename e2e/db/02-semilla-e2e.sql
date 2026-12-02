-- Semilla de la BD de pruebas E2E (semana 7).
-- Personas INVENTADAS (Ley 1581 de 2012: nunca datos reales en pruebas).
-- Correos *.e2e@example.com: si el backend E2E apuntara por error a la base de
-- desarrollo, estos usuarios no existirían y auth.setup.js fallaría de una vez.
--
-- Las contraseñas usan AES_ENCRYPT (formato antiguo): el backend las acepta y
-- en el primer login las pasa a AES-256-GCM. La clave es la de PRUEBAS que
-- playwright.config.js le pasa al backend (SECRET_KEY_MYSQL).
SET @clave := 'e2e-clave-aes-solo-pruebas';

INSERT INTO usuario (id_rol, nombre_completo, correo, contrasena_encriptada, telefono,
                     tipo_documento, documento_identidad, estado)
VALUES
  (1, 'Andrea Rojas Salcedo',   'admin.e2e@example.com',   AES_ENCRYPT('Admin#E2e2026', @clave),   '3105550101', 'CC', '52900101', 'activo'),
  (5, 'Mauricio Peña Ortiz',    'asesor.e2e@example.com',  AES_ENCRYPT('Asesor#E2e2026', @clave),  '3105550102', 'CC', '79900102', 'activo'),
  (6, 'Lucía Fernández Gómez',  'cliente.e2e@example.com', AES_ENCRYPT('Cliente#E2e2026', @clave), '3105550103', 'CC', '43900103', 'activo');
