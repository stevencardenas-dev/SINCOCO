import * as herramientaRepository from '../repositories/herramientaRepository.js'
import * as herramientaEstadoRepository from '../repositories/herramientaEstadoRepository.js'
import { AppError } from '../utils/AppError.js'

/**
 * HU-27 · historial completo de una herramienta.
 *
 * El historial se arma con los préstamos (entrega y devolución), los cambios de
 * estado operativo (envíos a reparación y salidas) y se resume para detectar
 * patrones de uso que apoyen las decisiones de mantenimiento: cuántas veces
 * salió, cuántos días estuvo fuera (total y promedio), en qué proyectos y con
 * quién, cuánto ha costado repararla y las alertas de desgaste.
 */

const VIGENTES = ['ACTIVO', 'ATRASADO', 'CON_NOVEDAD']
/** Umbrales de las alertas de desgaste. */
export const VENTANA_REINCIDENCIA_DIAS = 90
export const MINIMO_REINCIDENCIA = 2
/** Margen para reconocer en la bitácora la baja que ya refleja `herramientas.fecha_baja`. */
const MARGEN_MISMA_BAJA_MS = 5 * 60_000

const num = (valor) => Number(valor ?? 0)

const aMilisegundos = (fecha) => {
  const t = new Date(fecha ?? 0).getTime()
  return Number.isNaN(t) ? 0 : t
}

/** Diferencia en días entre dos fechas, redondeada a un decimal. */
export function diasEntre(desde, hasta) {
  if (!desde || !hasta) return null
  const dias = (aMilisegundos(hasta) - aMilisegundos(desde)) / 86_400_000
  return dias < 0 ? 0 : Number(dias.toFixed(1))
}

const motivoDe = (detalles) => {
  try {
    return (typeof detalles === 'string' ? JSON.parse(detalles) : detalles)?.motivo ?? null
  } catch {
    return null
  }
}

/**
 * Bajas y reactivaciones. Salen de la bitácora; si la baja vigente no está allí (por ejemplo, la que provoca devolver
 * una herramienta como perdida) se toma de la fecha de baja de la propia herramienta.
 */
export function cambiosDeBaja(eventos = [], herramienta = null) {
  const cambios = eventos.map((e) => ({
    tipo: e.accion === 'REACTIVAR' ? 'REACTIVACION' : 'BAJA',
    fecha: e.fecha,
    evento_id: Number(e.id),
    usuario: e.usuario ?? null,
    motivo: motivoDe(e.detalles),
  }))
  if (herramienta && !Number(herramienta.activo ?? 1) && herramienta.fecha_baja) {
    const baja = aMilisegundos(herramienta.fecha_baja)
    const registrada = cambios.some(
      (c) => c.tipo === 'BAJA' && Math.abs(aMilisegundos(c.fecha) - baja) <= MARGEN_MISMA_BAJA_MS,
    )
    if (!registrada) cambios.push({ tipo: 'BAJA', fecha: herramienta.fecha_baja, evento_id: 0, usuario: null, motivo: null })
  }
  return cambios
}

/** Une préstamos, reparaciones y bajas en una sola línea de tiempo, lo más reciente primero. */
export function movimientosDe(prestamos, reparaciones, cambios = []) {
  const movimientos = [...cambios]

  for (const p of prestamos) {
    movimientos.push({
      tipo: 'PRESTAMO',
      fecha: p.fecha_prestamo,
      prestamo_id: Number(p.id),
      trabajador: p.trabajador,
      proyecto: p.proyecto,
      proyecto_codigo: p.proyecto_codigo,
      estado_entrega: p.estado_entrega,
      fecha_estimada_devolucion: p.fecha_estimada_devolucion,
      // Cada préstamo dice por sí solo si volvió (cuándo y cómo) o si sigue afuera.
      fecha_real_devolucion: p.fecha_real_devolucion ?? null,
      estado_devolucion: p.estado_devolucion ?? null,
      estado_prestamo: p.estado_prestamo,
      vigente: VIGENTES.includes(p.estado_prestamo),
      entregado_por: p.entregado_por,
      observaciones: p.observaciones_entrega ?? null,
    })
    if (p.fecha_real_devolucion) {
      movimientos.push({
        tipo: 'DEVOLUCION',
        fecha: p.fecha_real_devolucion,
        prestamo_id: Number(p.id),
        trabajador: p.trabajador,
        proyecto: p.proyecto,
        proyecto_codigo: p.proyecto_codigo,
        estado_entrega: p.estado_entrega,
        estado_devolucion: p.estado_devolucion,
        estado_prestamo: p.estado_prestamo,
        fecha_prestamo: p.fecha_prestamo,
        dias_uso: diasEntre(p.fecha_prestamo, p.fecha_real_devolucion),
        recibido_por: p.recibido_por,
        observaciones: p.observaciones_devolucion ?? null,
      })
    }
  }

  for (const r of reparaciones) {
    movimientos.push({
      tipo: 'REPARACION',
      fecha: r.fecha_ingreso,
      reparacion_id: Number(r.id),
      descripcion: r.descripcion,
      estado_previo: r.estado_previo ?? null,
      ingresada_por: r.ingresada_por ?? null,
    })
    if (r.fecha_salida) {
      movimientos.push({
        tipo: 'SALIDA_REPARACION',
        fecha: r.fecha_salida,
        reparacion_id: Number(r.id),
        descripcion: r.descripcion,
        costo: r.costo === null || r.costo === undefined ? null : num(r.costo),
        dias_en_reparacion: diasEntre(r.fecha_ingreso, r.fecha_salida),
        observaciones: r.observaciones_salida ?? null,
      })
    }
  }

  return movimientos.sort((a, b) => {
    const diferencia = aMilisegundos(b.fecha) - aMilisegundos(a.fecha)
    const orden = (m) => m.prestamo_id ?? m.reparacion_id ?? m.evento_id
    return diferencia !== 0 ? diferencia : orden(b) - orden(a)
  })
}

