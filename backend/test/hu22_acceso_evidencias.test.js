/**
 * HU-22: quién puede adjuntar o quitar evidencias (pruebas unitarias).
 *
 * Sin MySQL: los repositorios y el servicio de acceso se reemplazan por dobles.
 */
import { test, describe, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'

const estado = { acceso: { gestiona_plan: false, actividades_ids: [] } }

mock.module('../src/repositories/actividadRepository.js', {
  namedExports: { findById: async (id) => ({ id, proyecto_id: 3 }) },
})
mock.module('../src/repositories/evidenciaAvanceRepository.js', {
  namedExports: { obtener: async (id) => ({ id, actividad_id: 5, proyecto_id: 3 }) },
})
mock.module('../src/services/accesoService.js', {
  namedExports: {
    miAcceso: async () => estado.acceso,
    alcanceDeUsuario: async () => ({ total: false, trabajadorId: 1 }),
    verificarAccesoProyecto: async () => {},
  },
})

const { exigirAccesoActividad, exigirOperarActividad, exigirOperarEvidencia } = await import(
  '../src/services/accesoEvidenciaService.js'
)

const usuario = { id: 2, rol: 'MAESTRO_OBRA' }
const prohibido = (e) => e.statusCode === 403

beforeEach(() => {
  estado.acceso = { gestiona_plan: false, actividades_ids: [] }
})

describe('evidencias · acceso para modificar', () => {
  test('quien solo tiene acceso al proyecto consulta pero no adjunta ni elimina', async () => {
    await exigirAccesoActividad(usuario, 5)
    await assert.rejects(() => exigirOperarActividad(usuario, 5), prohibido)
    await assert.rejects(() => exigirOperarEvidencia(usuario, 9), prohibido)
  })

  test('quien tiene la actividad asignada adjunta y elimina', async () => {
    estado.acceso = { gestiona_plan: false, actividades_ids: [5] }
    await exigirOperarActividad(usuario, '5')
    await exigirOperarEvidencia(usuario, 9)
  })

  test('quien gestiona el plan adjunta en cualquier actividad', async () => {
    estado.acceso = { gestiona_plan: true, actividades_ids: [] }
    await exigirOperarActividad(usuario, 5)
    await exigirOperarEvidencia(usuario, 9)
  })
})
