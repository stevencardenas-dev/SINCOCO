import { pool } from '../db/pool.js'

/**
 * Repositorio de reportes (HU-25).
 *
 * Cada tipo de recurso tiene su consulta, con las columnas propias del recurso.
 * Todas devuelven `proyecto_codigo` y `proyecto` para agrupar, las fechas como
 * 'YYYY-MM-DD' (sin corrimientos de zona horaria) y `monto` cuando hay dinero.
 * Solo se consultan columnas del esquema vigente.
 */

/** Condición que limita a los proyectos del alcance (responsable o asignado). */
const limiteDeAlcance = (alcance) =>
  !alcance || alcance.total
    ? { sql: '', params: [] }
    : {
        sql: ` AND (p.responsable_id = ? OR EXISTS (SELECT 1 FROM asignaciones_personal ax
                 WHERE ax.proyecto_id = p.id AND ax.trabajador_id = ? AND ax.estado = 'ACTIVO'))`,
        params: [alcance.trabajadorId ?? 0, alcance.trabajadorId ?? 0],
      }

export async function proyectosParaFiltro(alcance = null) {
  const limite = limiteDeAlcance(alcance)
  const [rows] = await pool.query(
    `SELECT p.id, p.codigo, p.nombre FROM proyectos p WHERE p.activo = 1${limite.sql} ORDER BY p.nombre`,
    limite.params,
  )
  return rows
}

// Opciones del filtro propio de cada tipo: solo lo que tiene registros.
const RECURSOS = {
  MATERIALES: `SELECT DISTINCT m.id, CONCAT(m.codigo, ' · ', m.descripcion) AS nombre
                 FROM detalles_salida_materiales d JOIN materiales m ON m.id = d.material_id`,
  HERRAMIENTAS: `SELECT DISTINCT h.id, CONCAT(h.nombre, ' (', h.codigo_serial, ')') AS nombre
                   FROM prestamos_herramientas x JOIN herramientas h ON h.id = x.herramienta_id`,
  PERSONAL: `SELECT DISTINCT t.id, CONCAT(t.nombres, ' ', t.apellidos) AS nombre
               FROM asignaciones_personal x JOIN trabajadores t ON t.id = x.trabajador_id`,
  SERVICIOS: `SELECT DISTINCT pv.id, pv.razon_social AS nombre
                FROM servicios_externos x JOIN proveedores pv ON pv.id = x.proveedor_id`,
}

export async function recursos(tipo) {
  if (!RECURSOS[tipo]) return []
  const [rows] = await pool.query(`${RECURSOS[tipo]} ORDER BY nombre`)
  return rows
}

/** Condiciones comunes: rango sobre la fecha del movimiento, proyecto y recurso. */
const condiciones = (filtros, campoFecha, campoRecurso) => {
  const params = []
  let sql = ''
  if (filtros.desde) {
    sql += ` AND ${campoFecha} >= ?`
    params.push(filtros.desde)
  }
  if (filtros.hasta) {
    sql += ` AND ${campoFecha} <= ?`
    params.push(`${filtros.hasta} 23:59:59`)
  }
  if (filtros.proyecto_id) {
    sql += ' AND p.id = ?'
    params.push(filtros.proyecto_id)
  }
  if (campoRecurso && filtros.recurso_id) {
    sql += ` AND ${campoRecurso} = ?`
    params.push(filtros.recurso_id)
  }
  const limite = limiteDeAlcance(filtros.alcance)
  return { sql: sql + limite.sql, params: [...params, ...limite.params] }
}

const dia = (campo) => `DATE_FORMAT(${campo}, '%Y-%m-%d')`

async function consultar(select, filtros, campoFecha, campoRecurso, orden) {
  const c = condiciones(filtros, campoFecha, campoRecurso)
  const [rows] = await pool.query(`${select} WHERE 1 = 1 ${c.sql} ORDER BY p.codigo, ${orden}`, c.params)
  return rows
}

export const materiales = (filtros) =>
  consultar(
    `SELECT ${dia('s.fecha_salida')} AS fecha, p.codigo AS proyecto_codigo, p.nombre AS proyecto,
            ac.nombre AS actividad, CONCAT(m.codigo, ' · ', m.descripcion) AS material, m.unidad_medida AS unidad,
            d.cantidad_despachada AS cantidad, d.costo_unitario_momento AS costo_unitario,
            ROUND(d.cantidad_despachada * d.costo_unitario_momento, 2) AS monto, al.nombre AS almacen,
            COALESCE(CONCAT(td.nombres, ' ', td.apellidos), u.username) AS despacho,
            CONCAT(t.nombres, ' ', t.apellidos) AS recibio, m.id AS recurso
       FROM detalles_salida_materiales d
       JOIN salidas_materiales s ON s.id = d.salida_id
       JOIN materiales m ON m.id = d.material_id
       JOIN proyectos p ON p.id = s.proyecto_id
       JOIN almacenes al ON al.id = s.almacen_origen_id
       LEFT JOIN actividades ac ON ac.id = s.actividad_id
       JOIN trabajadores t ON t.id = s.entregado_a_trabajador_id
       JOIN usuarios u ON u.id = s.despachado_por_usuario_id
       LEFT JOIN trabajadores td ON td.id = u.trabajador_id`,
    filtros, 's.fecha_salida', 'm.id', 's.fecha_salida, d.id',
  )

