"""Semana 7 · Pruebas de API de /checklist (el inspector califica los ítems de
la norma NTC 5926-1). Sesión falsa, sin base de datos."""
from datetime import datetime

from tests.fakes import auth, fila

CALIFICACION = {"id_inspeccion": 5, "id_item": 12, "resultado": "Cumple"}


def _inspeccion(**cambios):
    return fila(**{"id_inspeccion": 5, "id_inspector": 4, "id_ascensor": 3, "estado": "En Progreso", **cambios})


def _detalle(**cambios):
    datos = dict(id_detalle=40, id_inspeccion=5, id_item=12, resultado="No Cumple",
                 observacion="Holgura excesiva", accion_requerida=None, fecha_registro=datetime(2026, 11, 20, 9))
    datos.update(cambios)
    return fila(**datos)


def test_inspector_califica_un_item_nuevo_con_auditoria(client, db):
    db.firsts = [_inspeccion(), fila(id_item=12), None]

    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 201
    assert respuesta.json()["resultado"] == "Cumple"
    detalle, auditoria = db.added
    assert auditoria.operacion == "CREATE"
    assert db.commits == 1


def test_recalificar_conserva_la_observacion_si_no_se_envia(client, db):
    existente = _detalle()
    db.firsts = [_inspeccion(), fila(id_item=12), existente]

    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 201
    assert existente.resultado == "Cumple"
    assert existente.observacion == "Holgura excesiva"


def test_recalificar_con_observacion_y_accion_las_reemplaza(client, db):
    existente = _detalle()
    db.firsts = [_inspeccion(), fila(id_item=12), existente]
    cuerpo = {**CALIFICACION, "observacion": "Ajustado en sitio", "accion_requerida": "Ninguna"}

    client.post("/checklist/", json=cuerpo, headers=auth("Inspector", user_id=4))

    assert existente.observacion == "Ajustado en sitio"
    assert existente.accion_requerida == "Ninguna"


def test_solo_inspectores_califican(client, db):
    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Coordinador"))

    assert respuesta.status_code == 403


def test_sin_token_responde_401(client):
    assert client.post("/checklist/", json=CALIFICACION).status_code == 401


def test_token_invalido_responde_401(client):
    respuesta = client.get("/checklist/cumplimiento/5", headers={"Authorization": "Bearer x.y.z"})

    assert respuesta.status_code == 401


def test_calificar_inspeccion_inexistente_responde_404(client, db):
    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 404


def test_otro_inspector_no_califica(client, db):
    db.firsts = [_inspeccion(id_inspector=9)]

    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 403


def test_inspeccion_cerrada_no_se_califica(client, db):
    db.firsts = [_inspeccion(estado="Pendiente revisión")]

    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 400


def test_item_inexistente_responde_404(client, db):
    db.firsts = [_inspeccion(), None]

    respuesta = client.post("/checklist/", json=CALIFICACION, headers=auth("Inspector", user_id=4))

    assert respuesta.json() == {"detail": "Ítem no encontrado"}


# ── Ver el checklist de una inspección ───────────────────────────────────────
def test_coordinador_ve_el_checklist(client, db):
    db.firsts = [_inspeccion()]
    db.alls = [[_detalle()]]

    respuesta = client.get("/checklist/inspeccion/5", headers=auth("Coordinador"))

    assert respuesta.status_code == 200
    assert respuesta.json()[0]["id_detalle"] == 40


def test_ver_checklist_de_inspeccion_inexistente_responde_404(client, db):
    assert client.get("/checklist/inspeccion/5", headers=auth("Coordinador")).status_code == 404


def test_cliente_ve_el_checklist_final_de_su_ascensor(client, db):
    db.firsts = [_inspeccion(estado="Aprobada"), fila(id_ascensor=3, id_cliente=7)]
    db.alls = [[_detalle()]]

    respuesta = client.get("/checklist/inspeccion/5", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 200


def test_cliente_no_ve_el_checklist_antes_de_la_revision(client, db):
    db.firsts = [_inspeccion(estado="En Progreso"), fila(id_ascensor=3, id_cliente=7)]

    respuesta = client.get("/checklist/inspeccion/5", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 403
    assert "cuando el coordinador revise" in respuesta.json()["detail"]


def test_cliente_no_ve_el_checklist_de_otro_cliente(client, db):
    db.firsts = [_inspeccion(estado="Aprobada"), fila(id_ascensor=3, id_cliente=99)]

    respuesta = client.get("/checklist/inspeccion/5", headers=auth("Cliente", user_id=7))

    assert respuesta.status_code == 403


def test_otro_inspector_no_ve_el_checklist(client, db):
    db.firsts = [_inspeccion(id_inspector=9)]

    respuesta = client.get("/checklist/inspeccion/5", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 403


# ── Categorías y cumplimiento ────────────────────────────────────────────────
def test_categorias_vigentes_con_sus_items(client, db):
    item = fila(id_item=12, id_categoria=1, codigo_item="1.1", descripcion="Puertas de piso",
                criterio_cumplimiento=None, nivel_criticidad="Alta", obligatorio=True, orden_visualizacion=1)
    categoria = fila(id_categoria=1, nombre_categoria="Puertas", descripcion=None, orden_visualizacion=1,
                     norma_referencia="NTC 5926-1", items=[item])
    db.alls = [[(1,)], [(12,)], [], [categoria]]

    respuesta = client.get("/checklist/categorias?id_inspeccion=5", headers=auth("Inspector"))

    assert respuesta.status_code == 200
    assert respuesta.json()[0]["items"][0]["codigo_item"] == "1.1"


def test_cumplimiento_calcula_el_porcentaje(client, db):
    db.count_value = 4

    respuesta = client.get("/checklist/cumplimiento/5", headers=auth("Inspector"))

    assert respuesta.json() == {"total_items": 4, "items_cumplen": 4, "porcentaje_cumplimiento": 100.0}


def test_cumplimiento_sin_items_es_cero(client, db):
    respuesta = client.get("/checklist/cumplimiento/5", headers=auth("Inspector"))

    assert respuesta.json()["porcentaje_cumplimiento"] == 0


# ── Eliminar una calificación ────────────────────────────────────────────────
def test_inspector_elimina_su_calificacion(client, db):
    detalle = _detalle()
    db.firsts = [detalle, _inspeccion()]

    respuesta = client.delete("/checklist/40", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 200
    assert db.deleted == [detalle]
    assert db.added[0].operacion == "DELETE"


def test_eliminar_calificacion_inexistente_responde_404(client, db):
    assert client.delete("/checklist/40", headers=auth("Inspector", user_id=4)).status_code == 404


def test_otro_rol_no_elimina_calificaciones(client, db):
    db.firsts = [_detalle(), _inspeccion()]

    respuesta = client.delete("/checklist/40", headers=auth("Administrador", user_id=4))

    assert respuesta.status_code == 403
