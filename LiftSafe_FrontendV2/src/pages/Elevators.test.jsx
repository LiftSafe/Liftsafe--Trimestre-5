// Semana 7 · Pruebas de la pantalla Ascensores (listado, filtro por edificio,
// registrar, editar y eliminar). Servicios simulados: no hay red.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Elevators from './Elevators'
import { renderWithProviders } from '../test/renderWithProviders'
import { fetchAscensores } from '../services/dashboardService'
import { ascensorService } from '../services/ascensorService'
import { clienteService } from '../services/clienteService'

const auth = { user: { role: 'Administrador' }, hasAction: () => true, logout: vi.fn() }
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../services/dashboardService', () => ({ fetchAscensores: vi.fn() }))
vi.mock('../services/ascensorService', () => ({
  ascensorService: { crear: vi.fn(), modificar: vi.fn(), eliminar: vi.fn() },
}))
vi.mock('../services/clienteService', () => ({
  clienteService: { listar: vi.fn(), listarSedes: vi.fn() },
}))

const ascensores = [
  { id: 1, id_cliente: 5, building: 'Calle 45 # 13-20', sede: 'Torre B', brand: 'Orona', model: '3G',
    location: 'Punto fijo', city: 'Bogotá', floors: 9, capacity: 630, status: 'Activo',
    codigo_interno: 'ASC-001', numero_serie: 'SN-1', type: 'Eléctrico', capacity_personas: 8, velocidad_ms: 1 },
  { id: 2, id_cliente: 6, building: 'Av. 68 # 22-10', brand: 'Otis', model: 'Gen2', city: 'Medellín',
    floors: 4, capacity: null, status: 'Fuera de servicio' },
]

beforeEach(() => {
  vi.clearAllMocks()
  auth.user = { role: 'Administrador' }
  fetchAscensores.mockResolvedValue(ascensores)
  clienteService.listar.mockResolvedValue([
    { id_usuario: 5, nombre_completo: 'Lucía Fernández', total_sedes: 2 },
    { id_usuario: 6, nombre_completo: 'Hernán Castaño', total_sedes: 1 },
  ])
  clienteService.listarSedes.mockResolvedValue([])
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

const fila = (texto) => screen.getByText(texto).closest('tr')

describe('<Elevators /> listado', () => {
  it('should list the elevators with capacity, location and sede', async () => {
    renderWithProviders(<Elevators />)

    expect(await screen.findByText('Calle 45 # 13-20')).toBeInTheDocument()
    expect(screen.getByText('Sede: Torre B')).toBeInTheDocument()
    expect(screen.getByText('630 kg')).toBeInTheDocument()
    expect(within(fila('Av. 68 # 22-10')).getByText('—')).toBeInTheDocument()
    expect(within(fila('Av. 68 # 22-10')).getByText('Medellín')).toBeInTheDocument()
  })

  it('should show the empty message', async () => {
    fetchAscensores.mockResolvedValue([])
    renderWithProviders(<Elevators />)
    expect(await screen.findByText('No hay ascensores registrados')).toBeInTheDocument()
  })

  it('should filter by the building that comes in the URL and clear the filter', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Elevators />, { route: '/dashboard/ascensores?cliente=6&nombre=Conjunto Robles' })

    expect(await screen.findByText('Av. 68 # 22-10')).toBeInTheDocument()
    expect(screen.queryByText('Calle 45 # 13-20')).not.toBeInTheDocument()
    const chip = screen.getByText('Edificio: Conjunto Robles').closest('.MuiChip-root')
    await user.click(within(chip).getByTestId('CancelIcon'))
  })

  it('should hide edit and delete for the Director Técnico (supervision mode)', async () => {
    auth.user = { role: 'Director Técnico' }
    renderWithProviders(<Elevators />)
    await screen.findByText('Calle 45 # 13-20')
    expect(screen.queryByTitle('Editar ascensor')).not.toBeInTheDocument()
    expect(screen.queryByTitle('Eliminar ascensor')).not.toBeInTheDocument()
  })
})

async function abrirRegistrar(user) {
  await screen.findByText('Calle 45 # 13-20')
  await user.click(screen.getByRole('button', { name: 'Registrar ascensor' }))
  return screen.getByRole('dialog', { name: 'Registrar ascensor' })
}

async function elegir(user, dialogo, campo, opcion) {
  await user.click(within(dialogo).getByRole('combobox', { name: campo }))
  await user.click(await screen.findByRole('option', { name: opcion }))
}

function escribir(dialogo, etiqueta, valor) {
  fireEvent.change(within(dialogo).getByLabelText(etiqueta, { exact: false }), { target: { value: valor } })
}

