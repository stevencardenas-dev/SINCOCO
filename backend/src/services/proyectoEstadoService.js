import * as repo from '../repositories/proyectoEstadoRepository.js'
import { guardarCorte, registrarCorteEnBitacora } from './consolidacionCostoService.js'
import { registrar as bitacora } from '../db/bitacora.js'
import { AppError } from '../utils/AppError.js'
import { hoyEnColombia } from '../utils/fechas.js'
import { verificarAccesoProyecto } from './accesoService.js'

/**
 * HU-38 · congelar y finalizar proyectos.
 *
 * Estados del proyecto (el esquema los llama así):
 *   PLANIFICACION → EN_EJECUCION → PAUSADO (congelado) → FINALIZADO
 *
 * Reglas:
 *  - Todo cambio de estado exige motivo y queda en la bitácora con usuario y fecha.
 *  - Congelar solo desde EN_EJECUCION; reanudar solo desde PAUSADO.
 *  - Finalizar desde EN_EJECUCION o PAUSADO, es irreversible y exige que no haya
 *    préstamos vigentes ni solicitudes pendientes.
 *  - Si el avance es menor a 100% se exige confirmación explícita.
 *  - Al finalizar se cierran las asignaciones vigentes (las que no han empezado
 *    se cancelan) y se hace el corte final de costos (HU-15).
 *  - Cada transición se decide y se guarda en una transacción con el proyecto
 *    bloqueado.
 *  - Un proyecto congelado o finalizado no admite operaciones nuevas: eso lo
 *    corta `verificarProyectoOperable`, que usan las rutas que crean operaciones.
 */

export const ESTADOS_OPERABLES = ['PLANIFICACION', 'EN_EJECUCION']

/** Nombre que ve el usuario para cada estado del esquema. */
export const TITULO_ESTADO = {
  PLANIFICACION: 'Planificación',
  EN_EJECUCION: 'En ejecución',
  PAUSADO: 'Congelado',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
}

const TRANSICIONES = {
  iniciar: { desde: ['PLANIFICACION'], hacia: 'EN_EJECUCION' },
  congelar: { desde: ['EN_EJECUCION'], hacia: 'PAUSADO' },
  reanudar: { desde: ['PAUSADO'], hacia: 'EN_EJECUCION' },
  finalizar: { desde: ['EN_EJECUCION', 'PAUSADO'], hacia: 'FINALIZADO' },
}

const ACCIONES = { iniciar: 'INICIAR', congelar: 'CONGELAR', reanudar: 'REANUDAR', finalizar: 'FINALIZAR' }

/** true si el proyecto admite operaciones nuevas. */
export function esOperable(estado) {
  return ESTADOS_OPERABLES.includes(String(estado ?? '').toUpperCase())
}

/**
 * Guarda de operaciones: corta cualquier alta sobre un proyecto congelado,
 * finalizado, cancelado o dado de baja. Sin proyecto no hace nada (la ruta que
 * llama se encarga de validarlo).
 */
export async function verificarProyectoOperable(proyectoId) {
  const id = Number(proyectoId)
  // Un id ausente o mal formado lo rechaza con 400 la validación de cada ruta.
  if (!Number.isInteger(id) || id <= 0) return
  const proyecto = await repo.estadoDeProyecto(id)
  if (!proyecto) throw new AppError('El proyecto indicado no existe', 404, 'proyecto_id')
  if (!proyecto.activo) throw new AppError('El proyecto está dado de baja', 409, 'proyecto_id')
  if (!esOperable(proyecto.estado)) {
    throw new AppError(
      `El proyecto ${proyecto.codigo} está ${TITULO_ESTADO[proyecto.estado]?.toLowerCase() ?? proyecto.estado} y no admite operaciones nuevas`,
      409,
      'proyecto_id',
    )
  }
}

const motivoObligatorio = (motivo, campo = 'motivo') => {
  const texto = String(motivo ?? '').trim()
  if (texto.length < 5) {
    throw new AppError('Indique el motivo del cambio de estado (mínimo 5 caracteres)', 400, campo)
  }
  return texto
}

const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

