"""Semana 7 · Pruebas de API de /solicitudes (flujo crítico 3: el cliente pide
una inspección). Sesión falsa: no se toca ninguna base de datos.

estados_ultima_inspeccion arma una subconsulta real de SQLAlchemy; aquí se
reemplaza por un doble (stub) que devuelve los estados que el test quiera.
"""
from datetime import date, timedelta

import pytest

from tests.fakes import auth, fila

HOY = date.today()


def _solicitud(**cambios):
    datos = dict(
        id_solicitud=10, id_cliente=7, id_ascensor=3, tipo_servicio="Inspección Periódica",
        prioridad="Alta", fecha_solicitud=HOY, fecha_deseada=None, estado="Pendiente",
        observaciones=None, fecha_registro=None,
        ascensor=fila(id_ascensor=3, codigo_interno="ASC-077", marca="Orona", modelo="3G",
                      ciudad="Bogotá", direccion_completa="Calle 45 # 13-20"),
        cliente=fila(id_usuario=7, nombre_completo="Lucía Fernández Gómez",
                     correo="lucia@example.com", telefono="3105550103"),
    )
    datos.update(cambios)
    return fila(**datos)


@pytest.fixture(autouse=True)
def sin_estados_de_inspeccion(monkeypatch):
    estados = {}
    monkeypatch.setattr("app.routes.solicitudes.estados_ultima_inspeccion", lambda db, ids: estados)
    return estados


CUERPO = {"id_ascensor": 3, "tipo_servicio": "Inspección Periódica", "prioridad": "Alta"}


# ── Crear ─────────────────────────────────────────────────────────────────────
def test_cliente_crea_solicitud_201_y_avisa_a_admin_y_coordinadores(client, db):
    db.firsts = [fila(id_ascensor=3, id_cliente=7, codigo_interno="ASC-077"), _solicitud()]
    db.alls = [[fila(id_usuario=1), fila(id_usuario=2)]]  # destinatarios

    respuesta = client.post("/solicitudes/", json=CUERPO, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 201
    cuerpo = respuesta.json()
    assert cuerpo["estado"] == "Pendiente"
    assert cuerpo["ascensor"]["codigo_interno"] == "ASC-077"
    assert cuerpo["cliente"]["nombre_completo"] == "Lucía Fernández Gómez"
    # 1 solicitud + 2 notificaciones
    assert len(db.added) == 3
    assert "ASC-077" in db.added[1].mensaje
    assert db.commits == 2


def test_solo_el_cliente_puede_crear_solicitudes(client, db):
    respuesta = client.post("/solicitudes/", json=CUERPO, headers=auth("Coordinador"))

    assert respuesta.status_code == 403
    assert respuesta.json() == {"detail": "Solo clientes pueden crear solicitudes"}
    assert db.added == []


def test_crear_con_ascensor_inexistente_responde_404(client, db):
    db.firsts = [None]

    respuesta = client.post("/solicitudes/", json=CUERPO, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 404
    assert respuesta.json() == {"detail": "Ascensor no encontrado"}


def test_crear_con_ascensor_de_otro_cliente_responde_403(client, db):
    db.firsts = [fila(id_ascensor=3, id_cliente=99, codigo_interno="ASC-077")]

    respuesta = client.post("/solicitudes/", json=CUERPO, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 403
    assert respuesta.json() == {"detail": "El ascensor no pertenece a este cliente"}
    assert db.commits == 0


def test_crear_con_fecha_deseada_pasada_responde_400(client, db):
    db.firsts = [fila(id_ascensor=3, id_cliente=7, codigo_interno="ASC-077")]
    ayer = (HOY - timedelta(days=1)).isoformat()

    respuesta = client.post("/solicitudes/", json={**CUERPO, "fecha_deseada": ayer},
                            headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 400
    assert "no puede ser anterior a hoy" in respuesta.json()["detail"]
    assert db.commits == 0


# ── Listar y ver ──────────────────────────────────────────────────────────────
def test_listar_devuelve_las_solicitudes_serializadas(client, db, sin_estados_de_inspeccion):
    db.alls = [[_solicitud(estado="Programada"), _solicitud(id_solicitud=11, ascensor=None, cliente=None)]]
    sin_estados_de_inspeccion[10] = "En Progreso"

    respuesta = client.get("/solicitudes/", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 200
    primera, segunda = respuesta.json()
    # La inspección ya empezó: el cliente ve en qué va
    assert primera["estado"] == "En Progreso"
    assert segunda["ascensor"] is None and segunda["cliente"] is None


def test_obtener_solicitud_inexistente_responde_404(client, db):
    respuesta = client.get("/solicitudes/5", headers=auth("Administrador"))

    assert respuesta.status_code == 404


def test_cliente_no_ve_la_solicitud_de_otro(client, db):
    db.firsts = [_solicitud(id_cliente=99)]

    respuesta = client.get("/solicitudes/10", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 403


def test_obtener_su_propia_solicitud(client, db):
    db.firsts = [_solicitud()]

    respuesta = client.get("/solicitudes/10", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 200
    assert respuesta.json()["id_solicitud"] == 10


# ── Modificar ─────────────────────────────────────────────────────────────────
def test_modificar_inexistente_responde_404(client, db):
    respuesta = client.put("/solicitudes/10", json={"prioridad": "Baja"}, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 404


def test_cliente_no_modifica_solicitud_ajena(client, db):
    db.firsts = [_solicitud(id_cliente=99)]

    respuesta = client.put("/solicitudes/10", json={"prioridad": "Baja"}, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 403


def test_cliente_no_modifica_solicitud_ya_programada(client, db):
    db.firsts = [_solicitud(estado="Programada")]

    respuesta = client.put("/solicitudes/10", json={"prioridad": "Baja"}, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 400
    assert respuesta.json() == {"detail": "Solo se pueden modificar solicitudes pendientes"}


def test_cliente_cambia_la_prioridad_de_su_solicitud_pendiente(client, db):
    original = _solicitud()
    db.firsts = [original, _solicitud(prioridad="Baja")]

    respuesta = client.put("/solicitudes/10", json={"prioridad": "Baja"}, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 200
    assert original.prioridad == "Baja"
    assert respuesta.json()["prioridad"] == "Baja"
    assert db.added == []  # no se cancela: nadie recibe aviso


def test_cancelar_avisa_a_admin_y_coordinadores(client, db):
    db.firsts = [_solicitud(), _solicitud(estado="Cancelada")]
    db.alls = [[fila(id_usuario=1)]]

    respuesta = client.put("/solicitudes/10", json={"estado": "Cancelada"}, headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 200
    assert len(db.added) == 1
    assert "fue cancelada" in db.added[0].mensaje
    assert db.commits == 2


# ── Eliminar ──────────────────────────────────────────────────────────────────
def test_eliminar_solicitud_como_admin(client, db):
    solicitud = _solicitud()
    db.firsts = [solicitud]

    respuesta = client.delete("/solicitudes/10", headers=auth("Administrador"))

    assert respuesta.status_code == 204
    assert db.deleted == [solicitud]


def test_eliminar_solicitud_inexistente_responde_404(client, db):
    respuesta = client.delete("/solicitudes/10", headers=auth("Administrador"))

    assert respuesta.status_code == 404


def test_el_cliente_no_puede_eliminar_solicitudes(client, db):
    respuesta = client.delete("/solicitudes/10", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 403
