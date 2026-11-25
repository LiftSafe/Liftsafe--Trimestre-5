"""Semana 7 · Pruebas de API de /observaciones (hallazgos que registra el
inspector durante la inspección). Sesión falsa, sin base de datos."""
from datetime import datetime

from tests.fakes import auth, fila

CUERPO = {
    "id_inspeccion": 5,
    "tipo_observacion": "No conformidad",
    "descripcion": "El freno de emergencia no actúa en la prueba",
    "nivel_riesgo": "Alto",
    "requiere_atencion_inmediata": True,
}


def _inspeccion(**cambios):
    return fila(**{"id_inspeccion": 5, "id_inspector": 4, "estado": "En Progreso", **cambios})


def _observacion(**cambios):
    datos = dict(id_observacion=8, id_inspeccion=5, id_informe=None, tipo_observacion="No conformidad",
                 descripcion="Cable desgastado", nivel_riesgo="Medio", requiere_atencion_inmediata=False,
                 fecha_limite_recomendada=None, fecha_registro=datetime(2026, 11, 20, 9, 0))
    datos.update(cambios)
    return fila(**datos)


def test_inspector_registra_observacion_y_queda_auditada(client, db):
    db.firsts = [_inspeccion(), fila(id_informe=30)]

    respuesta = client.post("/observaciones/", json=CUERPO, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 201
    assert respuesta.json()["id_observacion"] == 99
    assert respuesta.json()["id_informe"] == 30
    observacion, auditoria = db.added
    assert observacion.nivel_riesgo == "Alto"
    assert auditoria.operacion == "CREATE" and auditoria.tabla_afectada == "observacion"
    assert db.commits == 1  # la observación y su auditoría van juntas


def test_solo_inspectores_crean_observaciones(client, db):
    respuesta = client.post("/observaciones/", json=CUERPO, headers=auth("Cliente"))

    assert respuesta.status_code == 403
    assert respuesta.json() == {"detail": "Solo inspectores pueden crear observaciones"}


def test_sin_token_responde_401(client):
    respuesta = client.post("/observaciones/", json=CUERPO)

    assert respuesta.status_code == 401
    assert respuesta.json() == {"detail": "Token no proporcionado"}


def test_token_invalido_responde_401(client):
    respuesta = client.get("/observaciones/inspeccion/5", headers={"Authorization": "Bearer no-es-un-jwt"})

    assert respuesta.status_code == 401
    assert respuesta.json() == {"detail": "Token inválido"}


def test_sin_inspeccion_ni_informe_responde_400(client, db):
    cuerpo = {k: v for k, v in CUERPO.items() if k != "id_inspeccion"}

    respuesta = client.post("/observaciones/", json=cuerpo, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 400


def test_con_id_informe_inexistente_responde_404(client, db):
    cuerpo = {**{k: v for k, v in CUERPO.items() if k != "id_inspeccion"}, "id_informe": 30}
    db.firsts = [None]

    respuesta = client.post("/observaciones/", json=cuerpo, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 404
    assert respuesta.json() == {"detail": "Informe no encontrado"}


def test_con_id_informe_usa_la_inspeccion_del_informe(client, db):
    cuerpo = {**{k: v for k, v in CUERPO.items() if k != "id_inspeccion"}, "id_informe": 30}
    db.firsts = [fila(id_informe=30, id_inspeccion=5), _inspeccion(), fila(id_informe=30)]

    respuesta = client.post("/observaciones/", json=cuerpo, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 201
    assert db.added[0].id_inspeccion == 5


def test_inspeccion_inexistente_responde_404(client, db):
    db.firsts = [None]

    respuesta = client.post("/observaciones/", json=CUERPO, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 404


def test_otro_inspector_no_registra_observaciones(client, db):
    db.firsts = [_inspeccion(id_inspector=12)]

    respuesta = client.post("/observaciones/", json=CUERPO, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 403
    assert db.added == []


def test_inspeccion_cerrada_no_acepta_observaciones(client, db):
    db.firsts = [_inspeccion(estado="Aprobada")]

    respuesta = client.post("/observaciones/", json=CUERPO, headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 400
    assert "ya fue cerrada" in respuesta.json()["detail"]


def test_listar_observaciones_de_la_inspeccion(client, db):
    db.firsts = [fila(id_informe=30)]
    db.alls = [[_observacion(), _observacion(id_observacion=9, id_informe=30)]]

    respuesta = client.get("/observaciones/inspeccion/5", headers=auth("Cliente"))

    assert respuesta.status_code == 200
    assert [o["id_observacion"] for o in respuesta.json()] == [8, 9]


def test_listar_por_informe_inexistente_responde_404(client, db):
    respuesta = client.get("/observaciones/30", headers=auth("Inspector"))

    assert respuesta.status_code == 404


def test_listar_por_informe(client, db):
    db.firsts = [fila(id_informe=30)]
    db.alls = [[_observacion(id_informe=30)]]

    respuesta = client.get("/observaciones/30", headers=auth("Inspector"))

    assert respuesta.status_code == 200
    assert len(respuesta.json()) == 1


def test_modificar_observacion(client, db):
    observacion = _observacion()
    db.firsts = [observacion]

    respuesta = client.put("/observaciones/8", json={"nivel_riesgo": "Bajo"}, headers=auth("Inspector"))

    assert respuesta.status_code == 200
    assert observacion.nivel_riesgo == "Bajo"
    assert db.commits == 1


def test_modificar_observacion_inexistente_responde_404(client, db):
    respuesta = client.put("/observaciones/8", json={"nivel_riesgo": "Bajo"}, headers=auth("Inspector"))

    assert respuesta.status_code == 404


def test_el_inspector_elimina_su_observacion_con_auditoria(client, db):
    observacion = _observacion()
    db.firsts = [observacion, _inspeccion()]

    respuesta = client.delete("/observaciones/8", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 200
    assert db.deleted == [observacion]
    assert db.added[0].operacion == "DELETE"


def test_eliminar_observacion_de_informe_busca_la_inspeccion_del_informe(client, db):
    observacion = _observacion(id_inspeccion=None, id_informe=30)
    db.firsts = [observacion, fila(id_informe=30, id_inspeccion=5), _inspeccion()]

    respuesta = client.delete("/observaciones/8", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 200


def test_otro_rol_no_elimina_observaciones(client, db):
    db.firsts = [_observacion(), _inspeccion()]

    respuesta = client.delete("/observaciones/8", headers=auth("Coordinador", user_id=4))

    assert respuesta.status_code == 403
    assert db.deleted == []


def test_eliminar_observacion_inexistente_responde_404(client, db):
    respuesta = client.delete("/observaciones/8", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 404


def test_no_se_elimina_si_la_inspeccion_esta_cerrada(client, db):
    db.firsts = [_observacion(), _inspeccion(estado="Finalizada")]

    respuesta = client.delete("/observaciones/8", headers=auth("Inspector", user_id=4))

    assert respuesta.status_code == 400
