"""Semana 7 · Pruebas de API de /dashboard (tarjetas, gráficos y listas del
panel de inicio). Sesión falsa: cada consulta devuelve lo que prepara el test."""
from datetime import date, datetime

from tests.fakes import auth, fila


def test_stats_devuelve_los_totales_del_sistema(client, db):
    db.count_value = 7
    db.alls = [[("Aprobada", 3), ("En Progreso", 2)]]

    respuesta = client.get("/dashboard/stats", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["total_usuarios"] == 7
    assert cuerpo["ascensores_registrados"] == 7
    assert cuerpo["inspecciones_estado"] == [{"estado": "Aprobada", "cantidad": 3},
                                             {"estado": "En Progreso", "cantidad": 2}]


def test_stats_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("sin conexión")

    respuesta = client.get("/dashboard/stats", headers=auth("Administrador"))

    assert respuesta.status_code == 500
    assert respuesta.json() == {"detail": "Error al obtener estadísticas: sin conexión"}


def test_charts_arma_las_series_y_el_cumplimiento_mensual(client, db):
    db.firsts = [("2026-10", 4)]  # hay inspecciones con fecha de inicio
    db.alls = [
        [("2026-10", 4), ("2026-11", 6)],                 # inspecciones por mes
        [("Activo", 9), ("Fuera de servicio", 1)],        # ascensores por estado
        [("Aprobada", 8)],                                # inspecciones por estado
        [("Calle 45 # 13-20", "Lucía", 5), (None, None, 2)],  # top edificios
        [("2026-10", "Aprobado", 3), ("2026-10", "Rechazado", 1), ("2026-11", "Rechazado", 2)],
    ]

    respuesta = client.get("/dashboard/charts", headers=auth("Coordinador"))

    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["monthlyInspections"] == [{"month": "2026-10", "total": 4}, {"month": "2026-11", "total": 6}]
    assert cuerpo["topBuildings"][1] == {"building": "Sin dirección", "inspecciones": 2}
    assert cuerpo["complianceTrend"] == [{"month": "2026-10", "cumplimiento": 75.0},
                                         {"month": "2026-11", "cumplimiento": 0.0}]


def test_charts_sin_fechas_de_inicio_usa_la_fecha_de_creacion(client, db):
    db.firsts = [None]
    db.alls = [[("2026-11", 1)], [], [], [], []]

    respuesta = client.get("/dashboard/charts", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    assert respuesta.json()["inspecciones_mes"] == [{"mes": "2026-11", "total": 1}]


def test_charts_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("caída")

    respuesta = client.get("/dashboard/charts", headers=auth("Administrador"))

    assert respuesta.status_code == 500


def test_usuarios_del_dashboard_para_el_admin(client, db):
    db.alls = [[fila(id_usuario=1, nombre_completo="Andrea Rojas", correo="a@example.com",
                     rol=fila(nombre_rol="Administrador"), estado="activo"),
                fila(id_usuario=2, nombre_completo="Sin Rol", correo="s@example.com", rol=None, estado="inactivo")]]

    respuesta = client.get("/dashboard/usuarios", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    assert respuesta.json()[0]["role"] == "Administrador"
    assert respuesta.json()[1]["rol"] == "Sin rol"


def test_usuarios_del_dashboard_para_el_asesor(client, db):
    db.alls = [[fila(id_usuario=5, nombre_completo="Lucía", correo="l@example.com",
                     rol=fila(nombre_rol="Cliente"), estado="activo")]]

    respuesta = client.get("/dashboard/usuarios", headers=auth("Asesor"))

    assert respuesta.status_code == 200
    assert respuesta.json()[0]["role"] == "Cliente"


def test_usuarios_del_dashboard_prohibido_para_el_inspector(client, db):
    respuesta = client.get("/dashboard/usuarios", headers=auth("Inspector"))

    assert respuesta.status_code == 403


def test_usuarios_del_dashboard_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("caída")

    respuesta = client.get("/dashboard/usuarios", headers=auth("Administrador"))

    assert respuesta.status_code == 500


def _inspeccion(**cambios):
    datos = dict(id_inspeccion=3, id_ascensor=7, fecha_creacion=datetime(2026, 11, 1, 8, 0),
                 estado="Aprobada", fecha_inicio=datetime(2026, 11, 2, 8, 0), fecha_fin=None,
                 inspector_rel=fila(nombre_completo="Óscar Lozano"),
                 ascensor=fila(direccion_completa="Calle 45 # 13-20", codigo_interno="ASC-077"))
    datos.update(cambios)
    return fila(**datos)


def test_inspecciones_del_dashboard(client, db):
    db.alls = [[_inspeccion(), _inspeccion(id_inspeccion=4, inspector_rel=None, ascensor=None)]]

    respuesta = client.get("/dashboard/inspecciones", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    primera, segunda = respuesta.json()
    assert primera["elevator"] == "ASC-077" and primera["inspector"] == "Óscar Lozano"
    assert segunda["building"] is None


def test_inspecciones_del_dashboard_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("caída")

    assert client.get("/dashboard/inspecciones", headers=auth("Administrador")).status_code == 500


def test_ascensores_del_dashboard(client, db):
    db.alls = [[fila(id_ascensor=7, codigo_interno="ASC-077", marca="Orona", modelo="3G", estado="Activo",
                     id_cliente=5, ubicacion_exacta="Torre B", direccion_completa="Calle 45", ciudad="Bogotá",
                     cliente=fila(nombre_completo="Lucía"), numero_serie="SN-1", tipo_ascensor="Pasajeros",
                     capacidad_kg=630, capacidad_personas=8, numero_pisos=9, velocidad_ms=1.0, id_sede=None,
                     sede=None)]]

    respuesta = client.get("/dashboard/ascensores", headers=auth("Administrador"))

    assert respuesta.status_code == 200
    assert respuesta.json()[0]["client"] == "Lucía"
    assert respuesta.json()[0]["sede"] is None


def test_ascensores_del_dashboard_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("caída")

    assert client.get("/dashboard/ascensores", headers=auth("Administrador")).status_code == 500


def test_informes_del_cliente_solo_los_suyos(client, db):
    db.alls = [[_inspeccion(fecha_fin=date(2026, 11, 3))]]

    respuesta = client.get("/dashboard/informes", headers=auth("Cliente", user_id=5))

    assert respuesta.status_code == 200
    assert respuesta.json()[0]["date"] == "2026-11-03"


def test_informes_con_bd_caida_responde_500(client, db):
    db.error = RuntimeError("caída")

    assert client.get("/dashboard/informes", headers=auth("Administrador")).status_code == 500
