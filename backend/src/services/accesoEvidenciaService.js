import * as actividadRepository from '../repositories/actividadRepository.js'
import * as evidenciaRepository from '../repositories/evidenciaAvanceRepository.js'
import { alcanceDeUsuario, verificarAccesoProyecto } from './accesoService.js'

/**
 * HU-22 · las evidencias son de un proyecto: verlas, subirlas o quitarlas exige
 * acceso a él. Si la actividad o la evidencia no existen no se decide aquí; el
 * servicio de evidencias responde con su propio error.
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

/** Las recientes son del panel: allí el gerente ve solo sus proyectos (HU-16). */
export const alcanceDeRecientes = (usuario) =>
  alcanceDeUsuario(usuario, { soloPropios: usuario?.rol === 'GERENTE' })
