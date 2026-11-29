import * as actividadRepository from '../repositories/actividadRepository.js'
import * as evidenciaRepository from '../repositories/evidenciaAvanceRepository.js'
import { alcanceDeUsuario, miAcceso, verificarAccesoProyecto } from './accesoService.js'
import { AppError } from '../utils/AppError.js'

/**
 * HU-22 · las evidencias son de un proyecto: verlas exige acceso a él; subirlas
 * o quitarlas exige además poder registrar avance en la actividad (gestionar el
 * plan, tenerla asignada o ser su responsable). Si la actividad o la evidencia
 * no existen no se decide aquí; el servicio de evidencias responde con su propio
 * error.
 */
const idValido = (valor) => Number.isInteger(Number(valor)) && Number(valor) > 0

export async function exigirAccesoActividad(usuario, actividadId) {
  if (!idValido(actividadId)) return
  const actividad = await actividadRepository.findById(Number(actividadId))
  if (actividad) await verificarAccesoProyecto(usuario, actividad.proyecto_id)
}

export async function exigirAccesoEvidencia(usuario, evidenciaId) {
  if (!idValido(evidenciaId)) return
  const evidencia = await evidenciaRepository.obtener(Number(evidenciaId))
  if (evidencia) await verificarAccesoProyecto(usuario, evidencia.proyecto_id)
}

async function exigirOperar(usuario, proyectoId, actividadId) {
  const acceso = await miAcceso(usuario, proyectoId)
  if (!acceso.gestiona_plan && !acceso.actividades_ids.includes(Number(actividadId))) {
    throw new AppError('Solo puede adjuntar o quitar evidencias de las actividades que le corresponden', 403)
  }
}

export async function exigirOperarActividad(usuario, actividadId) {
  if (!idValido(actividadId)) return
  const actividad = await actividadRepository.findById(Number(actividadId))
  if (actividad) await exigirOperar(usuario, actividad.proyecto_id, actividadId)
}

export async function exigirOperarEvidencia(usuario, evidenciaId) {
  if (!idValido(evidenciaId)) return
  const evidencia = await evidenciaRepository.obtener(Number(evidenciaId))
  if (evidencia) await exigirOperar(usuario, evidencia.proyecto_id, evidencia.actividad_id)
}

/** Las recientes son del panel: allí el gerente ve solo sus proyectos (HU-16). */
export const alcanceDeRecientes = (usuario) =>
  alcanceDeUsuario(usuario, { soloPropios: usuario?.rol === 'GERENTE' })
