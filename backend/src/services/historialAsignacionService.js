import * as asignacionRepository from '../repositories/asignacionRepository.js'
import * as trabajadorRepository from '../repositories/trabajadorRepository.js'
import { AppError } from '../utils/AppError.js'

/**
 * HU-06 · historial de asignaciones de un trabajador.
 *
 * Es una consulta de solo lectura: no cambia estados ni escribe bitácora.
 * Ordena de la asignación más antigua a la más reciente y, por omisión, oculta
 * las asignaciones a proyectos dados de baja lógica; el filtro
 * `incluir_inactivos` las trae de vuelta (criterio 4).
 *
 * El PDF descargable se genera en historialAsignacionPdf.js a partir de este
 * mismo resultado, de modo que refleja exactamente los filtros consultados.
 */

/** Valida el identificador y devuelve el trabajador; lanza 400/404 si no sirve. */
async function trabajadorDeId(trabajadorId) {
  const id = Number(trabajadorId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('El trabajador indicado no es válido', 400, 'trabajador_id')
  }
  const trabajador = await trabajadorRepository.findById(id)
  if (!trabajador) throw new AppError('El trabajador no existe', 404, 'trabajador_id')
  return trabajador
}

/**
 * Historial completo de un trabajador.
 * Devuelve el trabajador, sus asignaciones ordenadas y los filtros aplicados,
 * para que la pantalla pueda rotular lo que está mostrando.
 */
export async function historialDeTrabajador(trabajadorId, { incluirInactivos = false } = {}) {
  const trabajador = await trabajadorDeId(trabajadorId)
  const asignaciones = await asignacionRepository.historialTrabajador(Number(trabajadorId), {
    incluirInactivos,
  })
  return {
    trabajador: {
      id: Number(trabajador.id),
      nombres: trabajador.nombres,
      apellidos: trabajador.apellidos,
      tipo_documento: trabajador.tipo_documento,
      numero_documento: trabajador.numero_documento,
      cargo: trabajador.cargo ?? null,
    },
    asignaciones,
    filtros: { incluir_inactivos: Boolean(incluirInactivos) },
    total: asignaciones.length,
  }
}
