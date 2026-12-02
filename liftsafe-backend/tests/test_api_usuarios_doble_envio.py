"""Semana 7 · Doble envío al crear un usuario (lo destapó el mutante M4 del E2E).

Si llegan dos POST /usuarios casi al mismo tiempo con el mismo correo, los dos
pasan la validación "¿ya existe?" y el segundo choca con el índice único de la
BD (IntegrityError 1062). Antes respondía 500; ahora responde 409 como un
correo repetido y deshace la transacción.
"""
from sqlalchemy.exc import IntegrityError

from tests.fakes import auth, fila

CLIENTE = {
    "nombre_completo": "Jairo Villamizar Duarte",
    "correo": "jairo@example.com",
    "contrasena": "Torre#Norte8",
    "tipo_documento": "CC",
    "documento_identidad": "1098123456",
    "id_rol": 6,
}


def test_el_segundo_envio_simultaneo_responde_409_y_no_500(client, db):
    db.firsts = [None, fila(id_rol=6, nombre_rol="Cliente")]

    def insert_choca(*_args, **_kwargs):
        raise IntegrityError("INSERT INTO usuario", {}, Exception("1062 Duplicate entry"))

    db.execute = insert_choca

    respuesta = client.post("/usuarios", json=CLIENTE, headers=auth("Asesor"))

    assert respuesta.status_code == 409
    assert respuesta.json() == {"detail": "El correo ya está registrado"}
    assert db.rollbacks == 1
    assert db.commits == 0


def test_el_primer_envio_crea_el_cliente(client, db):
    db.firsts = [None, fila(id_rol=6, nombre_rol="Cliente")]

    respuesta = client.post("/usuarios", json=CLIENTE, headers=auth("Asesor"))

    assert respuesta.status_code == 200
    assert respuesta.json() == {"message": "Usuario Cliente creado exitosamente"}
    assert db.commits == 1