/**
 * Resumen de uso: los datos que el encargado de bodega necesita para decidir si
 * una herramienta se mantiene, se repara o se da de baja.
 */
export function resumenDe(prestamos, reparaciones, { cambios = [], ahora = new Date() } = {}) {
  const devueltos = prestamos.filter((p) => p.fecha_real_devolucion)
  const dias = devueltos.map((p) => diasEntre(p.fecha_prestamo, p.fecha_real_devolucion)).filter((d) => d !== null)
  const porTrabajador = new Map()
  for (const p of prestamos) porTrabajador.set(p.trabajador, (porTrabajador.get(p.trabajador) ?? 0) + 1)
  const frecuente = [...porTrabajador].sort((a, b) => b[1] - a[1])[0] ?? null
  const movimientos = movimientosDe(prestamos, reparaciones, cambios)
  const vigentes = prestamos.filter((p) => VIGENTES.includes(p.estado_prestamo))

  // Días fuera: lo ya devuelto más lo que llevan los préstamos que siguen abiertos.
  const diasDe = (p) =>
    diasEntre(p.fecha_prestamo, p.fecha_real_devolucion ?? (VIGENTES.includes(p.estado_prestamo) ? ahora : null)) ?? 0
  const redondear = (n) => Number(n.toFixed(1))

  const proyectos = new Map()
  for (const p of prestamos) {
    const fila = proyectos.get(p.proyecto_codigo) ?? { codigo: p.proyecto_codigo, nombre: p.proyecto, prestamos: 0, dias: 0 }
    fila.prestamos += 1
    fila.dias = redondear(fila.dias + diasDe(p))
    proyectos.set(p.proyecto_codigo, fila)
  }

  const conDano = prestamos.filter((p) => ['DANIADA', 'PERDIDA'].includes(p.estado_devolucion)).length
  const desde = aMilisegundos(ahora) - VENTANA_REINCIDENCIA_DIAS * 86_400_000
  const recientes = reparaciones.filter((r) => aMilisegundos(r.fecha_ingreso) >= desde).length

  const alertas = []
  const alerta = (codigo, mensaje) => alertas.push({ codigo, mensaje })
  if (recientes >= MINIMO_REINCIDENCIA) {
    alerta('REINCIDENCIA', `Reincidencia de fallas: ${recientes} envíos a reparación en los últimos ${VENTANA_REINCIDENCIA_DIAS} días.`)
  }
  if (conDano >= MINIMO_REINCIDENCIA) alerta('DESGASTE', `Desgaste: ${conDano} devoluciones dañadas o con pérdida.`)
  if (reparaciones.some((r) => !r.fecha_salida)) alerta('EN_REPARACION', 'Tiene una reparación sin cerrar.')
  if (vigentes.some((p) => p.estado_prestamo === 'ATRASADO')) alerta('ATRASADO', 'Tiene un préstamo con la devolución atrasada.')

  return {
    total_prestamos: prestamos.length,
    prestamos_vigentes: vigentes.length,
    dias_totales_uso: redondear(prestamos.reduce((t, p) => t + diasDe(p), 0)),
    uso_por_proyecto: [...proyectos.values()].sort((a, b) => b.prestamos - a.prestamos || b.dias - a.dias),
    devoluciones_con_dano: conDano,
    reparaciones_recientes: recientes,
    costo_total_reparaciones: reparaciones.reduce((t, r) => t + num(r.costo), 0),
    alertas,
    total_reparaciones: reparaciones.length,
    dias_promedio_uso: dias.length === 0 ? null : Number((dias.reduce((t, d) => t + d, 0) / dias.length).toFixed(1)),
    trabajador_frecuente: frecuente ? { nombre: frecuente[0], prestamos: frecuente[1] } : null,
    ultimo_movimiento: movimientos[0] ?? null,
  }
}

export async function historialHerramienta(id) {
  const herramientaId = Number(id)
  const herramienta = await herramientaRepository.findById(herramientaId)
  if (!herramienta) throw new AppError('Herramienta no encontrada', 404)

  const prestamos = await herramientaRepository.historialPrestamos(herramientaId)
  const reparaciones = await herramientaEstadoRepository.listarReparaciones(herramientaId)
  const cambios = cambiosDeBaja(await herramientaEstadoRepository.listarCambiosDeBaja(herramientaId), herramienta)

  return {
    herramienta: {
      id: Number(herramienta.id),
      codigo_serial: herramienta.codigo_serial,
      nombre: herramienta.nombre,
      estado_operativo: herramienta.estado_operativo,
      disponibilidad: herramienta.disponibilidad,
      almacen: herramienta.almacen,
    },
    sin_movimientos: prestamos.length === 0 && reparaciones.length === 0 && cambios.length === 0,
    resumen: resumenDe(prestamos, reparaciones, { cambios }),
    movimientos: movimientosDe(prestamos, reparaciones, cambios),
    prestamos,
  }
}
