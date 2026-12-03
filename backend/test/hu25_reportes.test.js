/**
 * HU-25: reportes filtrados y exportables (pruebas unitarias).
 */
import { test, describe, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'

const filas = {
  COSTOS: [
    { fecha: '2026-11-10', proyecto_codigo: 'SEED-P01', proyecto: 'Los Álamos', detalle: 'Costo real · desviación -4.92%', cantidad: 1, monto: '950.75' },
  ],
  MATERIALES: [],
  DEVOLUCIONES: [],
  SERVICIOS: [
    { fecha: '2026-11-05', proyecto_codigo: 'SEED-P02', proyecto: 'Plaza Norte', detalle: 'Flete · FINALIZADO', cantidad: 1, monto: 1200000 },
  ],
  PERSONAL: [],
}
const llamadas = []

mock.module('../src/repositories/reporteRepository.js', {
  namedExports: {
    proyectosParaFiltro: async () => [{ id: 1, codigo: 'SEED-P01', nombre: 'Los Álamos' }],
    recursos: async () => [{ id: 7, nombre: 'CEM-01 · Cemento gris' }],
    herramientas: async (f) => (llamadas.push(['HERRAMIENTAS', f]), []),
    materiales: async (f) => (llamadas.push(['MATERIALES', f]), filas.MATERIALES),
    devoluciones: async (f) => (llamadas.push(['DEVOLUCIONES', f]), filas.DEVOLUCIONES),
    servicios: async (f) => (llamadas.push(['SERVICIOS', f]), filas.SERVICIOS),
    personal: async (f) => (llamadas.push(['PERSONAL', f]), filas.PERSONAL),
    costos: async (f) => (llamadas.push(['COSTOS', f]), filas.COSTOS),
  },
})

const { generar, normalizarFiltros, aCsv, aHtml, exportar } = await import('../src/services/reporteService.js')

beforeEach(() => {
  llamadas.length = 0
})

describe('filtros', () => {
  test('el tipo por defecto es el costo consolidado', () => {
    assert.equal(normalizarFiltros({}).tipo, 'COSTOS')
  })

  test('rechaza un tipo desconocido', () => {
    assert.throws(() => normalizarFiltros({ tipo: 'OTRO' }), (e) => e.statusCode === 400)
  })

  test('las fechas deben ir en AAAA-MM-DD y en orden', () => {
    assert.throws(() => normalizarFiltros({ desde: '10/11/2026' }), (e) => e.statusCode === 400 && e.message.includes('AAAA-MM-DD'))
    assert.throws(() => normalizarFiltros({ desde: '2026-11-20', hasta: '2026-11-10' }), (e) => e.statusCode === 400)
  })

  test('rechaza un proyecto inválido', () => {
    assert.throws(() => normalizarFiltros({ proyecto_id: 'abc' }), (e) => e.statusCode === 400)
  })
})

describe('generar', () => {
  test('consulta el tipo pedido y resume los totales', async () => {
    const r = await generar({ tipo: 'costos' })
    assert.equal(r.filtros.tipo, 'COSTOS')
    assert.equal(r.totales.filas, 1)
    assert.equal(r.totales.monto, 950.75)
    assert.equal(r.filas[0].monto, 950.75)
    assert.equal(llamadas[0][0], 'COSTOS')
  })

  test('pasa los filtros al repositorio', async () => {
    await generar({ tipo: 'SERVICIOS', desde: '2026-11-01', hasta: '2026-11-30', proyecto_id: '2' })
    assert.deepEqual(llamadas[0][1], { tipo: 'SERVICIOS', desde: '2026-11-01', hasta: '2026-11-30', proyecto_id: 2 })
  })

  test('sin datos los totales quedan en cero', async () => {
    const r = await generar({ tipo: 'MATERIALES' })
    assert.deepEqual(r.totales, { filas: 0, cantidad: 0, monto: 0 })
  })

  test('materiales descuenta del costo total las devoluciones aptas', async () => {
    filas.MATERIALES = [
      { proyecto_codigo: 'SEED-P01', proyecto: 'Los Álamos', monto: '1753000', recurso: 2 },
      { proyecto_codigo: 'SEED-P02', proyecto: 'Plaza Norte', monto: '100000', recurso: 2 },
    ]
    filas.DEVOLUCIONES = [{ proyecto_codigo: 'SEED-P01', monto: '500000' }]
    const r = await generar({ tipo: 'MATERIALES' })
    const valor = (etiqueta) => r.resumen.find((x) => x.etiqueta === etiqueta).valor
    assert.equal(valor('Costo total despachado'), 1853000)
    assert.equal(valor('Devoluciones aptas (se descuentan)'), 500000)
    assert.equal(valor('Costo neto de materiales'), 1353000)
    assert.ok(llamadas.some(([tipo]) => tipo === 'DEVOLUCIONES'))
    filas.MATERIALES = []
    filas.DEVOLUCIONES = []
  })
})

describe('exportación', () => {
  test('el CSV lleva encabezado con filtros y totales', async () => {
    const r = await generar({ tipo: 'COSTOS', desde: '2026-11-01', hasta: '2026-11-30' })
    const csv = aCsv(r)
    assert.match(csv, /Reporte: Costo consolidado/)
    assert.match(csv, /Desde: 2026-11-01 · Hasta: 2026-11-30/)
    assert.match(csv, /"Presupuesto";"Materiales";"Servicios";"Órdenes de compra";"Costo real"/)
    assert.match(csv, /"950,75"/)
    assert.match(csv, /Total filas: 1/)
  })

  test('el HTML es imprimible y repite los filtros y la fecha', async () => {
    const r = await generar({ tipo: 'SERVICIOS' })
    const html = aHtml(r)
    assert.match(html, /SINCOCO · Reporte de Servicios externos/)
    assert.match(html, /Generado:/)
    assert.match(html, /Plaza Norte/)
    assert.match(html, /@media print/)
  })

  test('exportar csv devuelve nombre, tipo y BOM para Excel', async () => {
    const r = await exportar({ tipo: 'COSTOS' }, 'csv')
    assert.match(r.nombre, /^reporte-costos-\d{4}-\d{2}-\d{2}\.csv$/)
    assert.match(r.tipo, /text\/csv/)
    assert.equal(r.contenido.charCodeAt(0), 0xfeff)
  })

  test('exportar html no lleva BOM y declara utf-8', async () => {
    const r = await exportar({ tipo: 'SERVICIOS' }, 'html')
    assert.match(r.nombre, /\.html$/)
    assert.match(r.tipo, /text\/html/)
    assert.match(r.contenido, /<!doctype html>/)
  })
})

describe('filtro propio y encabezado', () => {
  test('el filtro del recurso llega al repositorio y su nombre al encabezado', async () => {
    const r = await generar({ tipo: 'MATERIALES', proyecto_id: '1', recurso_id: '7' })
    assert.equal(llamadas[0][1].recurso_id, 7)
    for (const salida of [aCsv(r), aHtml(r)]) {
      assert.match(salida, /Proyecto: SEED-P01 · Los Álamos/)
      assert.match(salida, /Material: CEM-01 · Cemento gris/)
    }
  })

  test('herramientas es un tipo válido y costos ignora el filtro de recurso', async () => {
    await generar({ tipo: 'HERRAMIENTAS' })
    assert.equal(llamadas[0][0], 'HERRAMIENTAS')
    assert.equal(normalizarFiltros({ tipo: 'COSTOS', recurso_id: '7' }).recurso_id, undefined)
  })

  test('el CSV neutraliza fórmulas y la vista previa no imprime sola', async () => {
    filas.PERSONAL = [{ proyecto_codigo: 'P', proyecto: '=1+1', trabajador: '<b>x</b>' }]
    const r = await generar({ tipo: 'PERSONAL' })
    assert.match(aCsv(r), /"'=1\+1"/)
    const html = aHtml(r, { imprimir: false })
    assert.doesNotMatch(html, /<script>|<b>x<\/b>/)
    filas.PERSONAL = []
  })
})
