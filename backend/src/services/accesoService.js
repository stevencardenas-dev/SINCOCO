import * as asignacionRepository from '../repositories/asignacionRepository.js'
import * as proyectoRepository from '../repositories/proyectoRepository.js'
import * as actividadRepository from '../repositories/actividadRepository.js'
import * as trabajadorRepository from '../repositories/trabajadorRepository.js'
import * as usuarioRepository from '../repositories/usuarioRepository.js'
import { rolTienePermiso } from '../middleware/permisos.js'
import { registrar as bitacora } from '../db/bitacora.js'
import { aFechaDia } from '../utils/fechas.js'
import { AppError } from '../utils/AppError.js'
import { verificarProyectoOperable } from './proyectoEstadoService.js'

/**
 * Gestión de acceso a proyectos y actividades (RBAC).
 *
 * El permiso `proyectos.listar` dice quién puede entrar al módulo; el alcance
 * dice qué ve cada quien dentro de él:
 *
 *   - `proyectos.acceso_total` (administrador y gerente): todos los proyectos.
 *   - el resto de los roles: solo los proyectos donde la persona está asignada
 *     (`asignaciones_personal` en estado ACTIVO) o de los que es responsable.
 *
 * Las asignaciones las administra quien tenga `proyectos.gestionar_acceso`
 * (el administrador). Igual que el resto de la matriz, los permisos se leen de
 * `roles_permisos`: cambiar la matriz cambia el alcance sin tocar el código.
 */

export const PERMISO_ACCESO_TOTAL = 'proyectos.acceso_total'

export const ESTADOS_ASIGNACION = ['ACTIVO', 'FINALIZADO', 'REASIGNADO', 'CANCELADO']

/** Estados a los que puede pasar una asignación vigente; los demás son definitivos. */
const ESTADOS_DE_CIERRE = ['FINALIZADO', 'REASIGNADO', 'CANCELADO']

/**
 * Alcance del usuario autenticado: `total` si su rol ve todos los proyectos y,
 * si no, el trabajador con el que se limita la consulta (puede no tener ficha:
 * en ese caso no accede a ningún proyecto sin asignación explícita).
 * `soloPropios` ignora el alcance total y limita a los proyectos del usuario.
 */
export async function alcanceDeUsuario(usuario, { soloPropios = false } = {}) {
  if (!usuario) return { total: false, trabajadorId: null }
  if (!soloPropios && await rolTienePermiso(usuario.rol, PERMISO_ACCESO_TOTAL)) {
    return { total: true, trabajadorId: null }
  }
  const cuenta = await usuarioRepository.findParaAcceso(usuario.id)
  return { total: false, trabajadorId: cuenta?.trabajador_id ? Number(cuenta.trabajador_id) : null }
}

/** Verifica el acceso a un proyecto concreto; lanza 403 si no lo tiene. */
export async function verificarAccesoProyecto(usuario, proyectoId) {
  const alcance = await alcanceDeUsuario(usuario)
  if (alcance.total) return alcance
  const permitido = await asignacionRepository.tieneAcceso(proyectoId, alcance.trabajadorId)
  if (!permitido) {
    throw new AppError('No tiene acceso a este proyecto: pida que lo asignen a él', 403)
  }
  return alcance
}

/**
 * Quién puede modificar el plan de trabajo de un proyecto: el líder del
 * proyecto (su responsable) y los roles con alcance total (gerente y
 * administrador). Quien solo está asignado al proyecto o a una actividad lo
 * consulta, pero no cambia etapas ni actividades.
 */
async function puedeGestionarPlan(usuario, proyectoId) {
  const alcance = await alcanceDeUsuario(usuario)
  if (alcance.total) return { gestiona: true, alcance }
  const proyecto = await proyectoRepository.findById(proyectoId)
  const esLider = Boolean(alcance.trabajadorId) && Number(proyecto?.responsable_id) === alcance.trabajadorId
  return { gestiona: esLider, alcance, proyecto }
}

/** Verifica que el usuario pueda modificar el plan del proyecto; lanza 403 si no. */
export async function verificarGestionPlan(usuario, proyectoId) {
  await verificarAccesoProyecto(usuario, proyectoId)
  const { gestiona } = await puedeGestionarPlan(usuario, proyectoId)
  if (!gestiona) {
    throw new AppError(
      'Solo el líder del proyecto, el gerente o el administrador pueden modificar etapas y actividades',
      403,
    )
  }
}

/**
 * Verifica que el usuario pueda operar una actividad (empezarla, finalizarla,
 * registrar avance): quien gestiona el plan, o quien tiene esa actividad
 * asignada o es su responsable. Lanza 403 si no.
 */
export async function verificarOperarActividad(usuario, proyectoId, actividadId) {
  const acceso = await miAcceso(usuario, proyectoId)
  if (!acceso.gestiona_plan && !acceso.actividades_ids.includes(Number(actividadId))) {
    throw new AppError('Solo puede cambiar el estado de las actividades que le corresponden', 403)
  }
}

