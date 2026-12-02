"""Semana 7 · Pruebas de API de /usuario-ascensor (el administrador asigna
inspectores a ascensores). Sesión falsa, sin base de datos."""
from datetime import date

from tests.fakes import auth, fila

CUERPO = {"id_usuario": 4, "id_ascensor": 3, "tipo_asignacion": "Inspector principal",
          "fecha_asignacion": "2026-11-24"}


def _asignacion(**cambios):
    datos = dict(id_usuario_ascensor=1, id_usuario=4, id_ascensor=3, tipo_asignacion="Inspector principal",
                 fecha_asignacion=date(2026, 11, 24), fecha_desasignacion=None, observaciones=None,
                 usuario=fila(id_usuario=4, nombre_completo="Óscar Lozano Prieto", correo="oscar@example.com"),
                 ascensor=fila(id_ascensor=3, codigo_interno="ASC-077", marca="Orona", modelo="3G"))
    datos.update(cambios)
    return fila(**datos)


def test_admin_asigna_un_inspector_a_un_ascensor(client, db):
    db.firsts = [fila(id_usuario=4), fila(id_ascensor=3), None, _asignacion()]

    respuesta = client.post("/usuario-ascensor/", json=CUERPO, headers=auth("Administrador"))

    assert respuesta.status_code == 201
    cuerpo = respuesta.json()
    assert cuerpo["usuario"]["nombre_completo"] == "Óscar Lozano Prieto"
    assert cuerpo["ascensor"]["codigo_interno"] == "ASC-077"
    assert db.commits == 1


def test_solo_el_admin_asigna(client, db):
    respuesta = client.post("/usuario-ascensor/", json=CUERPO, headers=auth("Coordinador"))

    assert respuesta.status_code == 403


def test_asignar_a_quien_no_es_inspector_responde_404(client, db):
    db.firsts = [None]

    respuesta = client.post("/usuario-ascensor/", json=CUERPO, headers=auth("Administrador"))

    assert respuesta.status_code == 404
    assert respuesta.json() == {"detail": "Inspector no encontrado"}


def test_asignar_ascensor_inexistente_responde_404(client, db):
    db.firsts = [fila(id_usuario=4), None]

    respuesta = client.post("/usuario-ascensor/", json=CUERPO, headers=auth("Administrador"))

    assert respuesta.json() == {"detail": "Ascensor no encontrado"}


def test_no_duplica_una_asignacion_activa(client, db):
    db.firsts = [fila(id_usuario=4), fila(id_ascensor=3), _asignacion()]

    respuesta = client.post("/usuario-ascensor/", json=CUERPO, headers=auth("Administrador"))

    assert respuesta.status_code == 400
    assert db.commits == 0


def test_error_inesperado_al_asignar_responde_500_con_mensaje(client, db):
    db.error = RuntimeError("BD caída")

    respuesta = client.post("/usuario-ascensor/", json=CUERPO, headers=auth("Administrador"))

    assert respuesta.status_code == 500
    assert respuesta.json() == {"detail": "Error al asignar inspector: BD caída"}


def test_listar_asignaciones(client, db):
    db.alls = [[_asignacion(), _asignacion(id_usuario_ascensor=2, usuario=None, ascensor=None)]]

    respuesta = client.get("/usuario-ascensor/", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 200
    assert len(respuesta.json()) == 2
    assert respuesta.json()[1]["usuario"] is None


def test_listar_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("sin conexión")

    respuesta = client.get("/usuario-ascensor/", headers=auth("Administrador"))

    assert respuesta.status_code == 500


def test_obtener_asignacion(client, db):
    db.firsts = [_asignacion()]

    respuesta = client.get("/usuario-ascensor/1", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    assert respuesta.json()["id_usuario_ascensor"] == 1


def test_obtener_asignacion_inexistente_responde_404(client, db):
    respuesta = client.get("/usuario-ascensor/1", headers=auth("Administrador"))

    assert respuesta.status_code == 404


def test_obtener_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("sin conexión")

    respuesta = client.get("/usuario-ascensor/1", headers=auth("Administrador"))

    assert respuesta.status_code == 500


def test_desasignar_pone_la_fecha_de_hoy_si_no_se_envia(client, db):
    asignacion = _asignacion()
    db.firsts = [asignacion]

    respuesta = client.put("/usuario-ascensor/1/desasignar", json={}, headers=auth("Administrador"))

    assert respuesta.status_code == 200
    assert asignacion.fecha_desasignacion == date.today()


def test_desasignar_dos_veces_responde_400(client, db):
    db.firsts = [_asignacion(fecha_desasignacion=date(2026, 11, 1))]

    respuesta = client.put("/usuario-ascensor/1/desasignar", json={}, headers=auth("Administrador"))

    assert respuesta.status_code == 400


def test_desasignar_inexistente_responde_404(client, db):
    respuesta = client.put("/usuario-ascensor/1/desasignar", json={}, headers=auth("Administrador"))

    assert respuesta.status_code == 404


def test_eliminar_asignacion(client, db):
    asignacion = _asignacion()
    db.firsts = [asignacion]

    respuesta = client.delete("/usuario-ascensor/1", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    assert db.deleted == [asignacion]


def test_eliminar_asignacion_inexistente_responde_404(client, db):
    respuesta = client.delete("/usuario-ascensor/1", headers=auth("Administrador"))

    assert respuesta.status_code == 404
