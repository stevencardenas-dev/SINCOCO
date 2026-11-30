import { pool } from '../db/pool.js'

/**
 * Repositorio de las transiciones de estado de un proyecto (HU-38).
 *
 * Solo consulta y escritura del estado y de lo que estorba para finalizar:
 * préstamos de herramientas vigentes, solicitudes pendientes y asignaciones
 * activas por cerrar. Las reglas viven en `services/proyectoEstadoService.js`.
 */

/**
 * Ejecuta `trabajo(db)` en una sola transacción: o se guarda todo o nada. Todas
 * las consultas del trabajo deben usar el `db` recibido.
 */
export async function enTransaccion(trabajo) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const resultado = await trabajo(conn)
    await conn.commit()
    return resultado
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

/**
 * Datos de estado del proyecto. Con `bloquear` la fila queda tomada hasta que
 * termine la transacción, así dos cambios de estado no se pisan.
 */
export async function estadoDeProyecto(proyectoId, db = pool, { bloquear = false } = {}) {
  const [rows] = await db.query(
    `SELECT id, codigo, nombre, estado, activo, porcentaje_avance_total, presupuesto_inicial
       FROM proyectos WHERE id = ? LIMIT 1${bloquear ? ' FOR UPDATE' : ''}`,
    [proyectoId],
  )
  return rows[0] ?? null
}

export async function cambiarEstado(proyectoId, estado, db = pool) {
  await db.query('UPDATE proyectos SET estado = ? WHERE id = ?', [estado, proyectoId])
}

/** Préstamos de herramientas que siguen abiertos en el proyecto. */
export async function prestamosVigentes(proyectoId, db = pool) {
  const [[fila]] = await db.query(
    `SELECT COUNT(*) AS total
       FROM prestamos_herramientas
      WHERE proyecto_id = ? AND fecha_real_devolucion IS NULL AND estado_prestamo <> 'DEVUELTO'`,
    [proyectoId],
  )
  return Number(fila?.total ?? 0)
}

/** Solicitudes de materiales y herramientas sin resolver, y servicios externos sin cerrar. */
export async function solicitudesPendientes(proyectoId, db = pool) {
  const [[fila]] = await db.query(
    `SELECT
       (SELECT COUNT(*) FROM solicitudes_materiales
         WHERE proyecto_id = ? AND estado IN ('PENDIENTE', 'APROBADA', 'APROBADA_PARCIAL', 'DESPACHADA_PARCIAL')) AS materiales,
       (SELECT COUNT(*) FROM solicitudes_herramientas
         WHERE proyecto_id = ? AND estado IN ('PENDIENTE', 'APROBADA')) AS herramientas,
       (SELECT COUNT(*) FROM servicios_externos
         WHERE proyecto_id = ? AND estado IN ('PROGRAMADO', 'EN_EJECUCION')) AS servicios`,
    [proyectoId, proyectoId, proyectoId],
  )
  return {
    materiales: Number(fila?.materiales ?? 0),
    herramientas: Number(fila?.herramientas ?? 0),
    servicios: Number(fila?.servicios ?? 0),
  }
}

/**
 * Lo que impide finalizar, uno por uno: `{ tipo, referencia, detalle }`. Usa las
 * mismas condiciones que los conteos de arriba.
 */
export async function detallePendientes(proyectoId, db = pool) {
  const [rows] = await db.query(
    `SELECT 'Préstamo vigente' AS tipo, h.codigo_serial AS referencia,
            CONCAT(h.nombre, ' · ', t.nombres, ' ', t.apellidos) AS detalle
       FROM prestamos_herramientas p
       JOIN herramientas h ON h.id = p.herramienta_id
       JOIN trabajadores t ON t.id = p.trabajador_id
      WHERE p.proyecto_id = ? AND p.fecha_real_devolucion IS NULL AND p.estado_prestamo <> 'DEVUELTO'
     UNION ALL
     SELECT 'Solicitud de materiales', m.codigo, REPLACE(m.estado, '_', ' ')
       FROM solicitudes_materiales m
      WHERE m.proyecto_id = ? AND m.estado IN ('PENDIENTE', 'APROBADA', 'APROBADA_PARCIAL', 'DESPACHADA_PARCIAL')
     UNION ALL
     SELECT 'Solicitud de herramienta', s.codigo, CONCAT(h.nombre, ' · ', s.estado)
       FROM solicitudes_herramientas s
       JOIN herramientas h ON h.id = s.herramienta_id
      WHERE s.proyecto_id = ? AND s.estado IN ('PENDIENTE', 'APROBADA')
     UNION ALL
     SELECT 'Servicio externo', CONCAT('#', se.id, ' ', se.nombre_servicio), CONCAT(pv.razon_social, ' · ', REPLACE(se.estado, '_', ' '))
       FROM servicios_externos se
       JOIN proveedores pv ON pv.id = se.proveedor_id
      WHERE se.proyecto_id = ? AND se.estado IN ('PROGRAMADO', 'EN_EJECUCION')`,
    [proyectoId, proyectoId, proyectoId, proyectoId],
  )
  return rows
}

/**
 * Cierra las asignaciones activas de un proyecto que se finaliza. Las que ya
 * empezaron quedan FINALIZADO con su fecha fin real; las que aún no empiezan
 * quedan CANCELADO, porque no pueden terminar antes de su inicio.
 */
export async function cerrarAsignaciones(proyectoId, fecha, db = pool) {
  const [canceladas] = await db.query(
    `UPDATE asignaciones_personal
        SET estado = 'CANCELADO'
      WHERE proyecto_id = ? AND estado = 'ACTIVO' AND fecha_fin_real IS NULL AND fecha_inicio > ?`,
    [proyectoId, fecha],
  )
  const [cerradas] = await db.query(
    `UPDATE asignaciones_personal
        SET estado = 'FINALIZADO', fecha_fin_real = ?
      WHERE proyecto_id = ? AND estado = 'ACTIVO' AND fecha_fin_real IS NULL`,
    [fecha, proyectoId],
  )
  return { cerradas: cerradas.affectedRows, canceladas: canceladas.affectedRows }
}
