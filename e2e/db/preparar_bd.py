"""Crea desde cero la BD de pruebas E2E (liftsafe_test) en un MySQL/MariaDB local
(el de XAMPP), cuando no se usa el docker-compose.test.yml.

- Borra y crea liftsafe_test: nunca toca liftsafe_db (la de desarrollo).
- Carga 01-esquema.sql y 02-semilla-e2e.sql.
- Crea el usuario liftsafe_e2e, que SOLO tiene permisos sobre liftsafe_test.

Se corre con el Python del backend (ya trae pymysql):
    liftsafe-backend\\.venv\\Scripts\\python.exe e2e\\db\\preparar_bd.py
Variables opcionales: E2E_ROOT_USER (root), E2E_ROOT_PASSWORD (vacía), E2E_DB_PORT (3306).
"""
import json
import os
from pathlib import Path

import pymysql

BASE = "liftsafe_test"
USUARIO, CLAVE = "liftsafe_e2e", "e2e_clave_pruebas"
CARPETA = Path(__file__).resolve().parent


def sentencias(texto: str):
    """Parte un volcado de mysqldump en sentencias (respeta DELIMITER ;;)."""
    delimitador, actual = ";", []
    for linea in texto.splitlines():
        limpia = linea.strip()
        if not actual and (not limpia or limpia.startswith("--")):
            continue
        if limpia.upper().startswith("DELIMITER "):
            delimitador = limpia.split()[1]
            continue
        actual.append(linea)
        if limpia.endswith(delimitador):
            sql = "\n".join(actual).rstrip()
            yield sql[: -len(delimitador)]
            actual = []
    if "".join(actual).strip():
        yield "\n".join(actual)


def credenciales():
    """Primero las de E2E_ROOT_*, luego root sin clave (XAMPP) y por último las
    del .env del backend (el usuario de la app necesita permiso de crear bases)."""
    yield os.environ.get("E2E_ROOT_USER", "root"), os.environ.get("E2E_ROOT_PASSWORD", "")
    env = CARPETA.parents[1] / "liftsafe-backend" / ".env"
    if env.exists():
        datos = dict(
            linea.split("=", 1) for linea in env.read_text(encoding="utf-8").splitlines()
            if "=" in linea and not linea.lstrip().startswith("#")
        )
        if datos.get("DB_USER"):
            yield datos["DB_USER"].strip(), datos.get("DB_PASSWORD", "").strip()


def conectar():
    """Prueba IPv4 y IPv6: en algunos equipos 127.0.0.1:3306 lo ocupa otro MySQL
    y el de XAMPP solo responde por ::1."""
    errores = []
    for host in ("127.0.0.1", "::1"):
        for usuario, clave in credenciales():
            try:
                con = pymysql.connect(host=host, port=int(os.environ.get("E2E_DB_PORT", "3306")),
                                      user=usuario, password=clave, charset="utf8mb4", autocommit=True)
                print(f"Conectado como {usuario} en {host}")
                return con, usuario, clave, host
            except pymysql.err.OperationalError as e:
                errores.append(f"{usuario}@{host}: {e.args[1]}")
    raise SystemExit("No se pudo entrar al MySQL local:\n  " + "\n  ".join(errores))


def main():
    con, usuario_admin, clave_admin, host = conectar()
    with con.cursor() as c:
        c.execute("SELECT VERSION()")
        print("Servidor:", c.fetchone()[0])
        c.execute(f"DROP DATABASE IF EXISTS `{BASE}`")
        c.execute(f"CREATE DATABASE `{BASE}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
        c.execute(f"USE `{BASE}`")
        for archivo in ("01-esquema.sql", "02-semilla-e2e.sql"):
            n = 0
            for sql in sentencias((CARPETA / archivo).read_text(encoding="utf-8")):
                c.execute(sql)
                n += 1
            print(f"{archivo}: {n} sentencias")
        usuario, clave = USUARIO, CLAVE
        try:
            for host in ("localhost", "127.0.0.1"):
                c.execute("CREATE USER IF NOT EXISTS %s@%s IDENTIFIED BY %s", (USUARIO, host, CLAVE))
                c.execute(f"GRANT ALL PRIVILEGES ON `{BASE}`.* TO %s@%s", (USUARIO, host))
        except pymysql.err.MySQLError as e:
            # Sin permiso para crear usuarios: el backend E2E usa el mismo usuario
            print(f"No se creó {USUARIO} ({e.args[1]}); se usa {usuario_admin}")
            usuario, clave = usuario_admin, clave_admin
        salida = CARPETA.parent / ".auth" / "bd-pruebas.json"
        salida.parent.mkdir(exist_ok=True)
        salida.write_text(json.dumps({"usuario": usuario, "clave": clave, "host": f"[{host}]" if ":" in host else host}), encoding="utf-8")
        c.execute("SELECT correo FROM usuario ORDER BY id_usuario")
        print("Usuarios de prueba:", ", ".join(f[0] for f in c.fetchall()))
    con.close()


if __name__ == "__main__":
    main()
