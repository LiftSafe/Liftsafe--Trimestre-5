// Semana 7 · Pruebas de la pantalla Edificios (tarjetas, detalle y accesos
// rápidos a sus ascensores e inspecciones). Servicios simulados.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import Buildings from './Buildings'
import { fetchEdificios } from '../services/dashboardService'

const auth = { hasAction: vi.fn(() => true), logout: vi.fn() }
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../services/dashboardService', () => ({ fetchEdificios: vi.fn() }))

const edificios = [
  { id: 5, name: 'Conjunto Los Cerezos', address: 'Calle 123 #45-67', city: 'Bogotá', phone: '3105550101',
    email: 'cerezos@example.com', status: 'activo', elevators: 3, tipoDocumento: 'NIT', documento: '900123456',
    razonSocial: 'Cerezos S.A.S.', nit: '900123456', fechaRegistro: '2026-03-10T10:00:00' },
  { id: 6, name: '', address: '', city: '', elevators: 0 },
]

function Destino() {
  const { pathname, search } = useLocation()
  return <p>destino {pathname}{search}</p>
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/dashboard/edificios']}>
      <Routes>
        <Route path="/dashboard/edificios" element={<Buildings />} />
        <Route path="*" element={<Destino />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.hasAction.mockReturnValue(true)
  fetchEdificios.mockResolvedValue(edificios)
})

describe('<Buildings />', () => {
  it('should show one card per building with its data and fallbacks', async () => {
    montar()

    expect(await screen.findByText('Conjunto Los Cerezos')).toBeInTheDocument()
    expect(screen.getByText('3 ascensores · Bogotá')).toBeInTheDocument()
    expect(screen.getByText('Sin nombre')).toBeInTheDocument()
    expect(screen.getByText('Sin dirección')).toBeInTheDocument()
    expect(screen.getByText('Sin contacto')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar edificio' })).toBeInTheDocument()
    // Imagen por dirección conocida y por defecto para la desconocida
    expect(screen.getByAltText('Edificio Conjunto Los Cerezos')).toHaveAttribute('src', '/comprobantes/edificio1.jpg')
  })

  it('should fall back to the default image when one fails to load', async () => {
    montar()
    const img = await screen.findByAltText('Edificio Conjunto Los Cerezos')
    fireEvent.error(img)
    expect(img.getAttribute('src')).toBe('/comprobantes/default.jpg')
  })

  it('should hide "Agregar edificio" without permission', async () => {
    auth.hasAction.mockReturnValue(false)
    montar()
    await screen.findByText('Conjunto Los Cerezos')
    expect(screen.queryByRole('button', { name: 'Agregar edificio' })).not.toBeInTheDocument()
  })

  it('should show the empty message and the API error', async () => {
    fetchEdificios.mockRejectedValue(new Error('Error al cargar edificios'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    montar()
    expect(await screen.findByText('Error al cargar edificios')).toBeInTheDocument()
    expect(screen.getByText('No hay edificios registrados')).toBeInTheDocument()
  })

  it('should open the detail with all the building data and close it', async () => {
    const user = userEvent.setup()
    montar()
    await screen.findByText('Conjunto Los Cerezos')

    await user.click(screen.getAllByRole('button', { name: 'Ver detalle' })[0])
    const detalle = screen.getByRole('dialog')
    expect(within(detalle).getByText('NIT 900123456')).toBeInTheDocument()
    expect(within(detalle).getByText('Cerezos S.A.S. (NIT 900123456)')).toBeInTheDocument()
    expect(within(detalle).getByText('3 ascensores registrados')).toBeInTheDocument()
    expect(within(detalle).getByText('#5')).toBeInTheDocument()

    await user.click(within(detalle).getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('should show dashes in the detail of a building without data', async () => {
    const user = userEvent.setup()
    montar()
    await screen.findByText('Sin nombre')
    await user.click(screen.getAllByRole('button', { name: 'Ver detalle' })[1])
    expect(within(screen.getByRole('dialog')).getAllByText('—').length).toBeGreaterThan(5)
  })

  it('should go to the elevators of the building', async () => {
    const user = userEvent.setup()
    montar()
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(screen.getAllByRole('button', { name: 'Ver detalle' })[0])
    await user.click(screen.getByRole('button', { name: 'Ver ascensores' }))
    expect(await screen.findByText('destino /dashboard/ascensores?cliente=5&nombre=Conjunto+Los+Cerezos')).toBeInTheDocument()
  })

  it('should go to the inspections of the building', async () => {
    const user = userEvent.setup()
    montar()
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(screen.getAllByRole('button', { name: 'Ver detalle' })[0])
    await user.click(screen.getByRole('button', { name: 'Ver inspecciones' }))
    expect(await screen.findByText('destino /dashboard/inspecciones?cliente=Conjunto+Los+Cerezos')).toBeInTheDocument()
  })
})
