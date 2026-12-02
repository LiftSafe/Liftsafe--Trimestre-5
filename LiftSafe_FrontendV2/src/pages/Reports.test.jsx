// Semana 7 · Pruebas de la pantalla Reportes y Certificados: filtros por
// tarjeta, ver el PDF, enviar, aprobar y rechazar informes. Servicios simulados.
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Reports from './Reports'
import { renderWithProviders } from '../test/renderWithProviders'
import { fetchInformes, fetchInspecciones } from '../services/dashboardService'
import { informeService } from '../services/informeService'

const auth = { user: { role: 'Coordinador' }, logout: vi.fn() }
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../services/dashboardService', () => ({ fetchInformes: vi.fn(), fetchInspecciones: vi.fn() }))
vi.mock('../services/informeService', () => ({
  informeService: {
    obtenerPorInspeccion: vi.fn(), generar: vi.fn(), enviar: vi.fn(),
    aprobar: vi.fn(), rechazar: vi.fn(), eliminar: vi.fn(),
  },
}))

const enDias = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString()

const informes = [
  { id: 1, building: 'Conjunto Los Cerezos', elevator: 'ASC-001', date: '2026-11-03', status: 'Aprobada' },
  { id: 2, building: 'Edificio Atalaya', elevator: 'ASC-002', date: null, status: 'Pendiente revisión' },
]
const inspecciones = [
  { id: 7, building: 'Torre Calleja', elevator: 'ASC-007', status: 'Programada', nextDate: enDias(10) },
  { id: 8, building: 'Centro Andino', elevator: 'ASC-008', status: 'Aprobada', nextDate: enDias(90) },
]

beforeEach(() => {
  // resetAllMocks (no clearAllMocks): borra también los mockResolvedValueOnce que
  // un test fallido pudo dejar sin consumir y que contaminarían al siguiente
  vi.resetAllMocks()
  auth.user = { role: 'Coordinador' }
  fetchInformes.mockResolvedValue(informes)
  fetchInspecciones.mockResolvedValue(inspecciones)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(window, 'open').mockImplementation(() => null)
})

const filaDe = (texto) => screen.getByText(texto).closest('tr')

async function aceptarMensaje(user, texto) {
  expect(await screen.findByText(texto)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Aceptar' }))
  // Espera a que el diálogo termine de cerrarse (mientras cierra, la tabla queda aria-hidden)
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

describe('<Reports /> listado y filtros', () => {
  it('should list the recent documents and the summary cards', async () => {
    renderWithProviders(<Reports />)

    expect(await screen.findByText('Conjunto Los Cerezos')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Documentos recientes' })).toBeInTheDocument()
    expect(within(filaDe('Edificio Atalaya')).getByText('—')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Certificados emitidos\s*1/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Reportes pendientes\s*1/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Por vencer \(30 días\)\s*1/ })).toBeInTheDocument()
  })

  it('should filter by each card and remove the filter clicking it again', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')

    await user.click(screen.getByRole('button', { name: /Reportes pendientes/ }))
    expect(screen.getByText('Torre Calleja')).toBeInTheDocument()
    expect(screen.getByText('ASC-007')).toBeInTheDocument()
    expect(screen.queryByText('Conjunto Los Cerezos')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Por vencer/ }))
    expect(screen.getByRole('heading', { name: 'Inspecciones por vencer (próximos 30 días)' })).toBeInTheDocument()
    expect(screen.queryByText('Centro Andino')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Certificados emitidos/ }))
    expect(screen.getByText('Conjunto Los Cerezos')).toBeInTheDocument()
    expect(screen.queryByText('Edificio Atalaya')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Certificados emitidos/ }))
    expect(screen.getByText('Edificio Atalaya')).toBeInTheDocument()
  })

  it('should open a list directly from the URL filter and show the empty message', async () => {
    fetchInspecciones.mockResolvedValue([])
    renderWithProviders(<Reports />, { route: '/dashboard/reportes?filtro=pendientes' })
    expect(await screen.findByText('No hay elementos en esta lista')).toBeInTheDocument()
  })

  it('should show the client view without cards nor review actions', async () => {
    auth.user = { role: 'Cliente' }
    fetchInformes.mockResolvedValue([])
    renderWithProviders(<Reports />)
    expect(await screen.findByText('No hay certificados disponibles')).toBeInTheDocument()
    expect(screen.getAllByText('Mis certificados').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Reportes pendientes/ })).not.toBeInTheDocument()
  })

  it('should show the loading error', async () => {
    fetchInformes.mockRejectedValue(new Error('No se pudieron cargar los informes'))
    renderWithProviders(<Reports />)
    expect(await screen.findByText('No se pudieron cargar los informes')).toBeInTheDocument()
  })
})

