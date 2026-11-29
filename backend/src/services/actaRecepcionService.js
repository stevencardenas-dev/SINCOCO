import * as actaRepository from '../repositories/actaRecepcionRepository.js'
import * as usuarioRepository from '../repositories/usuarioRepository.js'
import * as alertaRepository from '../repositories/alertaRepository.js'
import { alcanceDeUsuario } from './accesoService.js'
import { registrar as bitacora } from '../db/bitacora.js'
import { AppError } from '../utils/AppError.js'

/**
 * HU-40 · acta de recepción de materiales en obra.
 *
 * Toda salida de materiales genera un acta pendiente (criterio 1). Solo el
 * destinatario de la salida o el maestro responsable del proyecto o de la
 * actividad pueden firmarla (criterio 2). El maestro valida cada línea con la
 * cantidad recibida; si difiere de la despachada, la observación es obligatoria
 * (criterio 3). La firma es una confirmación autenticada con la sesión: guarda
 * usuario, fecha y hora, sin imagen de firma (criterio 4). Una vez firmada es
 * inmutable y consultable por bodega (criterio 5), y las diferencias generan una
 * alerta a bodega (criterio 6).
 */

export const ESTADOS_ACTA = ['PENDIENTE', 'FIRMADA']

const num = (valor) => Number(valor ?? 0)

// decimal(12,2): más dígitos desbordan la columna.
const CANTIDAD_MAXIMA = 9_999_999_999.99

/**
 * ¿Puede firmar? El destinatario de la salida, o el responsable del proyecto o de
 * la actividad cuando su cuenta es de maestro de obra (criterio 2).
 */
export function puedeFirmar(acta, trabajadorId, rol) {
  if (!acta || !trabajadorId) return false
  const id = Number(trabajadorId)
  const es = (otro) => otro !== null && otro !== undefined && Number(otro) === id
  if (es(acta.entregado_a_trabajador_id)) return true
  return rol === 'MAESTRO_OBRA' && (es(acta.proyecto_responsable_id) || es(acta.actividad_responsable_id))
}

/** Cantidad recibida indicada de forma explícita; un campo vacío no vale como cero. */
function cantidadRecibida(valor, material, detalleId) {
  const rechazar = (mensaje) => {
    throw new AppError(mensaje, 400, `cantidad_${detalleId}`)
  }
  const indicada = typeof valor === 'number' || (typeof valor === 'string' && valor.trim() !== '')
  if (!indicada) rechazar(`Indique la cantidad recibida de ${material}`)
  const n = Number(valor)
  if (!Number.isFinite(n) || n < 0 || n > CANTIDAD_MAXIMA) rechazar(`La cantidad recibida de ${material} no es válida`)
  if (Math.round(n * 100) / 100 !== n) rechazar(`La cantidad recibida de ${material} admite como máximo 2 decimales`)
  return n
}

/**
 * Normaliza y valida las cantidades recibidas de cada línea. Exige una entrada
 * por línea del acta y la observación cuando la cantidad difiere de la
 * despachada.
 */
export function validarLineas(acta, detalles = []) {
  if (!Array.isArray(detalles) || detalles.length === 0) {
    throw new AppError('Indique la cantidad recibida de cada línea del acta', 400, 'detalles')
  }
  const porId = new Map(acta.detalles.map((d) => [Number(d.id), d]))
  const vistas = new Set()
  const lineas = []

  for (const entrada of detalles) {
    const detalleId = Number(entrada?.detalle_id)
    const linea = porId.get(detalleId)
    if (!linea) throw new AppError('La línea indicada no pertenece al acta', 400, 'detalles')
    if (vistas.has(detalleId)) throw new AppError('Hay una línea repetida en el acta', 400, 'detalles')
    vistas.add(detalleId)

    const recibida = cantidadRecibida(entrada.cantidad_recibida, linea.material, detalleId)
    const observacion = entrada.observacion === undefined || entrada.observacion === null
      ? null
      : String(entrada.observacion).trim() || null
    if (observacion && observacion.length > 500) {
      throw new AppError('La observación admite máximo 500 caracteres', 400, `observacion_${detalleId}`)
    }
    if (recibida !== num(linea.cantidad_despachada) && !observacion) {
      throw new AppError(
        `La cantidad recibida de ${linea.material} difiere de la despachada: la observación es obligatoria`,
        400,
        `observacion_${detalleId}`,
      )
    }
    lineas.push({ detalle_id: detalleId, cantidad_recibida: recibida, observacion })
  }

  const faltan = acta.detalles.filter((d) => !vistas.has(Number(d.id)))
  if (faltan.length > 0) {
    throw new AppError(
      `Falta confirmar ${faltan.length} línea(s) del acta: ${faltan.map((d) => d.material).join(', ')}`,
      400,
      'detalles',
    )
  }
  return lineas
}

