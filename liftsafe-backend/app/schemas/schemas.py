from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional, Literal
from datetime import datetime, date, time
from app.utils.password_validator import validate_password
from app.utils.auth_deps import DOCUMENT_TYPES, CLIENTE_ROL_ID


DocumentType = Literal["CC", "CE", "PA", "RC", "TI", "NIT", "PEP", "PPT", "CD"]

# ==========================================
# ESQUEMAS DE AUTENTICACIÓN Y USUARIOS
# ==========================================
class UsuarioLogin(BaseModel):
    correo: EmailStr
    contrasena: str

class UsuarioResponse(BaseModel):
    id_usuario: int
    nombre_completo: str
    correo: str
    nombre_rol: str

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    rol: str
    nombre: str

class AscensorResponse(BaseModel):
    id_ascensor: int
    codigo_interno: str
    marca: str
    modelo: str
    tipo_ascensor: str
    ciudad: str
    estado: str

    class Config:
        from_attributes = True

class InspeccionResponse(BaseModel):
    id_inspeccion: int
    codigo_ascensor: str
    marca: str
    modelo: str
    nombre_inspector: str
    fecha_inicio: Optional[datetime]
    estado: str

    class Config:
        from_attributes = True

class UsuarioRegister(BaseModel):
    nombre_completo: str
    correo: EmailStr
    contrasena: str
    telefono: Optional[str] = None
    tipo_documento: DocumentType
    documento_identidad: str
    nit: Optional[str] = None
    razon_social: Optional[str] = None
    id_rol: int = CLIENTE_ROL_ID

    @field_validator("contrasena")
    @classmethod
    def check_password(cls, v: str) -> str:
        validate_password(v)
        return v

    @field_validator("id_rol")
    @classmethod
    def only_cliente(cls, v: int) -> int:
        if v != CLIENTE_ROL_ID:
            raise ValueError("Solo los clientes pueden registrarse públicamente")
        return v

    @field_validator("tipo_documento")
    @classmethod
    def check_doc_type(cls, v: str) -> str:
        if v not in DOCUMENT_TYPES:
            raise ValueError("Tipo de documento no válido")
        return v

class UsuarioCreate(BaseModel):
    nombre_completo: str
    correo: EmailStr
    contrasena: str
    telefono: Optional[str] = None
    tipo_documento: DocumentType
    documento_identidad: str
    nit: Optional[str] = None
    razon_social: Optional[str] = None
    id_rol: int

    @field_validator("contrasena")
    @classmethod
    def check_password(cls, v: str) -> str:
        validate_password(v)
        return v

    # El rol Cliente ya no se bloquea aquí: el Asesor crea los clientes.
    # Quién puede crear qué rol lo controla la ruta (gestion_usuarios_controller).

    @field_validator("tipo_documento")
    @classmethod
    def check_doc_type(cls, v: str) -> str:
        if v not in DOCUMENT_TYPES:
            raise ValueError("Tipo de documento no válido")
        return v

# ============================================
# SCHEMA DE FELIPE - EDITAR USUARIO
# ============================================
class UsuarioUpdate(BaseModel):
    nombre_completo: Optional[str] = None
    correo: Optional[EmailStr] = None
    telefono: Optional[str] = None
    tipo_documento: Optional[str] = None
    documento_identidad: Optional[str] = None
    nit: Optional[str] = None
    razon_social: Optional[str] = None
    id_rol: Optional[int] = None
    estado: Optional[str] = None
    contrasena: Optional[str] = None

    @field_validator("contrasena")
    @classmethod
    def check_password_opt(cls, v):
        if v:
            validate_password(v)
        return v

    @field_validator("tipo_documento")
    @classmethod
    def check_doc_type_opt(cls, v):
        if v is not None and v not in DOCUMENT_TYPES:
            raise ValueError("Tipo de documento no válido")
        return v

class RecuperarClaveRequest(BaseModel):
    correo: EmailStr

class ResetClaveRequest(BaseModel):
    token: str
    nueva_contrasena: str

    @field_validator("nueva_contrasena")
    @classmethod
    def check_password(cls, v: str) -> str:
        validate_password(v)
        return v

class MessageResponse(BaseModel):
    message: str

