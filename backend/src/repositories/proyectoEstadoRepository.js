import { pool } from '../db/pool.js'

/**
 * Repositorio de las transiciones de estado de un proyecto (HU-38).
 *
 * Solo consulta y escritura del estado y de lo que estorba para finalizar:
 * préstamos de herramientas vigentes, solicitudes pendientes y asignaciones
 * activas por cerrar. Las reglas viven en `services/proyectoEstadoService.js`.
 */

export async function estadoDeProyecto(proyectoId) {
  const [rows] = await pool.query(
    `SELECT id, codigo, nombre, estado, activo, porcentaje_avance_total, presupuesto_inicial
       FROM proyectos WHERE id = ? LIMIT 1`,
    [proyectoId],
  )
  return rows[0] ?? null
}

export async function cambiarEstado(proyectoId, estado) {
  await pool.query('UPDATE proyectos SET estado = ? WHERE id = ?', [estado, proyectoId])
}

/** Préstamos de herramientas que siguen abiertos en el proyecto. */
export async function prestamosVigentes(proyectoId) {
  const [[fila]] = await pool.query(
    `SELECT COUNT(*) AS total
       FROM prestamos_herramientas
      WHERE proyecto_id = ? AND fecha_real_devolucion IS NULL AND estado_prestamo <> 'DEVUELTO'`,
    [proyectoId],
  )
  return Number(fila?.total ?? 0)
}

/** Solicitudes de materiales y de herramientas que aún no se resolvieron. */
export async function solicitudesPendientes(proyectoId) {
  const [[fila]] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM solicitudes_materiales
         WHERE proyecto_id = ? AND estado IN ('PENDIENTE', 'APROBADA', 'APROBADA_PARCIAL', 'DESPACHADA_PARCIAL')) AS materiales,
       (SELECT COUNT(*) FROM solicitudes_herramientas
         WHERE proyecto_id = ? AND estado IN ('PENDIENTE', 'APROBADA')) AS herramientas`,
    [proyectoId, proyectoId],
  )
  return {
    materiales: Number(fila?.materiales ?? 0),
    herramientas: Number(fila?.herramientas ?? 0),
  }
}

/**
 * Lo que impide finalizar, uno por uno: `{ tipo, referencia, detalle }`. Usa las
 * mismas condiciones que los conteos de arriba.
 */
export async function detallePendientes(proyectoId) {
  const [rows] = await pool.query(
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
      WHERE s.proyecto_id = ? AND s.estado IN ('PENDIENTE', 'APROBADA')`,
    [proyectoId, proyectoId, proyectoId],
  )
  return rows
}

/**
 * Marca el proyecto con su estado final y cierra sus asignaciones vigentes con la
 * fecha fin real, en una sola transacción: o quedan las dos cosas o ninguna.
 * Devuelve cuántas asignaciones se cerraron.
 */
export async function finalizarConAsignaciones(proyectoId, estado, fecha) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.query('UPDATE proyectos SET estado = ? WHERE id = ?', [estado, proyectoId])
    const [r] = await conn.query(
      `UPDATE asignaciones_personal
          SET estado = 'FINALIZADO', fecha_fin_real = ?
        WHERE proyecto_id = ? AND estado = 'ACTIVO' AND fecha_fin_real IS NULL`,
      [fecha, proyectoId],
    )
    await conn.commit()
    return r.affectedRows
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}