/** Finalizar exige que no queden préstamos, solicitudes ni servicios externos sin cerrar. */
async function exigirSinPendientes(proyectoId, db) {
  const prestamos = await repo.prestamosVigentes(proyectoId, db)
  const { materiales, herramientas, servicios } = await repo.solicitudesPendientes(proyectoId, db)
  const partes = []
  if (prestamos > 0) partes.push(contar(prestamos, 'préstamo vigente', 'préstamos vigentes'))
  if (materiales > 0) partes.push(contar(materiales, 'solicitud de materiales', 'solicitudes de materiales'))
  if (herramientas > 0) partes.push(contar(herramientas, 'solicitud de herramientas', 'solicitudes de herramientas'))
  if (servicios > 0) partes.push(contar(servicios, 'servicio externo', 'servicios externos'))
  if (partes.length === 0) return
  throw new AppError(
    `No se puede finalizar: hay ${new Intl.ListFormat('es').format(partes)} sin cerrar`,
    409,
    'estado',
    { codigo: 'PENDIENTES_POR_RESOLVER', pendientes: await repo.detallePendientes(proyectoId, db) },
  )
}

function exigirProyectoActivo(proyecto) {
  if (!proyecto) throw new AppError('El proyecto indicado no existe', 404, 'proyecto_id')
  if (!proyecto.activo) throw new AppError('El proyecto está dado de baja', 409, 'proyecto_id')
}

/**
 * Aplica una transición de estado. Es el único punto que escribe `proyectos.estado`
 * desde la interfaz, así el motivo y la bitácora no se pueden saltar.
 */
export async function cambiarEstadoProyecto(proyectoId, accion, { motivo, confirmar = false } = {}, ctx = {}) {
  const regla = TRANSICIONES[accion]
  if (!regla) throw new AppError('Acción de estado no válida', 400, 'accion')

  const id = Number(proyectoId)
  if (!Number.isInteger(id) || id <= 0) throw new AppError('El proyecto indicado no existe', 404, 'proyecto_id')

  const previo = await repo.estadoDeProyecto(id)
  exigirProyectoActivo(previo)
  // RBAC: sin alcance total solo se cambia el estado de los proyectos propios.
  await verificarAccesoProyecto(ctx.usuario, previo.id)

  const motivoLimpio = motivoObligatorio(motivo)

  // Se decide con la fila bloqueada: el estado pudo cambiar desde la lectura anterior.
  const { proyecto, cierre } = await repo.enTransaccion(async (db) => {
    const proyecto = await repo.estadoDeProyecto(id, db, { bloquear: true })
    exigirProyectoActivo(proyecto)

    if (!regla.desde.includes(proyecto.estado)) {
      throw new AppError(
        `El proyecto está ${TITULO_ESTADO[proyecto.estado]?.toLowerCase() ?? proyecto.estado} y no se puede ${accion}`,
        409,
        'estado',
      )
    }

    if (accion !== 'finalizar') {
      await repo.cambiarEstado(id, regla.hacia, db)
      return { proyecto, cierre: null }
    }

    await exigirSinPendientes(id, db)

    const avance = Number(proyecto.porcentaje_avance_total ?? 0)
    if (avance < 100 && !confirmar) {
      throw new AppError(
        `El avance es ${avance}%: confirme que desea finalizar el proyecto antes de completarlo`,
        409,
        'confirmar',
        { codigo: 'CONFIRMACION_REQUERIDA', avance },
      )
    }

    // Corte final de costos (HU-15): si falla, el proyecto sigue como estaba.
    const consolidacion = await guardarCorte(proyecto, ctx, db)
    await repo.cambiarEstado(id, regla.hacia, db)
    const asignaciones = await repo.cerrarAsignaciones(id, hoyEnColombia(), db)
    return {
      proyecto,
      cierre: {
        asignaciones_cerradas: asignaciones.cerradas,
        asignaciones_canceladas: asignaciones.canceladas,
        consolidacion,
      },
    }
  })

  // La bitácora va después de confirmar: no registra cambios que se revirtieron.
  if (cierre) await registrarCorteEnBitacora(cierre.consolidacion, ctx)

  await bitacora({
    usuarioId: ctx.usuarioId,
    accion: ACCIONES[accion],
    tabla: 'proyectos',
    registroId: Number(proyecto.id),
    detalles: {
      estado_anterior: proyecto.estado,
      estado_nuevo: regla.hacia,
      motivo: motivoLimpio,
      ...(cierre ? { cierre } : {}),
    },
    ip: ctx.ip,
  })

  const actualizado = await repo.estadoDeProyecto(proyecto.id)
  return { proyecto: actualizado, motivo: motivoLimpio, cierre }
}

export const iniciarProyecto = (id, datos, ctx) => cambiarEstadoProyecto(id, 'iniciar', datos, ctx)
export const congelarProyecto = (id, datos, ctx) => cambiarEstadoProyecto(id, 'congelar', datos, ctx)
export const reanudarProyecto = (id, datos, ctx) => cambiarEstadoProyecto(id, 'reanudar', datos, ctx)
export const finalizarProyecto = (id, datos, ctx) => cambiarEstadoProyecto(id, 'finalizar', datos, ctx)
