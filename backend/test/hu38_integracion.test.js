/**
 * HU-38: la guarda de operaciones y las transiciones de estado vistas por HTTP.
 *
 * Usa las rutas, servicios y repositorios reales; solo se reemplazan el pool de
 * MySQL (por un doble que registra el SQL) y la autenticación.
 *
 * Uso: `npm test` (dentro de backend/).
 */
import { test, describe, before, after, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'

const estado = {}

async function query(sql, params = []) {
  estado.sql.push(sql)
  if (/roles_permisos/.test(sql)) {
    const [rol, nombres] = params
    const negado = rol === 'MAESTRO_OBRA' && [].concat(nombres).includes('proyectos.cambiar_estado')
    return [negado ? [] : [{ ok: 1 }]]
  }
  if (/FROM proyectos WHERE id = \? LIMIT 1/.test(sql)) {
    const cambiado = /FOR UPDATE/.test(sql) ? estado.alBloquear : null
    return [[{ ...estado.proyecto, ...cambiado }]]
  }
  if (/detalles_salida_materiales[\s\S]*AS ordenes_compra/.test(sql)) {
    if (estado.fallaCostos) throw new Error('fallo al consolidar')
    return [[{ materiales: 10, servicios: 0, ordenes_compra: 0 }]]
  }
  if (/COUNT\(\*\) AS total\s+FROM prestamos_herramientas/.test(sql)) return [[{ total: 0 }]]
  if (/AS materiales,[\s\S]*AS herramientas/.test(sql)) return [[{ materiales: 0, herramientas: 0 }]]
  if (/^\s*(INSERT|UPDATE)/.test(sql)) return [{ insertId: 1, affectedRows: 1 }]
  return [[{ ...estado.fila }]]
}

const conexion = {
  query,
  execute: query,
  beginTransaction: async () => estado.transaccion.push('begin'),
  commit: async () => estado.transaccion.push('commit'),
  rollback: async () => estado.transaccion.push('rollback'),
  release: () => {},
}

mock.module('../src/db/pool.js', {
  namedExports: { pool: { query, execute: query, getConnection: async () => conexion } },
})
mock.module('../src/middleware/auth.js', {
  namedExports: {
    requireAuth: (req, _res, next) => {
      req.user = { id: 1, rol: req.headers['x-rol'] ?? 'ADMINISTRADOR' }
      next()
    },
    requireRole: () => (_req, _res, next) => next(),
  },
})

const RUTAS = {
  asignaciones: 'asignaciones',
  'solicitudes-materiales': 'solicitudesMateriales',
  'solicitudes-herramientas': 'solicitudesHerramientas',
  'prestamos-herramientas': 'prestamosHerramientas',
  'servicios-externos': 'serviciosExternos',
  'consumos-materiales': 'consumosMateriales',
  proyectos: 'proyectos',
}
const { errorHandler } = await import('../src/middleware/errorHandler.js')
const app = express()
app.use(express.json())
for (const [ruta, archivo] of Object.entries(RUTAS)) {
  app.use(`/${ruta}`, (await import(`../src/routes/${archivo}.js`)).default)
}
app.use(errorHandler)

let servidor
let base
before(async () => {
  await new Promise((ok) => {
    servidor = app.listen(0, ok)
  })
  base = `http://127.0.0.1:${servidor.address().port}`
})
after(() => servidor.close())

beforeEach(() => {
  Object.assign(estado, {
    proyecto: {
      id: 4,
      codigo: 'PR-04',
      nombre: 'Torre Norte',
      estado: 'PAUSADO',
      activo: 1,
      porcentaje_avance_total: '100.00',
      presupuesto_inicial: '1000.00',
    },
    fila: { id: 1, proyecto_id: 4, actividad_id: 2, activo: 1, estado: 'ACTIVO', autorizacion_estado: 'PENDIENTE' },
    alBloquear: null,
    fallaCostos: false,
    sql: [],
    transaccion: [],
  })
})

async function pedir(metodo, ruta, cuerpo, rol) {
  const r = await fetch(base + ruta, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(rol ? { 'x-rol': rol } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  return { status: r.status, body: await r.json() }
}

const escrituras = () => estado.sql.filter((s) => /^\s*(INSERT INTO|UPDATE) (?!bitacora)/.test(s))

describe('un proyecto congelado no admite operaciones nuevas', () => {
  const casos = [
    ['asignación', 'POST', '/asignaciones', { proyecto_id: 4 }],
    ['extensión', 'POST', '/asignaciones/1/extender', {}],
    ['solicitud de materiales', 'POST', '/solicitudes-materiales', { proyecto_id: 4 }],
    ['despacho', 'PATCH', '/solicitudes-materiales/1/despachar', { almacen_origen_id: 1, entregado_a_trabajador_id: 1 }],
    ['solicitud de herramienta', 'POST', '/solicitudes-herramientas', { proyecto_id: 4 }],
    ['atención de herramienta', 'PATCH', '/solicitudes-herramientas/1/atender', {}, { estado: 'APROBADA' }],
    ['préstamo', 'POST', '/prestamos-herramientas', { solicitud_id: 1 }, { estado: 'APROBADA' }],
    ['reemplazo', 'POST', '/prestamos-herramientas/1/reemplazo', { novedad: 'Motor dañado', herramienta_reemplazo_id: 2 }],
    ['servicio externo', 'POST', '/servicios-externos', { proyecto_id: 4 }],
    ['autorización de servicio', 'PATCH', '/servicios-externos/1/autorizar', {}],
    ['reajuste de servicio', 'PATCH', '/servicios-externos/1/valor', { valor_contratado: 1 }],
    ['consumo', 'POST', '/consumos-materiales', { actividad_id: 2 }],
  ]
  for (const [nombre, metodo, ruta, cuerpo, fila] of casos) {
    test(`${nombre}: 409 con el estado y sin escribir`, async () => {
      Object.assign(estado.fila, fila)
      const r = await pedir(metodo, ruta, cuerpo)
      assert.equal(r.status, 409, JSON.stringify(r.body))
      assert.match(r.body.error, /congelado/)
      assert.deepEqual(escrituras(), [])
    })
  }

  test('la consulta sigue permitida', async () => {
    const r = await pedir('GET', '/asignaciones?proyecto_id=4')
    assert.equal(r.status, 200, JSON.stringify(r.body))
  })

  test('un proyecto_id no numérico lo rechaza la validación con 400', async () => {
    const r = await pedir('POST', '/asignaciones', { proyecto_id: 'abc', trabajador_id: 1, fecha_inicio: '2026-01-01' })
    assert.equal(r.status, 400, JSON.stringify(r.body))
  })
})

describe('transiciones por HTTP', () => {
  const motivo = { motivo: 'Cierre de la obra' }

  test('el maestro de obra no puede finalizar', async () => {
    const r = await pedir('PATCH', '/proyectos/4/finalizar', motivo, 'MAESTRO_OBRA')
    assert.equal(r.status, 403)
    assert.deepEqual(escrituras(), [])
  })

  test('si el estado cambió antes de tomar el bloqueo, no se reabre un finalizado', async () => {
    estado.proyecto.estado = 'EN_EJECUCION'
    estado.alBloquear = { estado: 'FINALIZADO' }
    const r = await pedir('PATCH', '/proyectos/4/congelar', motivo)
    assert.equal(r.status, 409, JSON.stringify(r.body))
    assert.deepEqual(escrituras(), [])
    assert.deepEqual(estado.transaccion, ['begin', 'rollback'])
  })

  test('finalizar cancela las asignaciones futuras antes de cerrar las iniciadas', async () => {
    const r = await pedir('PATCH', '/proyectos/4/finalizar', motivo)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    const [futuras, iniciadas] = estado.sql.filter((s) => /UPDATE asignaciones_personal/.test(s))
    assert.match(futuras, /'CANCELADO'[\s\S]*fecha_inicio > \?/)
    assert.match(iniciadas, /'FINALIZADO', fecha_fin_real = \?/)
    assert.equal(r.body.cierre.asignaciones_cerradas, 1)
    assert.equal(r.body.cierre.asignaciones_canceladas, 1)
    assert.deepEqual(estado.transaccion, ['begin', 'commit'])
  })

  test('si falla la consolidación no cambia nada', async () => {
    estado.fallaCostos = true
    const r = await pedir('PATCH', '/proyectos/4/finalizar', motivo)
    assert.equal(r.status, 500)
    assert.deepEqual(escrituras(), [])
    assert.equal(estado.sql.some((s) => /bitacora/.test(s)), false)
    assert.deepEqual(estado.transaccion, ['begin', 'rollback'])
  })
})