class AscensorCreadoResponse(MessageResponse):
    id_ascensor: int

class InspeccionCreate(BaseModel):
    id_ascensor: int
    id_inspector: int
    fecha_programada: date
    tipo_servicio: str = "Periódica"
    observaciones: Optional[str] = None

# ==========================================
# ESQUEMAS DE USUARIO-ASCENSOR (DAYAN)
# ==========================================
class UsuarioAscensorBase(BaseModel):
    id_usuario: int
    id_ascensor: int
    tipo_asignacion: str
    fecha_asignacion: date
    observaciones: str | None = None

class UsuarioAscensorCreate(UsuarioAscensorBase):
    pass

class UsuarioAscensorUpdate(BaseModel):
    tipo_asignacion: str | None = None
    fecha_desasignacion: date | None = None
    observaciones: str | None = None

class UsuarioAscensorResponse(UsuarioAscensorBase):
    id_usuario_ascensor: int
    fecha_desasignacion: date | None = None
    usuario: dict | None = None
    ascensor: dict | None = None

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE AUDITORIA (DAYAN)
# ==========================================
class AuditoriaResponse(BaseModel):
    id_auditoria: int
    id_usuario: int | None
    usuario_nombre: str | None = None
    tabla_afectada: str
    operacion: str
    id_registro: int | None
    datos_anteriores: str | None
    datos_nuevos: str | None
    ip_origen: str | None
    user_agent: str | None
    fecha_evento: datetime

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE SOLICITUDES (LUZ)
# ==========================================
class SolicitudBase(BaseModel):
    id_ascensor: int
    tipo_servicio: str
    prioridad: str
    fecha_deseada: Optional[date] = None
    observaciones: Optional[str] = None

class SolicitudCreate(SolicitudBase):
    pass

class SolicitudUpdate(BaseModel):
    tipo_servicio: Optional[str] = None
    prioridad: Optional[str] = None
    fecha_deseada: Optional[date] = None
    observaciones: Optional[str] = None
    estado: Optional[str] = None

class SolicitudResponse(SolicitudBase):
    id_solicitud: int
    id_cliente: int
    estado: str
    fecha_solicitud: date
    fecha_registro: datetime
    ascensor: Optional[dict] = None
    cliente: Optional[dict] = None

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE PROGRAMACIÓN (LUZ)
# ==========================================
class ProgramacionBase(BaseModel):
    id_solicitud: int
    id_inspector: int
    fecha_programada: date
    hora_inicio: str
    hora_fin_estimada: Optional[str] = None

class ProgramacionCreate(ProgramacionBase):
    pass

class ProgramacionUpdate(BaseModel):
    id_inspector: Optional[int] = None
    fecha_programada: Optional[date] = None
    hora_inicio: Optional[str] = None
    # ✅ FIX: faltaba este campo -> routes/programacion.py (reasignar_inspector)
    # ya intentaba leer data.hora_fin_estimada y como Pydantic no deja leer un
    # atributo que no existe en el modelo, esa rama tiraba AttributeError
    # (500) apenas alguien reasignaba con una hora de fin.
    hora_fin_estimada: Optional[str] = None
    estado: Optional[str] = None
    motivo_cancelacion: Optional[str] = None

# FIX: no puede heredar de ProgramacionBase (que define hora_inicio/
# hora_fin_estimada como str, el formato "HH:MM" que manda el frontend al
# CREAR). El objeto que realmente se devuelve es la fila de la tabla
# `programacion` ya guardada, donde esas columnas son DATETIME reales
# (ver models.py) -> validarlas contra "str" fallaba con un error de
# pydantic. Ademas "solicitud"/"inspector" como Optional[dict] tampoco
# servian: `Programacion.solicitud` es una relacion SQLAlchemy (un objeto,
# no un dict) y `Programacion` ni siquiera tiene una relacion `inspector`.
# Cualquiera de los dos problemas hacia que la respuesta fallara DESPUES del
# db.commit() -> el navegador veia "Failed to fetch"/bloqueado por CORS (FastAPI
# no agrega headers de CORS a una excepcion no controlada) aunque la
# asignacion ya habia quedado guardada en la base de datos.
class ProgramacionResponse(BaseModel):
    id_programacion: int
    id_solicitud: int
    id_inspector: int
    fecha_programada: date
    # FIX: son columnas TIME reales en la base de datos (ver
    # liftsafe_db.sql), no DATETIME -> el tipo aqui tiene que ser time, no
    # datetime, o la respuesta vuelve a fallar despues de guardar.
    hora_inicio: Optional[time] = None
    hora_fin_estimada: Optional[time] = None
    estado: str
    fecha_creacion: datetime

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE NOTIFICACIONES (LUZ)
# ==========================================
class NotificacionBase(BaseModel):
    id_usuario_destino: int
    mensaje: str
    enlace: str | None = None
    leida: bool = False