/**
 * Qué puede hacer el usuario autenticado dentro de un proyecto, para que la
 * interfaz muestre solo las acciones que le corresponden:
 *  - `gestiona_plan`: edita etapas y actividades y registra avance en todas.
 *  - `actividades_ids`: actividades en las que interactúa (asignación vigente
 *    a la actividad o ser su responsable); el resto las ve en solo lectura.
 */
export async function miAcceso(usuario, proyectoId) {
  await verificarAccesoProyecto(usuario, proyectoId)
  const { gestiona, alcance } = await puedeGestionarPlan(usuario, proyectoId)
  const actividades = alcance.trabajadorId
    ? await asignacionRepository.actividadesDeTrabajador(proyectoId, alcance.trabajadorId)
    : []
  return { gestiona_plan: gestiona, actividades_ids: actividades }
}

/** Lista las asignaciones de un proyecto (o de un trabajador). */
export async function listarAsignaciones(filtros = {}, usuario = null) {
  // Quien consulta el acceso de un proyecto debe poder verlo.
  if (filtros.proyectoId) await verificarAccesoProyecto(usuario, filtros.proyectoId)
  return asignacionRepository.listar(filtros)
}

/**
 * Asigna un trabajador a un proyecto (o a una de sus actividades).
 *
 * Reglas:
 *  - el proyecto y el trabajador existen y están activos;
 *  - si se indica actividad, pertenece al proyecto y está activa;
 *  - el fin programado no es anterior al inicio (no se limita al rango del proyecto);
 *  - no se duplica una asignación activa al mismo destino;
 *  - las fechas no se solapan con otra asignación activa del trabajador.
 */
export async function registrarAsignacion(dto, ctx = {}) {
  const proyecto = await proyectoRepository.findById(dto.proyecto_id)
  if (!proyecto) throw new AppError('El proyecto indicado no existe', 404, 'proyecto_id')
  if (!proyecto.activo) throw new AppError('El proyecto está dado de baja', 400, 'proyecto_id')

  const trabajador = await trabajadorRepository.findById(dto.trabajador_id)
  if (!trabajador) throw new AppError('El trabajador indicado no existe', 404, 'trabajador_id')
  if (!trabajador.activo) {
    throw new AppError('El trabajador está dado de baja y no se puede asignar', 400, 'trabajador_id')
  }

  if (dto.actividad_id) {
    const actividad = await actividadRepository.findById(dto.actividad_id)
    if (!actividad) throw new AppError('La actividad indicada no existe', 404, 'actividad_id')
    if (!actividad.activo) throw new AppError('La actividad está dada de baja', 400, 'actividad_id')
    if (Number(actividad.proyecto_id) !== Number(dto.proyecto_id)) {
      throw new AppError('La actividad no pertenece al proyecto indicado', 400, 'actividad_id')
    }
  }

  // El acceso no se limita al rango del proyecto: las fechas del formulario son
  // solo sugerencias. Se conserva únicamente que el fin no sea anterior al inicio.
  if (dto.fecha_fin_programada && aFechaDia(dto.fecha_inicio) > aFechaDia(dto.fecha_fin_programada)) {
    throw new AppError(
      'La fecha de fin programada no puede ser anterior a la de inicio',
      400,
      'fecha_fin_programada',
    )
  }

  const duplicada = await asignacionRepository.existeActiva(
    dto.trabajador_id,
    dto.proyecto_id,
    dto.actividad_id,
  )
  if (duplicada) {
    throw new AppError(
      dto.actividad_id
        ? 'Ese trabajador ya está asignado a esa actividad'
        : 'Ese trabajador ya está asignado a ese proyecto',
      409,
      'trabajador_id',
    )
  }

  // Para asignar una actividad el trabajador debe tener antes acceso vigente al proyecto.
  if (dto.actividad_id && !(await asignacionRepository.existeActiva(dto.trabajador_id, dto.proyecto_id, null))) {
    throw new AppError(
      'Primero otorgue al trabajador acceso al proyecto; luego podrá asignarle actividades',
      400,
      'trabajador_id',
    )
  }

  const solapada = await asignacionRepository.existeSolapada(
    dto.trabajador_id,
    dto.fecha_inicio,
    dto.fecha_fin_programada,
    dto.actividad_id ? dto.proyecto_id : null,
  )
  if (solapada) {
    throw new AppError(
      'Las fechas se solapan con otra asignación activa del trabajador',
      409,
      'fecha_inicio',
    )
  }

  // Validación y escritura definitivas en una transacción con bloqueo del trabajador (concurrencia).
  const id = await asignacionRepository.crearConBloqueo({
    trabajador_id: dto.trabajador_id,
    proyecto_id: dto.proyecto_id,
    actividad_id: dto.actividad_id,
    fecha_inicio: dto.fecha_inicio,
    fecha_fin_programada: dto.fecha_fin_programada,
    rol_en_proyecto: dto.rol_en_proyecto,
    estado: 'ACTIVO',
    observaciones: dto.observaciones,
  }, dto.actividad_id ? dto.proyecto_id : null)

  await bitacora({
    usuarioId: ctx.usuarioId,
    accion: 'CREAR',
    tabla: 'asignaciones_personal',
    registroId: id,
    detalles: {
      proyecto_id: dto.proyecto_id,
      trabajador_id: dto.trabajador_id,
      actividad_id: dto.actividad_id,
      rol_en_proyecto: dto.rol_en_proyecto,
    },
    ip: ctx.ip,
  })

  return asignacionRepository.findById(id)
}

