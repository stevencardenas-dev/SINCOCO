import { pool } from '../db/pool.js'

/** Repositorio de `ordenes_compra` y sus detalles (flujo de pedidos que alimenta HU-19 y HU-41). */

const SELECT = `SELECT o.id, o.codigo, o.proveedor_id, p.razon_social AS proveedor, o.proyecto_id, pr.nombre AS proyecto,
                       o.solicitado_por_usuario_id, us.username AS solicitado_por, o.aprobado_por_usuario_id,
                       ua.username AS aprobado_por, o.fecha_emision, o.fecha_entrega_estimada,
                       o.monto_subtotal, o.monto_impuestos, o.monto_total, o.estado, o.observaciones, o.motivo_devolucion, o.activo
                  FROM ordenes_compra o
                  JOIN proveedores p ON p.id = o.proveedor_id
                  JOIN proyectos pr ON pr.id = o.proyecto_id
                  LEFT JOIN usuarios us ON us.id = o.solicitado_por_usuario_id
                  LEFT JOIN usuarios ua ON ua.id = o.aprobado_por_usuario_id`

const DETALLES = `SELECT d.id, d.orden_compra_id, d.material_id, m.codigo AS material_codigo, m.descripcion AS material,
                         m.unidad_medida, d.cantidad_pedida, d.cantidad_recibida, d.precio_unitario, d.subtotal
                    FROM detalles_orden_compra d JOIN materiales m ON m.id = d.material_id`

export async function listar() {
  const [rows] = await pool.query(`${SELECT} WHERE o.activo = 1 ORDER BY o.fecha_emision DESC, o.id DESC`)
  if (rows.length === 0) return rows
  const [det] = await pool.query(`${DETALLES} WHERE d.orden_compra_id IN (?) ORDER BY d.id`, [rows.map((r) => r.id)])
  return rows.map((r) => ({ ...r, detalles: det.filter((d) => d.orden_compra_id === r.id) }))
}

export async function findById(id) {
  const [rows] = await pool.query(`${SELECT} WHERE o.id = ? LIMIT 1`, [id])
  if (!rows[0]) return null
  const [detalles] = await pool.query(`${DETALLES} WHERE d.orden_compra_id = ? ORDER BY d.id`, [id])
  return { ...rows[0], detalles }
}

/** Listas del formulario: solo identificador y nombre de lo activo, sin abrir los catálogos completos. */
export async function opciones() {
  const [proveedores] = await pool.query('SELECT id, razon_social FROM proveedores WHERE activo = 1 ORDER BY razon_social')
  const [proyectos] = await pool.query('SELECT id, codigo, nombre FROM proyectos WHERE activo = 1 ORDER BY codigo')
  const [materiales] = await pool.query('SELECT id, codigo, descripcion FROM materiales WHERE activo = 1 ORDER BY codigo')
  return { proveedores, proyectos, materiales }
}

async function insertarLineas(conn, ordenId, detalles) {
  for (const d of detalles) {
    await conn.query(
      `INSERT INTO detalles_orden_compra (orden_compra_id, material_id, cantidad_pedida, precio_unitario, subtotal)
       VALUES (?, ?, ?, ?, ?)`,
      [ordenId, d.material_id, d.cantidad, d.precio_unitario, Math.round(d.cantidad * d.precio_unitario * 100) / 100],
    )
  }
}

