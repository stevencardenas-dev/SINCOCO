/** Flujo de pedidos (órdenes de compra): validación y transiciones de estado, sin MySQL. */
import { test, describe, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'

const st = { ctx: null, orden: null, bitacora: [], carrera: false }
mock.module('../src/repositories/ordenCompraRepository.js', {
  namedExports: {
    listar: async () => [],
    findById: async () => (st.orden ? { ...st.orden, detalles: [] } : null),
    crear: async (d) => { d.validar(st.ctx); st.orden = { id: 1, codigo: 'OC-00001', estado: d.estado, monto_total: 0 }; return 1 },
    cambiarEstado: async (id, desde, hacia) => {
      if (st.carrera || !desde.includes(st.orden.estado)) return false
      st.orden.estado = hacia
      return true
    },
  },
})
mock.module('../src/db/bitacora.js', { namedExports: { registrar: async (e) => { st.bitacora.push(e) } } })
const { crearOrden, cambiarEstadoOrden } = await import('../src/services/ordenCompraService.js')

const ctx = { usuarioId: 3, ip: '::1' }
const cuerpo = (x = {}) => ({ proveedor_id: 2, proyecto_id: 5, detalles: [{ material_id: 10, cantidad: 4, precio_unitario: 2500 }], ...x })
const codigo = async (p) => { try { await p; return 200 } catch (e) { return e.statusCode } }

beforeEach(() => {
  st.ctx = { proveedor: { id: 2, activo: 1 }, proyecto: { id: 5, activo: 1 }, materiales: [{ id: 10, activo: 1 }] }
  st.orden = null; st.bitacora = []; st.carrera = false
})

describe('órdenes de compra', () => {
  test('crea en BORRADOR, o PENDIENTE_APROBACION si se envía de una vez, y deja bitácora', async () => {
    assert.equal((await crearOrden(cuerpo(), ctx)).estado, 'BORRADOR')
    assert.equal((await crearOrden(cuerpo({ enviar_aprobacion: true }), ctx)).estado, 'PENDIENTE_APROBACION')
    assert.equal(st.bitacora.length, 2)
  })
  test('rechaza proveedor inactivo, sin líneas, material repetido y cantidades no positivas', async () => {
    st.ctx.proveedor.activo = 0
    assert.equal(await codigo(crearOrden(cuerpo(), ctx)), 404)
    assert.equal(await codigo(crearOrden(cuerpo({ detalles: [] }), ctx)), 400)
    assert.equal(await codigo(crearOrden(cuerpo({ detalles: [{ material_id: 10, cantidad: 1, precio_unitario: 1 }, { material_id: 10, cantidad: 2, precio_unitario: 1 }] }), ctx)), 400)
    assert.equal(await codigo(crearOrden(cuerpo({ detalles: [{ material_id: 10, cantidad: 0, precio_unitario: 1 }] }), ctx)), 400)
  })
  test('recorre BORRADOR → PENDIENTE → APROBADA → ENVIADA_PROVEEDOR → CANCELADA', async () => {
    await crearOrden(cuerpo(), ctx)
    for (const [a, e] of [['enviar_aprobacion', 'PENDIENTE_APROBACION'], ['aprobar', 'APROBADA'], ['enviar_proveedor', 'ENVIADA_PROVEEDOR'], ['cancelar', 'CANCELADA']]) {
      assert.equal((await cambiarEstadoOrden(1, a, ctx)).estado, e)
    }
  })
  test('transición fuera de orden o en carrera da 409; acción desconocida 400', async () => {
    await crearOrden(cuerpo(), ctx)
    assert.equal(await codigo(cambiarEstadoOrden(1, 'aprobar', ctx)), 409)
    assert.equal(await codigo(cambiarEstadoOrden(1, 'volar', ctx)), 400)
    st.carrera = true
    assert.equal(await codigo(cambiarEstadoOrden(1, 'enviar_aprobacion', ctx)), 409)
  })
  test('devolver una orden pendiente la regresa a BORRADOR', async () => {
    await crearOrden(cuerpo({ enviar_aprobacion: true }), ctx)
    assert.equal(await codigo(cambiarEstadoOrden(1, 'rechazar', ctx)), 400)
    assert.equal((await cambiarEstadoOrden(1, 'rechazar', ctx, { motivo: 'Revisar precios' })).estado, 'BORRADOR')
    assert.equal(st.bitacora.at(-1).detalles.motivo, 'Revisar precios')
  })
})