/**
 * Actualiza una asignación: rol en el proyecto, fechas, observaciones o estado.
 *
 * HU-05 · criterio 3: una asignación vigente (ACTIVO) puede finalizarse,
 * reasignarse o cancelarse; esos estados son definitivos (para volver a asignar
 * al trabajador se registra una asignación nueva, que pasa la validación de
 * solapamiento).
 * HU-05 · criterio 4: al registrarse la fecha real de fin la asignación queda
 * FINALIZADA y el trabajador vuelve a estar disponible. Finalizar sin fecha
 * real usa la de hoy.
 */
export async function actualizarAsignacion(id, cambios = {}, ctx = {}) {
  const actual = await asignacionRepository.findById(id)
  if (!actual) throw new AppError('La asignación no existe', 404)

  const campos = {}
  for (const campo of ['rol_en_proyecto', 'fecha_fin_programada', 'fecha_fin_real', 'observaciones']) {
    if (cambios[campo] !== undefined) campos[campo] = cambios[campo] === '' ? null : cambios[campo]
  }

  if (campos.fecha_fin_real) {
    const fin = aFechaDia(campos.fecha_fin_real)
    if (!fin || Number.isNaN(Date.parse(fin))) {
      throw new AppError('fecha_fin_real debe ser una fecha válida', 400, 'fecha_fin_real')
    }
    if (fin < aFechaDia(actual.fecha_inicio)) {
      throw new AppError('La fecha fin real no puede ser anterior al inicio de la asignación', 400, 'fecha_fin_real')
    }
    if (fin > new Date().toISOString().slice(0, 10)) {
      throw new AppError('La fecha fin real no puede ser futura', 400, 'fecha_fin_real')
    }
    campos.fecha_fin_real = fin
  }

  let estado = cambios.estado === undefined ? undefined : String(cambios.estado).toUpperCase()
  if (estado !== undefined && !ESTADOS_ASIGNACION.includes(estado)) {
    throw new AppError(`estado debe ser uno de: ${ESTADOS_ASIGNACION.join(', ')}`, 400, 'estado')
  }
  // Registrar la fecha real de fin cierra la asignación.
  if (campos.fecha_fin_real && (estado === undefined || estado === 'ACTIVO')) {
    if (estado === 'ACTIVO') {
      throw new AppError('Una asignación con fecha fin real no puede quedar activa', 400, 'estado')
    }
    estado = 'FINALIZADO'
  }
  if (estado !== undefined && estado !== actual.estado) {
    if (actual.estado !== 'ACTIVO') {
      throw new AppError(
        `La asignación está ${actual.estado.toLowerCase()} y no admite cambiar de estado: registre una asignación nueva`,
        409,
        'estado',
      )
    }
    if (!ESTADOS_DE_CIERRE.includes(estado)) {
      throw new AppError(`Una asignación vigente solo puede pasar a: ${ESTADOS_DE_CIERRE.join(', ')}`, 400, 'estado')
    }
    campos.estado = estado
    if (estado === 'FINALIZADO' && !campos.fecha_fin_real) {
      campos.fecha_fin_real = new Date().toISOString().slice(0, 10)
    }
  }
  if (campos.fecha_fin_real && actual.estado !== 'ACTIVO' && actual.estado !== 'FINALIZADO') {
    throw new AppError('Solo una asignación vigente o finalizada tiene fecha fin real', 409, 'fecha_fin_real')
  }

  if (Object.keys(campos).length === 0) {
    throw new AppError('No hay campos que actualizar', 400)
  }

  // HU-38: alargar la fecha fin equivale a extender la asignación; no se permite en un proyecto no operable.
  const finActual = actual.fecha_fin_programada ? aFechaDia(actual.fecha_fin_programada) : null
  const finNueva = campos.fecha_fin_programada
  if (finActual && finNueva !== undefined && (finNueva === null || aFechaDia(finNueva) > finActual)) {
    await verificarProyectoOperable(actual.proyecto_id)
  }

  await asignacionRepository.update(id, campos)

  await bitacora({
    usuarioId: ctx.usuarioId,
    accion: 'ACTUALIZAR',
    tabla: 'asignaciones_personal',
    registroId: Number(id),
    detalles: { proyecto_id: actual.proyecto_id, cambios: campos },
    ip: ctx.ip,
  })

  return asignacionRepository.findById(id)
}