/** Crea la orden con sus líneas en una transacción; `validar` revisa proveedor, proyecto y materiales leídos dentro. */
export async function crear({ proveedorId, proyectoId, usuarioId, estado, fechaEntrega, impuestos, observaciones, detalles, validar }) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [[proveedor]] = await conn.query('SELECT id, activo FROM proveedores WHERE id = ?', [proveedorId])
    const [[proyecto]] = await conn.query('SELECT id, activo, estado FROM proyectos WHERE id = ?', [proyectoId])
    const [materiales] = await conn.query('SELECT id, activo FROM materiales WHERE id IN (?)', [detalles.map((d) => d.material_id)])
    validar({ proveedor, proyecto, materiales })
    const subtotal = detalles.reduce((s, d) => s + Math.round(d.cantidad * d.precio_unitario * 100) / 100, 0)
    const [ins] = await conn.query(
      `INSERT INTO ordenes_compra (codigo, proveedor_id, proyecto_id, solicitado_por_usuario_id, fecha_entrega_estimada,
                                   monto_subtotal, monto_impuestos, monto_total, estado, observaciones)
       VALUES (CONCAT('OC-TMP-', UUID_SHORT()), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [proveedorId, proyectoId, usuarioId, fechaEntrega, subtotal, impuestos, subtotal + impuestos, estado, observaciones],
    )
    await conn.query(`UPDATE ordenes_compra SET codigo = CONCAT('OC-', LPAD(id, 5, '0')) WHERE id = ?`, [ins.insertId])
    await insertarLineas(conn, ins.insertId, detalles)
    await conn.commit()
    return ins.insertId
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}

/**
 * Reemplaza los datos y las líneas de una orden que sigue en BORRADOR (nunca se
 * aprobó, así que no tiene recepciones). Devuelve false si ya cambió de estado.
 */
export async function editar(id, { proveedorId, proyectoId, estado, fechaEntrega, impuestos, observaciones, detalles, validar }) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [[orden]] = await conn.query('SELECT estado FROM ordenes_compra WHERE id = ? FOR UPDATE', [id])
    if (orden?.estado !== 'BORRADOR') {
      await conn.rollback()
      return false
    }
    const [[proveedor]] = await conn.query('SELECT id, activo FROM proveedores WHERE id = ?', [proveedorId])
    const [[proyecto]] = await conn.query('SELECT id, activo, estado FROM proyectos WHERE id = ?', [proyectoId])
    const [materiales] = await conn.query('SELECT id, activo FROM materiales WHERE id IN (?)', [detalles.map((d) => d.material_id)])
    validar({ proveedor, proyecto, materiales })
    const subtotal = detalles.reduce((s, d) => s + Math.round(d.cantidad * d.precio_unitario * 100) / 100, 0)
    await conn.query(
      `UPDATE ordenes_compra
          SET proveedor_id = ?, proyecto_id = ?, fecha_entrega_estimada = ?, monto_subtotal = ?,
              monto_impuestos = ?, monto_total = ?, estado = ?, observaciones = ?,
              motivo_devolucion = IF(? = 'BORRADOR', motivo_devolucion, NULL)
        WHERE id = ?`,
      [proveedorId, proyectoId, fechaEntrega, subtotal, impuestos, subtotal + impuestos, estado, observaciones, estado, id],
    )
    await conn.query('DELETE FROM detalles_orden_compra WHERE orden_compra_id = ?', [id])
    await insertarLineas(conn, id, detalles)
    await conn.commit()
    return true
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}

/** Cambia el estado solo si sigue en `desde` (evita carreras entre dos usuarios). Devuelve true si cambió. */
export async function cambiarEstado(id, desde, hacia, { aprobadoPor = null, usuarioId = null, motivo = null } = {}) {
  const [r] = await pool.query(
    `UPDATE ordenes_compra
        SET estado = ?, aprobado_por_usuario_id = COALESCE(?, aprobado_por_usuario_id),
            baja_por_usuario_id = IF(? = 'CANCELADA', ?, baja_por_usuario_id),
            fecha_baja = IF(? = 'CANCELADA', NOW(), fecha_baja),
            motivo_devolucion = CASE ? WHEN 'BORRADOR' THEN ? WHEN 'PENDIENTE_APROBACION' THEN NULL ELSE motivo_devolucion END
      WHERE id = ? AND estado IN (?)`,
    [hacia, aprobadoPor, hacia, usuarioId, hacia, hacia, motivo, id, desde],
  )
  return r.affectedRows === 1
}
