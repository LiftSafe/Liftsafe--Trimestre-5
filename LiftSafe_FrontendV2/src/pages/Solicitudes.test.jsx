// Semana 7 · Pruebas de la pantalla Solicitudes (flujo crítico 3): el cliente
// crea, edita y cancela; el coordinador asigna inspector; el admin elimina.
// Servicios simulados: no hay red.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Solicitudes from './Solicitudes'
import { renderWithProviders } from '../test/renderWithProviders'
import { solicitudService } from '../services/solicitudService'
import { ascensorService } from '../services/ascensorService'
import { usuarioService } from '../services/usuarioService'
import { programacionService } from '../services/programacionService'
import { clienteService } from '../services/clienteService'
import { hoyLocal } from '../utils/fechas'

const auth = { user: { role: 'Cliente' } }
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../services/solicitudService', () => ({
  solicitudService: { listar: vi.fn(), crear: vi.fn(), modificar: vi.fn(), cancelar: vi.fn(), eliminar: vi.fn() },
}))
vi.mock('../services/ascensorService', () => ({ ascensorService: { listar: vi.fn() } }))
vi.mock('../services/usuarioService', () => ({ usuarioService: { listarInspectores: vi.fn() } }))
vi.mock('../services/programacionService', () => ({ programacionService: { asignar: vi.fn() } }))
vi.mock('../services/clienteService', () => ({ clienteService: { misSedes: vi.fn() } }))
vi.mock('../components/CancelarVisitaDialog', () => ({
  default: ({ solicitud, onClose, onCancelada }) => (
    <div role="dialog" aria-label="Cancelar visita">
      visita {solicitud.id_solicitud}
      <button type="button" onClick={onCancelada}>Confirmar cancelación</button>
      <button type="button" onClick={onClose}>Volver</button>
    </div>
  ),
}))

const ascensores = [
  { id_ascensor: 3, codigo_interno: 'ASC-003', marca: 'Orona', modelo: '3G' },
  { id_ascensor: 4, codigo_interno: 'ASC-004', marca: 'Otis', modelo: 'Gen2' },
]
// Ascensores repartidos en dos edificios (sedes) del cliente
const ascensoresConSede = [
  { ...ascensores[0], id_sede: 11, sede: 'Torre A' },
  { ...ascensores[1], id_sede: 12, sede: 'Torre B' },
]
const solicitud = (cambios = {}) => ({
  id_solicitud: 10, id_ascensor: 3, tipo_servicio: 'Inspección Periódica', prioridad: 'Alta',
  fecha_solicitud: '2026-11-20', fecha_deseada: '2026-12-01', estado: 'Pendiente', observaciones: 'Ruido en cabina',
  ascensor: { codigo_interno: 'ASC-003', marca: 'Orona', modelo: '3G', direccion_completa: 'Calle 45', ciudad: 'Bogotá' },
  cliente: { nombre_completo: 'Lucía Fernández', telefono: '3105550103', correo: 'lucia@example.com' },
  ...cambios,
})
const lista = [
  solicitud(),
  solicitud({ id_solicitud: 11, id_ascensor: 4, estado: 'Programada', prioridad: 'Crítica',
    ascensor: { codigo_interno: 'ASC-004' }, cliente: null }),
  solicitud({ id_solicitud: 12, estado: 'Finalizada', prioridad: 'Baja', ascensor: null }),
]