export async function listarActas(filtros = {}, usuario = null) {
  const estado = String(filtros.estado ?? '').trim().toUpperCase()
  if (estado && !ESTADOS_ACTA.includes(estado)) {
    throw new AppError(`estado debe ser uno de: ${ESTADOS_ACTA.join(', ')}`, 400, 'estado')
  }
  let salidaId = null
  if (filtros.salida_id !== undefined && filtros.salida_id !== null && filtros.salida_id !== '') {
    salidaId = Number(filtros.salida_id)
    if (!Number.isInteger(salidaId) || salidaId <= 0) {
      throw new AppError('salida_id debe ser un identificador válido', 400, 'salida_id')
    }
  }

  const actas = await actaRepository.listar({ estado, salidaId, alcance: await alcanceDeConsulta(usuario) })
  return marcarFirmables(actas, usuario)
}

// Bodega, gerente y administrador consultan todas las actas; el maestro, las de
// los proyectos donde participa y las salidas que le entregaron.
async function alcanceDeConsulta(usuario) {
  const sinRestringir = ['ADMINISTRADOR', 'GERENTE', 'ENCARGADO_BODEGA'].includes(usuario?.rol)
  return sinRestringir ? null : alcanceDeUsuario(usuario)
}

/** Añade `puede_firmar` según la ficha y el rol de quien consulta. */
async function marcarFirmables(actas, usuario) {
  const cuenta = usuario?.id ? await usuarioRepository.findParaAcceso(usuario.id) : null
  return actas.map((acta) => ({
    ...acta,
    puede_firmar: acta.estado === 'PENDIENTE' && puedeFirmar(acta, cuenta?.trabajador_id, cuenta?.rol),
  }))
}

export async function obtenerActa(id) {
  const numero = Number(id)
  const acta = Number.isInteger(numero) && numero > 0 ? await actaRepository.findById(numero) : null
  if (!acta) throw new AppError('El acta de recepción no existe', 404)
  return acta
}

/** Consulta de un acta con el mismo alcance que el listado. */
export async function consultarActa(id, usuario = null) {
  const acta = await obtenerActa(id)
  const alcance = await alcanceDeConsulta(usuario)
  if (alcance && !alcance.total) {
    const visibles = await actaRepository.listar({ id: acta.id, alcance })
    if (visibles.length === 0) throw new AppError('No tiene acceso a esta acta de recepción', 403)
  }
  return (await marcarFirmables([acta], usuario))[0]
}

export async function firmarActa(id, body = {}, ctx = {}) {
  const acta = await obtenerActa(id)
  if (acta.estado === 'FIRMADA') {
    throw new AppError('El acta ya fue firmada y no admite modificaciones', 409, 'estado')
  }

  const cuenta = ctx.usuarioId ? await usuarioRepository.findParaAcceso(ctx.usuarioId) : null
  if (!puedeFirmar(acta, cuenta?.trabajador_id, cuenta?.rol)) {
    throw new AppError(
      'Solo el destinatario de la salida o el maestro responsable del proyecto o de la actividad puede firmar el acta',
      403,
    )
  }

  const lineas = validarLineas(acta, body.detalles)
  const observaciones = body.observaciones ? String(body.observaciones).trim().slice(0, 1000) : null
  const diferencias = lineas.filter(
    (l) => l.cantidad_recibida !== num(acta.detalles.find((d) => Number(d.id) === l.detalle_id).cantidad_despachada),
  )

  // Criterio 6: toda diferencia entre lo despachado y lo recibido alerta a bodega.
  // La alerta se guarda en la misma transacción: o quedan firma y alerta, o nada.
  const alertarBodega = async (conn) => {
    const detalle = diferencias
      .map((l) => {
        const linea = acta.detalles.find((d) => Number(d.id) === l.detalle_id)
        return `${linea.material}: despachado ${linea.cantidad_despachada}, recibido ${l.cantidad_recibida}`
      })
      .join('; ')
    await alertaRepository.crearSiNoExiste({
      tipo: 'DIFERENCIA_RECEPCION',
      titulo: `Diferencia en la recepción del acta de la salida ${acta.comprobante}`,
      descripcion: `El acta se firmó con diferencias: ${detalle}.`,
      referenciaId: acta.id,
      tablaReferencia: 'actas_recepcion',
    }, conn)
    await actaRepository.notificarBodega({
      actaId: acta.id,
      titulo: `Diferencia en la recepción de ${acta.comprobante}`,
      mensaje: `${acta.proyecto} · ${detalle}`,
    }, conn)
  }

  const resultado = await actaRepository.firmar(acta.id, {
    usuarioId: ctx.usuarioId,
    observaciones,
    lineas,
    alFirmar: diferencias.length > 0 ? alertarBodega : null,
  })
  if (!resultado.aplicada) {
    throw resultado.inexistente
      ? new AppError('El acta de recepción no existe', 404)
      : new AppError('El acta ya fue firmada y no admite modificaciones', 409, 'estado')
  }

  await bitacora({
    usuarioId: ctx.usuarioId,
    accion: 'FIRMAR_ACTA_RECEPCION',
    tabla: 'actas_recepcion',
    registroId: Number(acta.id),
    detalles: {
      salida_id: acta.salida_id,
      lineas: lineas.length,
      con_diferencias: diferencias.length > 0,
    },
    ip: ctx.ip,
  })

  return actaRepository.findById(acta.id)
}