class NotificacionCreate(NotificacionBase):
    pass

class NotificacionUpdate(BaseModel):
    leida: bool | None = None

class NotificacionResponse(NotificacionBase):
    id_notificacion: int
    fecha_creacion: datetime

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE ENCUESTA DE SATISFACCIÓN
# ==========================================
class EncuestaRespuestaCreate(BaseModel):
    calificacion: int  # 1 (peor) a 5 (mejor)
    comentario: Optional[str] = None

    @field_validator('calificacion')
    @classmethod
    def validar_calificacion(cls, v):
        if v < 1 or v > 5:
            raise ValueError('La calificación debe estar entre 1 y 5')
        return v

# ==========================================
# ESQUEMAS DE CHECKLIST (FELIPE)
# ==========================================
class DetalleChecklistBase(BaseModel):
    id_inspeccion: int
    id_item: int
    resultado: str  # Cumple, No Cumple, No Aplica
    observacion: Optional[str] = None
    accion_requerida: Optional[str] = None

class DetalleChecklistCreate(DetalleChecklistBase):
    pass

class DetalleChecklistResponse(DetalleChecklistBase):
    id_detalle: int
    fecha_registro: datetime

    class Config:
        from_attributes = True

class ChecklistItemResponse(BaseModel):
    id_item: int
    id_categoria: int
    codigo_item: str
    descripcion: str
    criterio_cumplimiento: Optional[str] = None
    nivel_criticidad: str
    obligatorio: Optional[bool] = None
    orden_visualizacion: int

    class Config:
        from_attributes = True

class ChecklistCategoriaResponse(BaseModel):
    id_categoria: int
    nombre_categoria: str
    descripcion: Optional[str] = None
    orden_visualizacion: int
    norma_referencia: Optional[str] = None
    items: list[ChecklistItemResponse] = []

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE OBSERVACIONES (FELIPE)
# ==========================================
class ObservacionBase(BaseModel):
    id_informe: Optional[int] = None
    id_inspeccion: Optional[int] = None
    tipo_observacion: str
    descripcion: str
    nivel_riesgo: str
    requiere_atencion_inmediata: bool = False
    fecha_limite_recomendada: Optional[date] = None

class ObservacionCreate(ObservacionBase):
    pass

class ObservacionUpdate(BaseModel):
    tipo_observacion: Optional[str] = None
    descripcion: Optional[str] = None
    nivel_riesgo: Optional[str] = None
    requiere_atencion_inmediata: Optional[bool] = None
    fecha_limite_recomendada: Optional[date] = None

class ObservacionResponse(ObservacionBase):
    id_observacion: int
    fecha_registro: datetime

    class Config:
        from_attributes = True

# ==========================================
# ESQUEMAS DE FOTOGRAFÍAS (VALENTINA)
# ==========================================
class FotografiaBase(BaseModel):
    id_informe: int | None = None
    id_item: int | None = None
    descripcion: str | None = None
    tipo_evidencia: str | None = None

class FotografiaCreate(FotografiaBase):
    pass

class FotografiaResponse(FotografiaBase):
    id_foto: int
    id_inspeccion: int | None = None
    nombre_archivo: str
    ruta_archivo: str
    tamano_kb: int | None = None
    fecha_captura: datetime
    latitud: float | None = None
    longitud: float | None = None
    # ✅ FIX: la columna "sincronizado" en la BD es nullable (Boolean,
    # nullable=True), pero este schema la pedía obligatoria -> cualquier
    # fila antigua con sincronizado=NULL hacía fallar la validación de
    # Pydantic con un 500 (y ese 500 sin headers CORS se veía en el
    # navegador como si fuera un bloqueo de CORS). Mismo patrón de bug que
    # ya se corrigió antes en otros endpoints de este proyecto.
    sincronizado: bool | None = None

    class Config:
        from_attributes = True

