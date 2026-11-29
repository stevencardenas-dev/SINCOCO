import { pool } from '../db/pool.js'

/**
 * Repositorio de las evidencias de avance (HU-22).
 *
 * La evidencia cuelga del corte de avance (`seguimiento_avance`), así que una
 * actividad acumula las evidencias de todos sus cortes.
 */

/** Último corte de avance de la actividad (donde se cuelga la evidencia nueva). */
export async function ultimoSeguimiento(actividadId) {
  const [rows] = await pool.query(
    `SELECT s.id, s.actividad_id, s.fecha_registro, a.nombre AS actividad_nombre, ep.proyecto_id
       FROM seguimiento_avance s
       JOIN actividades a ON a.id = s.actividad_id
       JOIN etapas_proyecto ep ON ep.id = a.etapa_id
      WHERE s.actividad_id = ?
      ORDER BY s.id DESC
      LIMIT 1`,
    [actividadId],
  )
  return rows[0] ?? null
}

export async function crear(datos) {
  const [r] = await pool.query(
    `INSERT INTO evidencias_avance
       (seguimiento_id, nombre_archivo, ruta_archivo, tipo_archivo, categoria, archivo, tamano_bytes,
        subido_por_usuario_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      datos.seguimiento_id,
      datos.nombre_archivo,
      datos.ruta_archivo,
      datos.tipo_archivo,
      datos.categoria ?? null,
      datos.archivo ?? null,
      datos.tamano_bytes ?? null,
      datos.subido_por_usuario_id ?? null,
    ],
  )
  return r.insertId
}

export async function actualizarRuta(id, ruta) {
  await pool.query('UPDATE evidencias_avance SET ruta_archivo = ? WHERE id = ?', [ruta, id])
}

const CAMPOS = `e.id, e.seguimiento_id, e.nombre_archivo, e.ruta_archivo, e.tipo_archivo,
                e.categoria, e.tamano_bytes, e.subido_en`

// Autor de la evidencia; las anteriores a esa columna caen en quien registró el corte.
const AUTOR = 'JOIN usuarios u ON u.id = COALESCE(e.subido_por_usuario_id, s.registrado_por_usuario_id)'

export async function listarPorActividad(actividadId) {
  const [rows] = await pool.query(
    `SELECT ${CAMPOS}, s.fecha_registro, s.porcentaje_nuevo, u.username AS subido_por
       FROM evidencias_avance e
       JOIN seguimiento_avance s ON s.id = e.seguimiento_id
       ${AUTOR}
      WHERE s.actividad_id = ? AND e.activo = 1
      ORDER BY e.subido_en DESC, e.id DESC`,
    [actividadId],
  )
  return rows
}

/** Evidencias más recientes de los proyectos del alcance (pestaña del dashboard). */
export async function recientes(limite = 6, alcance = null) {
  const condiciones = ['e.activo = 1']
  const params = []
  if (alcance && !alcance.total) {
    condiciones.push(`(p.responsable_id = ? OR EXISTS (
      SELECT 1 FROM asignaciones_personal ap
       WHERE ap.proyecto_id = p.id AND ap.trabajador_id = ? AND ap.estado = 'ACTIVO'))`)
    params.push(alcance.trabajadorId ?? 0, alcance.trabajadorId ?? 0)
  }
  const [rows] = await pool.query(
    `SELECT ${CAMPOS}, s.fecha_registro, s.porcentaje_nuevo,
            a.nombre AS actividad_nombre, p.nombre AS proyecto_nombre, p.id AS proyecto_id,
            u.username AS subido_por
       FROM evidencias_avance e
       JOIN seguimiento_avance s ON s.id = e.seguimiento_id
       JOIN actividades a ON a.id = s.actividad_id
       JOIN etapas_proyecto ep ON ep.id = a.etapa_id
       JOIN proyectos p ON p.id = ep.proyecto_id
       ${AUTOR}
      WHERE ${condiciones.join(' AND ')}
      ORDER BY e.subido_en DESC, e.id DESC
      LIMIT ?`,
    [...params, Number(limite)],
  )
  return rows
}

export async function obtener(id) {
  const [rows] = await pool.query(
    `SELECT e.id, e.nombre_archivo, e.tipo_archivo, e.archivo, e.tamano_bytes,
            s.actividad_id, ep.proyecto_id
       FROM evidencias_avance e
       JOIN seguimiento_avance s ON s.id = e.seguimiento_id
       JOIN actividades a ON a.id = s.actividad_id
       JOIN etapas_proyecto ep ON ep.id = a.etapa_id
      WHERE e.id = ? AND e.activo = 1
      LIMIT 1`,
    [id],
  )
  return rows[0] ?? null
}

/** HU-18: baja lógica; la fila se conserva con la fecha y el usuario de la baja. */
export async function eliminar(id, usuarioId = null) {
  const [r] = await pool.query(
    `UPDATE evidencias_avance SET activo = 0, fecha_baja = NOW(), baja_por_usuario_id = ?
      WHERE id = ? AND activo = 1`,
    [usuarioId, id],
  )
  return r.affectedRows
}