export const herramientas = (filtros) =>
  consultar(
    `SELECT ${dia('x.fecha_prestamo')} AS fecha, p.codigo AS proyecto_codigo, p.nombre AS proyecto,
            h.nombre AS herramienta, h.codigo_serial AS serial, CONCAT(t.nombres, ' ', t.apellidos) AS trabajador,
            ${dia('x.fecha_estimada_devolucion')} AS prevista, ${dia('x.fecha_real_devolucion')} AS devuelta,
            x.estado_entrega, x.estado_devolucion,
            CASE WHEN x.estado_prestamo = 'ACTIVO' AND x.fecha_real_devolucion IS NULL
                      AND DATE(x.fecha_estimada_devolucion) < CURDATE()
                 THEN 'ATRASADO' ELSE x.estado_prestamo END AS estado, h.id AS recurso
       FROM prestamos_herramientas x
       JOIN herramientas h ON h.id = x.herramienta_id
       JOIN trabajadores t ON t.id = x.trabajador_id
       JOIN proyectos p ON p.id = x.proyecto_id`,
    filtros, 'x.fecha_prestamo', 'h.id', 'x.fecha_prestamo, x.id',
  )

export const personal = (filtros) =>
  consultar(
    `SELECT ${dia('x.fecha_inicio')} AS fecha, p.codigo AS proyecto_codigo, p.nombre AS proyecto,
            CONCAT(t.nombres, ' ', t.apellidos) AS trabajador, cg.nombre AS cargo,
            COALESCE(ac.nombre, 'Todo el proyecto') AS actividad, x.rol_en_proyecto AS rol,
            ${dia('x.fecha_fin_programada')} AS fin_programado, ${dia('x.fecha_fin_real')} AS fin_real,
            x.estado, t.id AS recurso
       FROM asignaciones_personal x
       JOIN trabajadores t ON t.id = x.trabajador_id
       LEFT JOIN cargos cg ON cg.id = t.cargo_id
       JOIN proyectos p ON p.id = x.proyecto_id
       LEFT JOIN actividades ac ON ac.id = x.actividad_id`,
    filtros, 'x.fecha_inicio', 't.id', 'x.fecha_inicio, x.id',
  )

export const servicios = (filtros) =>
  consultar(
    `SELECT ${dia('x.fecha_inicio')} AS fecha, p.codigo AS proyecto_codigo, p.nombre AS proyecto,
            x.nombre_servicio AS servicio, pv.razon_social AS proveedor, ac.nombre AS actividad,
            ${dia('x.fecha_fin')} AS fin, x.valor_contratado AS monto, x.estado,
            x.autorizacion_estado AS autorizacion, pv.id AS recurso
       FROM servicios_externos x
       JOIN proveedores pv ON pv.id = x.proveedor_id
       JOIN proyectos p ON p.id = x.proyecto_id
       LEFT JOIN actividades ac ON ac.id = x.actividad_id`,
    filtros, 'x.fecha_inicio', 'pv.id', 'x.fecha_inicio, x.id',
  )

/**
 * HU-09: devoluciones de materiales que volvieron aptas al almacén. Se valorizan con
 * el costo unitario con que se devolvieron y son las que HU-15 descuenta del costo
 * de materiales; las no aptas se registran, pero no reducen el costo.
 */
export async function devoluciones(filtros) {
  const c = condiciones(filtros, 'dv.fecha_devolucion', 'dv.material_id')
  const [rows] = await pool.query(
    `SELECT p.codigo AS proyecto_codigo, p.nombre AS proyecto,
            ROUND(SUM(dv.cantidad * dv.costo_unitario), 2) AS monto, COUNT(*) AS lineas
       FROM devoluciones_materiales dv
       JOIN proyectos p ON p.id = dv.proyecto_id
      WHERE dv.apto = 1 ${c.sql}
      GROUP BY p.codigo, p.nombre`,
    c.params,
  )
  return rows
}

/** Último corte de cada proyecto dentro del rango: sumar todos los cortes duplicaría el costo. */
export async function costos(filtros) {
  const rango = condiciones({ desde: filtros.desde, hasta: filtros.hasta }, 'c2.consolidado_en')
  const c = condiciones({ proyecto_id: filtros.proyecto_id, alcance: filtros.alcance })
  const [rows] = await pool.query(
    `SELECT ${dia('c.consolidado_en')} AS fecha, p.codigo AS proyecto_codigo, p.nombre AS proyecto,
            c.presupuesto_inicial AS presupuesto, c.costo_materiales AS materiales,
            c.costo_servicios AS servicios, c.costo_ordenes_compra AS ordenes,
            c.costo_real AS monto, c.desviacion_porcentaje AS desviacion
       FROM consolidaciones_costo c
       JOIN proyectos p ON p.id = c.proyecto_id
      WHERE c.id = (SELECT c2.id FROM consolidaciones_costo c2
                     WHERE c2.proyecto_id = c.proyecto_id ${rango.sql}
                     ORDER BY c2.consolidado_en DESC, c2.id DESC LIMIT 1) ${c.sql}
      ORDER BY p.codigo`,
    [...rango.params, ...c.params],
  )
  return rows
}