describe('<Reports /> ver el PDF', () => {
  it('should open the approved PDF in a new tab', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ ruta_pdf: 'informes\\INF-001.pdf' })
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')

    await user.click(within(filaDe('Conjunto Los Cerezos')).getByRole('button', { name: 'Ver' }))

    await waitFor(() => expect(window.open).toHaveBeenCalledWith(
      expect.stringMatching(/\/informes\/INF-001\.pdf$/), '_blank', 'noopener,noreferrer'))
  })

  it('should warn when the report is waiting for approval', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ pendiente_aprobacion: true })
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(within(filaDe('Conjunto Los Cerezos')).getByRole('button', { name: 'PDF' }))
    await aceptarMensaje(user, /podrá descargarse cuando el coordinador/)
  })

  it('should warn when there is no PDF yet and when the API fails', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValueOnce({})
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(within(filaDe('Conjunto Los Cerezos')).getByRole('button', { name: 'Ver' }))
    await aceptarMensaje(user, /todavía no tiene un PDF generado/)

    informeService.obtenerPorInspeccion.mockRejectedValueOnce(new Error('Informe no encontrado'))
    await user.click(within(filaDe('Conjunto Los Cerezos')).getByRole('button', { name: 'Ver' }))
    await aceptarMensaje(user, 'Informe no encontrado')
  })
})

describe('<Reports /> enviar informe', () => {
  it('should send an approved report and reload', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Aprobado' })
    informeService.enviar.mockResolvedValue({ message: 'Informe enviado a cliente@example.com' })
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')

    await user.click(within(filaDe('Conjunto Los Cerezos')).getByTitle('Enviar informe'))

    await aceptarMensaje(user, 'Informe enviado a cliente@example.com')
    expect(informeService.enviar).toHaveBeenCalledWith(30)
    expect(fetchInformes).toHaveBeenCalledTimes(2)
  })

  it('should not send a report that is not approved', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Generado' })
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(within(filaDe('Conjunto Los Cerezos')).getByTitle('Enviar informe'))
    await aceptarMensaje(user, /debe estar "Aprobado" para enviarlo/)
    expect(informeService.enviar).not.toHaveBeenCalled()
  })

  it('should generate the report when it does not exist (404) before sending', async () => {
    const user = userEvent.setup()
    const noExiste = Object.assign(new Error('no existe'), { status: 404 })
    informeService.obtenerPorInspeccion.mockRejectedValueOnce(noExiste).mockResolvedValueOnce(null)
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(within(filaDe('Conjunto Los Cerezos')).getByTitle('Enviar informe'))
    await aceptarMensaje(user, 'No se pudo generar el informe de esta inspección.')
    expect(informeService.generar).toHaveBeenCalledWith(1)
  })

  it('should show the error when sending fails', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockRejectedValue(Object.assign(new Error('Sin permiso'), { status: 403 }))
    renderWithProviders(<Reports />)
    await screen.findByText('Conjunto Los Cerezos')
    await user.click(within(filaDe('Conjunto Los Cerezos')).getByTitle('Enviar informe'))
    await aceptarMensaje(user, 'Sin permiso')
  })
})