beforeEach(() => {
  vi.resetAllMocks()
  auth.user = { role: 'Cliente' }
  solicitudService.listar.mockResolvedValue(lista)
  ascensorService.listar.mockResolvedValue(ascensores)
  clienteService.misSedes.mockResolvedValue([])
  usuarioService.listarInspectores.mockResolvedValue([
    { id_usuario: 40, nombre_completo: 'Óscar Lozano', correo: 'oscar@example.com' },
  ])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const fila = (texto) => screen.getAllByText(texto)[0].closest('tr')

async function elegir(user, dialogo, campo, opcion) {
  await user.click(within(dialogo).getByRole('combobox', { name: campo }))
  await user.click(await screen.findByRole('option', { name: opcion }))
}

describe('<Solicitudes /> listado', () => {
  it('should show the counters and the table', async () => {
    renderWithProviders(<Solicitudes />)

    expect(await screen.findByText('Solicitudes de Inspección')).toBeInTheDocument()
    expect(screen.getByText('Total').previousSibling).toHaveTextContent('3')
    expect(screen.getByText('Pendientes').previousSibling).toHaveTextContent('1')
    expect(screen.getByText('Programadas').previousSibling).toHaveTextContent('1')
    expect(screen.getByText('Finalizadas').previousSibling).toHaveTextContent('1')
  })

  it('should filter by the cards and clear the filter chip', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(screen.getByText('Programadas'))
    expect(screen.getByText(/Mostrando: Programada/)).toBeInTheDocument()
    expect(screen.queryByText('ASC-003')).not.toBeInTheDocument()
    await user.click(screen.getByText('Finalizadas'))
    await user.click(screen.getByText('Pendientes'))
    await user.click(screen.getByText('Total'))
    expect(screen.queryByText(/Mostrando:/)).not.toBeInTheDocument()
  })

  it('should show the empty message and the loading error', async () => {
    solicitudService.listar.mockRejectedValueOnce(new Error('caída'))
    renderWithProviders(<Solicitudes />)
    expect(await screen.findByText('Error al cargar las solicitudes. Verifica tu conexión.')).toBeInTheDocument()
    expect(screen.getByText('No hay solicitudes registradas')).toBeInTheDocument()
  })

  it('should tell other roles that only clients create requests', async () => {
    auth.user = { role: 'Inspector' }
    ascensorService.listar.mockRejectedValue(new Error('sin permiso'))
    renderWithProviders(<Solicitudes />)
    expect(await screen.findByText('Solo los clientes pueden crear nuevas solicitudes de inspección.')).toBeInTheDocument()
  })
})

describe('<Solicitudes /> el cliente crea y edita', () => {
  it('should create a request with the chosen elevator and reload', async () => {
    const user = userEvent.setup()
    solicitudService.crear.mockResolvedValue({})
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(screen.getByRole('button', { name: 'Nueva solicitud' }))
    const dialogo = screen.getByRole('dialog', { name: 'Nueva solicitud de inspección' })
    await elegir(user, dialogo, /^Ascensor/, /^ASC-004/)
    await elegir(user, dialogo, /^Prioridad/, 'Crítica')
    fireEvent.change(within(dialogo).getByLabelText('Observaciones'), { target: { value: 'Puerta lenta' } })
    await user.click(within(dialogo).getByRole('button', { name: 'Crear' }))

    await waitFor(() => expect(solicitudService.crear).toHaveBeenCalledWith({
      id_ascensor: 4, tipo_servicio: 'Inspección Periódica', prioridad: 'Crítica',
      fecha_deseada: null, observaciones: 'Puerta lenta',
    }))
    await waitFor(() => expect(solicitudService.listar).toHaveBeenCalledTimes(2))
  })

  it('should validate the elevator and a past date before sending', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(screen.getByRole('button', { name: 'Nueva solicitud' }))
    const dialogo = screen.getByRole('dialog')

    fireEvent.change(within(dialogo).getByLabelText('Fecha deseada'), { target: { value: '2020-01-01' } })
    await user.click(within(dialogo).getByRole('button', { name: 'Crear' }))

    expect(within(dialogo).getByText('Selecciona un ascensor')).toBeInTheDocument()
    expect(within(dialogo).getByText('No se puede seleccionar una fecha anterior a hoy')).toBeInTheDocument()
    expect(solicitudService.crear).not.toHaveBeenCalled()
    // El mínimo del calendario es la fecha LOCAL de hoy
    expect(within(dialogo).getByLabelText('Fecha deseada')).toHaveAttribute('min', hoyLocal())
  })

  it('should show the API error inside the form', async () => {
    const user = userEvent.setup()
    solicitudService.crear.mockRejectedValue(new Error('El ascensor no pertenece a este cliente'))
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(screen.getByRole('button', { name: 'Nueva solicitud' }))
    const dialogo = screen.getByRole('dialog')
    await elegir(user, dialogo, /^Ascensor/, /^ASC-003/)
    await user.click(within(dialogo).getByRole('button', { name: 'Crear' }))
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('El ascensor no pertenece a este cliente')
  })

  it('should show the building of each elevator in the table', async () => {
    ascensorService.listar.mockResolvedValue(ascensoresConSede)
    renderWithProviders(<Solicitudes />)
    expect(await within(await screen.findByText('ASC-004').then((n) => n.closest('tr'))).findByText('Torre B')).toBeInTheDocument()
  })

  it('should ask first for the building when the client has buildings', async () => {
    const user = userEvent.setup()
    ascensorService.listar.mockResolvedValue(ascensoresConSede)
    clienteService.misSedes.mockResolvedValue([
      { id_sede: 11, nombre: 'Torre A', direccion: 'Calle 45 # 13-20' },
      { id_sede: 12, nombre: 'Torre B', direccion: '' },
    ])
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(screen.getByRole('button', { name: 'Nueva solicitud' }))
    const dialogo = screen.getByRole('dialog')

    await user.click(within(dialogo).getByRole('button', { name: 'Crear' }))
    expect(within(dialogo).getByText('Selecciona un edificio')).toBeInTheDocument()

    await elegir(user, dialogo, /^Edificio/, /^Torre A \(Calle 45/)
    await elegir(user, dialogo, /^Ascensor/, /^ASC-003/)
    // Al cambiar de edificio, el ascensor de otro edificio se limpia
    await elegir(user, dialogo, /^Edificio/, /^Torre B/)
    expect(within(dialogo).getByRole('combobox', { name: /^Ascensor/ })).not.toHaveTextContent('ASC-003')
  })

  it('should edit a pending request and send the changes', async () => {
    const user = userEvent.setup()
    solicitudService.modificar.mockResolvedValue({})
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Editar' }))
    const dialogo = screen.getByRole('dialog', { name: 'Editar solicitud' })
    await elegir(user, dialogo, /^Tipo de servicio/, 'Post-mantenimiento')
    await user.click(within(dialogo).getByRole('button', { name: 'Actualizar' }))

    await waitFor(() => expect(solicitudService.modificar).toHaveBeenCalledWith(10, expect.objectContaining({
      tipo_servicio: 'Post-mantenimiento', id_ascensor: 3, observaciones: 'Ruido en cabina',
    })))
  })

  it('should close the form with Cancelar', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(screen.getByRole('button', { name: 'Nueva solicitud' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('<Solicitudes /> cancelar y eliminar', () => {
  it('should cancel a pending request after confirming', async () => {
    const user = userEvent.setup()
    solicitudService.cancelar.mockResolvedValue({})
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Cancelar' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar solicitud' }))

    await waitFor(() => expect(solicitudService.cancelar).toHaveBeenCalledWith(10))
  })

  it('should show the error when cancelling fails', async () => {
    const user = userEvent.setup()
    solicitudService.cancelar.mockRejectedValue(new Error('Solo se pueden modificar solicitudes pendientes'))
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Cancelar' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar solicitud' }))
    expect(await screen.findByText('Solo se pueden modificar solicitudes pendientes')).toBeInTheDocument()
  })

  it('should let the admin delete a request (and show the error if it fails)', async () => {
    const user = userEvent.setup()
    auth.user = { role: 'Administrador' }
    solicitudService.eliminar.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('No se pudo eliminar'))
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Eliminar' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }))
    await waitFor(() => expect(solicitudService.eliminar).toHaveBeenCalledWith(10))
    await waitFor(() => expect(solicitudService.listar).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await screen.findByText('ASC-003')
    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Eliminar' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar' }))
    expect(await screen.findByText('No se pudo eliminar')).toBeInTheDocument()
  })
})