class FotografiaUpdate(BaseModel):
    descripcion: Optional[str] = None
    tipo_evidencia: Optional[str] = None

# ==========================================
# ESQUEMAS DE FIRMA (VALENTINA)
# ==========================================
class FirmaRequest(BaseModel):
    firma: str  # base64
    # Solo para la firma presencial del cliente en el equipo del inspector:
    # quién firmó realmente (queda en la auditoría).
    nombre_firmante: Optional[str] = None
    documento_firmante: Optional[str] = None

class FirmaResponse(BaseModel):
    mensaje: str
    fecha_firma: datetime | None = None

# ==========================================
# ESQUEMAS DE ACTUALIZACIÓN (EQUIPO)
# ==========================================
# Límites de las columnas de `ascensor` (liftsafe_db.sql): si el API acepta algo más
# grande, MySQL falla y el cliente recibe un 500 (hallazgo S6); se rechaza antes con 422.
MAX_INT = 2_147_483_647  # INT con signo de MySQL


class AscensorCreate(BaseModel):
    id_cliente: int
    codigo_interno: str = Field(max_length=50)
    marca: str = Field(max_length=80)
    modelo: str = Field(max_length=80)
    numero_serie: str = Field(max_length=80)
    tipo_ascensor: str = Field(max_length=50)
    capacidad_kg: int = Field(le=MAX_INT)
    capacidad_personas: Optional[int] = Field(default=None, le=MAX_INT)
    numero_pisos: int = Field(le=MAX_INT)
    velocidad_ms: Optional[float] = None
    ubicacion_exacta: str = Field(max_length=200)
    direccion_completa: str = Field(max_length=250)
    ciudad: str = Field(max_length=100)
    estado: str = Field(max_length=255)
    fecha_instalacion: Optional[date] = None
    id_sede: Optional[int] = None

class AscensorUpdate(BaseModel):
    id_cliente: Optional[int] = None
    codigo_interno: Optional[str] = Field(default=None, max_length=50)
    marca: Optional[str] = Field(default=None, max_length=80)
    modelo: Optional[str] = Field(default=None, max_length=80)
    numero_serie: Optional[str] = Field(default=None, max_length=80)
    tipo_ascensor: Optional[str] = Field(default=None, max_length=50)
    capacidad_kg: Optional[int] = Field(default=None, le=MAX_INT)
    capacidad_personas: Optional[int] = Field(default=None, le=MAX_INT)
    numero_pisos: Optional[int] = Field(default=None, le=MAX_INT)
    velocidad_ms: Optional[float] = None
    ubicacion_exacta: Optional[str] = Field(default=None, max_length=200)
    direccion_completa: Optional[str] = Field(default=None, max_length=250)
    ciudad: Optional[str] = Field(default=None, max_length=100)
    estado: Optional[str] = Field(default=None, max_length=255)
    fecha_instalacion: Optional[date] = None
    id_sede: Optional[int] = None

class InspeccionUpdate(BaseModel):
    estado: Optional[str] = None
    observaciones_generales: Optional[str] = None
    fecha_fin: Optional[datetime] = None
    firma_inspector: Optional[str] = None
    firma_cliente: Optional[str] = None

# ==========================================
# ESQUEMA DE APROBACIÓN DE INFORME (RF-023, paso 7 del flujo)
# ==========================================
class InformeRevisionRequest(BaseModel):
    decision: Literal["Aprobado", "Rechazado"]
    concepto_tecnico: Optional[str] = None
    observaciones_revision: Optional[str] = None


# ============ SEDES DEL CLIENTE ============

class SedeCreate(BaseModel):
    nombre: str
    direccion: Optional[str] = None
    ciudad: Optional[str] = None

class SedeUpdate(BaseModel):
    nombre: Optional[str] = None
    direccion: Optional[str] = None
    ciudad: Optional[str] = None