describe('<Elevators /> registrar', () => {
  it('should ask for the sede when the client has two or more and fill address and city from it', async () => {
    const user = userEvent.setup()
    clienteService.listarSedes.mockResolvedValue([
      { id_sede: 11, nombre: 'Torre A', ciudad: 'Bogotá', direccion: 'Calle 45 # 13-20' },
      { id_sede: 12, nombre: 'Torre B', ciudad: 'Bogotá', direccion: 'Calle 45 # 13-40' },
    ])
    renderWithProviders(<Elevators />)
    const dialogo = await abrirRegistrar(user)

    await elegir(user, dialogo, /Cliente/, /Lucía Fernández \(2 sedes\)/)
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }))
    expect(await within(dialogo).findByText(/selecciona en qué sede está el ascensor/)).toBeInTheDocument()
    expect(ascensorService.crear).not.toHaveBeenCalled()

    await elegir(user, dialogo, /Sede/, 'Torre B · Bogotá')
    expect(within(dialogo).getByLabelText('Dirección completa', { exact: false })).toHaveValue('Calle 45 # 13-40')
    expect(within(dialogo).getByLabelText('Ciudad', { exact: false })).toHaveValue('Bogotá')
  })

  it('should create the elevator with numeric fields and reload the list', async () => {
    const user = userEvent.setup()
    ascensorService.crear.mockResolvedValue({ id_ascensor: 9 })
    renderWithProviders(<Elevators />)
    const dialogo = await abrirRegistrar(user)

    await elegir(user, dialogo, /Cliente/, 'Hernán Castaño')
    escribir(dialogo, 'Código interno', 'ASC-009')
    escribir(dialogo, 'Número de serie', 'SN-9')
    escribir(dialogo, 'Marca', 'Schindler')
    escribir(dialogo, 'Modelo', '3300')
    escribir(dialogo, 'Capacidad (kg)', '800')
    escribir(dialogo, 'Capacidad (personas)', '10')
    escribir(dialogo, 'Número de pisos', '12')
    escribir(dialogo, 'Velocidad (m/s)', '1.6')
    escribir(dialogo, 'Ubicación exacta', 'Hall principal')
    escribir(dialogo, 'Dirección completa', 'Cra 7 # 72-10')
    escribir(dialogo, 'Ciudad', 'Bogotá')
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(ascensorService.crear).toHaveBeenCalledTimes(1))
    expect(ascensorService.crear.mock.calls[0][0]).toMatchObject({
      id_cliente: 6, codigo_interno: 'ASC-009', capacidad_kg: 800, capacidad_personas: 10,
      numero_pisos: 12, velocidad_ms: 1.6, tipo_ascensor: 'Eléctrico', estado: 'Activo',
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(fetchAscensores).toHaveBeenCalledTimes(2)
  })

  it('should show the API error and keep the form open', async () => {
    const user = userEvent.setup()
    ascensorService.crear.mockRejectedValue(new Error('El código interno ya está registrado'))
    renderWithProviders(<Elevators />)
    const dialogo = await abrirRegistrar(user)

    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }))

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('El código interno ya está registrado')
  })

  it('should close the form with Cancelar', async () => {
    const user = userEvent.setup()
    clienteService.listar.mockRejectedValue(new Error('sin red'))
    renderWithProviders(<Elevators />)
    const dialogo = await abrirRegistrar(user)
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('<Elevators /> editar y eliminar', () => {
  it('should edit the elevator sending only the editable fields', async () => {
    const user = userEvent.setup()
    ascensorService.modificar.mockResolvedValue({})
    renderWithProviders(<Elevators />)
    await screen.findByText('Calle 45 # 13-20')

    await user.click(within(fila('Calle 45 # 13-20')).getByTitle('Editar ascensor'))
    const dialogo = screen.getByRole('dialog', { name: 'Editar ascensor' })
    expect(within(dialogo).queryByLabelText('Código interno', { exact: false })).not.toBeInTheDocument()
    escribir(dialogo, 'Marca', 'Orona S.A.')
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(ascensorService.modificar).toHaveBeenCalledTimes(1))
    const [id, payload] = ascensorService.modificar.mock.calls[0]
    expect(id).toBe(1)
    expect(payload).toMatchObject({ marca: 'Orona S.A.', capacidad_kg: 630, numero_pisos: 9, velocidad_ms: 1 })
    expect(payload).not.toHaveProperty('codigo_interno')
  })

  it('should edit an elevator with empty optional fields', async () => {
    const user = userEvent.setup()
    ascensorService.modificar.mockResolvedValue({})
    renderWithProviders(<Elevators />)
    await screen.findByText('Av. 68 # 22-10')

    await user.click(within(fila('Av. 68 # 22-10')).getByTitle('Editar ascensor'))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(ascensorService.modificar).toHaveBeenCalled())
    expect(ascensorService.modificar.mock.calls[0][1].capacidad_kg).toBeUndefined()
  })

  it('should delete the elevator after confirming', async () => {
    const user = userEvent.setup()
    ascensorService.eliminar.mockResolvedValue({})
    renderWithProviders(<Elevators />)
    await screen.findByText('Calle 45 # 13-20')

    await user.click(within(fila('Calle 45 # 13-20')).getByTitle('Eliminar ascensor'))
    expect(screen.getByText(/¿Eliminar ascensor "Orona 3G"\?/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(ascensorService.eliminar).toHaveBeenCalledWith(1))
    await waitFor(() => expect(fetchAscensores).toHaveBeenCalledTimes(2))
  })

  it('should close the confirmation even if deleting fails', async () => {
    const user = userEvent.setup()
    ascensorService.eliminar.mockRejectedValue(new Error('tiene inspecciones'))
    renderWithProviders(<Elevators />)
    await screen.findByText('Calle 45 # 13-20')

    await user.click(within(fila('Calle 45 # 13-20')).getByTitle('Eliminar ascensor'))
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(console.error).toHaveBeenCalled()
  })

  it('should close the confirmation with Cancelar without deleting', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Elevators />)
    await screen.findByText('Calle 45 # 13-20')
    await user.click(within(fila('Calle 45 # 13-20')).getByTitle('Eliminar ascensor'))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(ascensorService.eliminar).not.toHaveBeenCalled()
  })
})
