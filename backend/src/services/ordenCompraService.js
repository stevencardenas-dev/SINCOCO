import * as repo from '../repositories/ordenCompraRepository.js'
import { registrar as bitacora } from '../db/bitacora.js'
import { AppError } from '../utils/AppError.js'
import { textoOpcional, revisarLargo } from '../utils/campos.js'

/**
 * Flujo de pedidos: BORRADOR → PENDIENTE_APROBACION → APROBADA → ENVIADA_PROVEEDOR,
 * cancelable antes de recibir. La recepción (RECIBIDA_PARCIAL/TOTAL) la hace HU-19.
 */

const entero = (v, campo) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw new AppError(`${campo} es obligatorio`, 400, campo)
  return n
}
const monto = (v, campo, { cero = false } = {}) => {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || (!cero && n === 0)) throw new AppError(`${campo} debe ser mayor que cero`, 400, campo)
  if (Math.round(n * 100) / 100 !== n) throw new AppError(`${campo} admite como máximo 2 decimales`, 400, campo)
  return n
}

/** acción → [estados de origen, estado destino]; el permiso de cada acción lo pone la ruta. */
export const TRANSICIONES = {
  enviar_aprobacion: [['BORRADOR'], 'PENDIENTE_APROBACION'],
  aprobar: [['PENDIENTE_APROBACION'], 'APROBADA'],
  rechazar: [['PENDIENTE_APROBACION'], 'BORRADOR'],
  enviar_proveedor: [['APROBADA'], 'ENVIADA_PROVEEDOR'],
  cancelar: [['BORRADOR', 'PENDIENTE_APROBACION', 'APROBADA', 'ENVIADA_PROVEEDOR'], 'CANCELADA'],
}

export const listarOrdenes = () => repo.listar()

export async function obtenerOrden(id) {
  const o = await repo.findById(id)
  if (!o) throw new AppError('Orden de compra no encontrada', 404)
  return o
}

export async function crearOrden(body = {}, ctx) {
  const proveedorId = entero(body.proveedor_id, 'proveedor_id')
  const proyectoId = entero(body.proyecto_id, 'proyecto_id')
  const impuestos = body.monto_impuestos == null || body.monto_impuestos === '' ? 0 : monto(body.monto_impuestos, 'monto_impuestos', { cero: true })
  const fechaEntrega = body.fecha_entrega_estimada ? String(body.fecha_entrega_estimada).slice(0, 10) : null
  if (fechaEntrega && Number.isNaN(Date.parse(fechaEntrega))) throw new AppError('Fecha de entrega inválida', 400, 'fecha_entrega_estimada')
  const observaciones = textoOpcional(body.observaciones)
  revisarLargo(observaciones, 1000, 'observaciones')
  if (!Array.isArray(body.detalles) || body.detalles.length === 0) throw new AppError('Debe pedir al menos un material', 400, 'detalles')
  const detalles = body.detalles.map((d, i) => ({
    material_id: entero(d?.material_id, `detalles[${i}].material_id`),
    cantidad: monto(d?.cantidad, `detalles[${i}].cantidad`),
    precio_unitario: monto(d?.precio_unitario, `detalles[${i}].precio_unitario`),
  }))
  if (new Set(detalles.map((d) => d.material_id)).size !== detalles.length) {
    throw new AppError('Un material no puede repetirse en la misma orden', 400, 'detalles')
  }
  const estado = body.enviar_aprobacion ? 'PENDIENTE_APROBACION' : 'BORRADOR'

  const id = await repo.crear({
    proveedorId, proyectoId, usuarioId: ctx.usuarioId, estado, fechaEntrega, impuestos, observaciones, detalles,
    validar: ({ proveedor, proyecto, materiales }) => {
      if (!proveedor || !proveedor.activo) throw new AppError('El proveedor no existe o está dado de baja', 404, 'proveedor_id')
      if (!proyecto || !proyecto.activo) throw new AppError('El proyecto no existe o está dado de baja', 404, 'proyecto_id')
      for (const d of detalles) {
        const m = materiales.find((x) => Number(x.id) === d.material_id)
        if (!m || !m.activo) throw new AppError(`El material ${d.material_id} no existe o está dado de baja`, 404, 'detalles')
      }
    },
  })
  const orden = await repo.findById(id)
  await bitacora({ usuarioId: ctx.usuarioId, accion: 'CREAR', tabla: 'ordenes_compra', registroId: id, ip: ctx.ip,
    detalles: { codigo: orden.codigo, estado, monto_total: orden.monto_total } })
  return orden
}

export async function cambiarEstadoOrden(id, accion, ctx) {
  const t = TRANSICIONES[accion]
  if (!t) throw new AppError('Acción no válida', 400, 'accion')
  const [desde, hacia] = t
  const orden = await obtenerOrden(id)
  if (!desde.includes(orden.estado)) throw new AppError(`La orden está en ${orden.estado} y no admite «${accion}»`, 409, 'estado')
  const ok = await repo.cambiarEstado(orden.id, desde, hacia, {
    aprobadoPor: hacia === 'APROBADA' ? ctx.usuarioId : null, usuarioId: ctx.usuarioId,
  })
  if (!ok) throw new AppError('La orden cambió de estado mientras tanto; recargue', 409, 'estado')
  await bitacora({ usuarioId: ctx.usuarioId, accion: 'ACTUALIZAR', tabla: 'ordenes_compra', registroId: orden.id, ip: ctx.ip,
    detalles: { accion, de: orden.estado, a: hacia } })
  return repo.findById(orden.id)
}