describe('<Solicitudes /> el coordinador asigna inspector', () => {
  beforeEach(() => { auth.user = { role: 'Coordinador' } })

  it('should show the request data and assign an available inspector', async () => {
    const user = userEvent.setup()
    programacionService.asignar.mockResolvedValue({})
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Asignar' }))
    const dialogo = screen.getByRole('dialog', { name: 'Asignar inspector' })
    expect(within(dialogo).getByText('ASC-003 · Orona 3G')).toBeInTheDocument()
    expect(within(dialogo).getByText('Calle 45, Bogotá')).toBeInTheDocument()
    expect(within(dialogo).getByText('Ruido en cabina')).toBeInTheDocument()

    const manana = new Date()
    manana.setDate(manana.getDate() + 1)
    const fecha = `${manana.getFullYear()}-${String(manana.getMonth() + 1).padStart(2, '0')}-${String(manana.getDate()).padStart(2, '0')}`
    fireEvent.change(within(dialogo).getByLabelText('Fecha programada *'), { target: { value: fecha } })
    fireEvent.change(within(dialogo).getByLabelText('Hora de inicio *'), { target: { value: '08:30' } })
    await waitFor(() => expect(usuarioService.listarInspectores).toHaveBeenCalledWith(fecha))
    await elegir(user, dialogo, /^Inspector/, /Óscar Lozano/)
    await user.click(within(dialogo).getByRole('button', { name: 'Asignar inspector' }))

    await waitFor(() => expect(programacionService.asignar).toHaveBeenCalledWith({
      id_solicitud: 10, id_inspector: 40, fecha_programada: fecha, hora_inicio: '08:30',
    }))
  })

  it('should not schedule in the past and should show the API error', async () => {
    const user = userEvent.setup()
    programacionService.asignar.mockRejectedValue(new Error('El inspector ya tiene una visita a esa hora'))
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Asignar' }))
    const dialogo = screen.getByRole('dialog', { name: 'Asignar inspector' })

    fireEvent.change(within(dialogo).getByLabelText('Fecha programada *'), { target: { value: '2020-01-01' } })
    fireEvent.change(within(dialogo).getByLabelText('Hora de inicio *'), { target: { value: '08:30' } })
    await elegir(user, dialogo, /^Inspector/, /Óscar Lozano/)
    await user.click(within(dialogo).getByRole('button', { name: 'Asignar inspector' }))
    expect(await within(dialogo).findByText('No se puede agendar en una fecha anterior a hoy')).toBeInTheDocument()

    fireEvent.change(within(dialogo).getByLabelText('Fecha programada *'), { target: { value: hoyLocal() } })
    await user.click(within(dialogo).getByRole('button', { name: 'Asignar inspector' }))
    expect(await within(dialogo).findByText('El inspector ya tiene una visita a esa hora')).toBeInTheDocument()

    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Asignar inspector' })).not.toBeInTheDocument())
  })

  it('should say when there are no inspectors available', async () => {
    const user = userEvent.setup()
    usuarioService.listarInspectores.mockRejectedValue(new Error('caída'))
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')
    await user.click(within(fila('ASC-003')).getByRole('button', { name: 'Asignar' }))
    expect(await screen.findByText('No hay inspectores disponibles para esta fecha')).toBeInTheDocument()
  })

  it('should open the cancel-visit dialog for a scheduled request and reload after cancelling', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Solicitudes />)
    await screen.findByText('Solicitudes de Inspección')

    await user.click(screen.getByRole('button', { name: 'Cancelar visita' }))
    expect(screen.getByText('visita 11')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelación' }))

    await waitFor(() => expect(solicitudService.listar).toHaveBeenCalledTimes(2))
  })
})