describe('<Reports /> aprobar y rechazar', () => {
  it('should approve a generated report with the technical concept', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Generado' })
    informeService.aprobar.mockResolvedValue({})
    renderWithProviders(<Reports />)
    await screen.findByText('Edificio Atalaya')

    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Aprobar informe'))
    const prompt = await screen.findByRole('dialog', { name: 'Aprobar informe' })
    await user.type(within(prompt).getByLabelText('Concepto técnico (opcional)'), 'Cumple la norma')
    await user.click(within(prompt).getByRole('button', { name: 'Aprobar' }))

    await aceptarMensaje(user, 'Informe aprobado correctamente')
    expect(informeService.aprobar).toHaveBeenCalledWith(30, { concepto_tecnico: 'Cumple la norma' })
  })

  it('should show the error when approving fails', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Generado' })
    informeService.aprobar.mockRejectedValue(new Error('El informe ya fue revisado'))
    renderWithProviders(<Reports />)
    await screen.findByText('Edificio Atalaya')
    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Aprobar informe'))
    await user.click(within(await screen.findByRole('dialog', { name: 'Aprobar informe' })).getByRole('button', { name: 'Aprobar' }))
    await aceptarMensaje(user, 'El informe ya fue revisado')
  })

  it('should only review reports in state Generado', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Aprobado' })
    renderWithProviders(<Reports />)
    await screen.findByText('Edificio Atalaya')
    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Aprobar informe'))
    await aceptarMensaje(user, /Solo se pueden revisar informes en estado "Generado"/)
    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Rechazar informe'))
    await aceptarMensaje(user, /Solo se pueden revisar informes en estado "Generado"/)
  })

  it('should reject a report only with a reason', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Generado' })
    informeService.rechazar.mockResolvedValue({})
    renderWithProviders(<Reports />)
    await screen.findByText('Edificio Atalaya')

    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Rechazar informe'))
    const prompt = await screen.findByRole('dialog', { name: 'Rechazar informe' })
    expect(within(prompt).getByRole('button', { name: 'Rechazar' })).toBeDisabled()
    await user.type(within(prompt).getByLabelText(/Motivo del rechazo/), 'Faltan fotos del foso')
    await user.click(within(prompt).getByRole('button', { name: 'Rechazar' }))

    await aceptarMensaje(user, 'Informe rechazado')
    expect(informeService.rechazar).toHaveBeenCalledWith(30, { observaciones_revision: 'Faltan fotos del foso' })
  })

  it('should show the error when rejecting fails or there is no report', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Generado' })
    informeService.rechazar.mockRejectedValue(new Error('No se pudo rechazar'))
    renderWithProviders(<Reports />)
    await screen.findByText('Edificio Atalaya')
    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Rechazar informe'))
    const prompt = await screen.findByRole('dialog', { name: 'Rechazar informe' })
    await user.type(within(prompt).getByLabelText(/Motivo del rechazo/), 'x')
    await user.click(within(prompt).getByRole('button', { name: 'Rechazar' }))
    await aceptarMensaje(user, 'No se pudo rechazar')

    informeService.obtenerPorInspeccion.mockReset()
    informeService.obtenerPorInspeccion.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 404 })).mockResolvedValueOnce({})
    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Rechazar informe'))
    await aceptarMensaje(user, 'Esta inspección todavía no tiene un informe generado.')
  })

  it('should cancel the approval prompt', async () => {
    const user = userEvent.setup()
    informeService.obtenerPorInspeccion.mockResolvedValue({ id_informe: 30, estado: 'Generado' })
    renderWithProviders(<Reports />)
    await screen.findByText('Edificio Atalaya')
    await user.click(within(filaDe('Edificio Atalaya')).getByTitle('Aprobar informe'))
    await user.click(within(await screen.findByRole('dialog', { name: 'Aprobar informe' })).getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(informeService.aprobar).not.toHaveBeenCalled()
  })
})
