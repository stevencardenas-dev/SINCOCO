/**
 * HU-06: historial de asignaciones de un trabajador (pruebas unitarias).
 *
 * Corren sin MySQL: el repositorio de asignaciones y el de trabajadores se
 * reemplazan por dobles en memoria, de modo que se prueban las reglas del
 * service y la generación del documento.
 *
 * Uso: `npm test` (dentro de backend/).
 */
import { test, describe, beforeEach, mock } from 'node:test'
import assert from 'node:assert/strict'

const estado = { trabajador: null, asignaciones: [], ultimaConsulta: null }

mock.module('../src/repositories/asignacionRepository.js', {
  namedExports: {
    historialTrabajador: async (trabajadorId, opciones = {}) => {
      estado.ultimaConsulta = { trabajadorId, ...opciones }
      return estado.asignaciones
    },
  },
})

mock.module('../src/repositories/trabajadorRepository.js', {
  namedExports: {
    findById: async (id) =>
      estado.trabajador && Number(estado.trabajador.id) === Number(id) ? { ...estado.trabajador } : null,
  },
})

const { historialDeTrabajador } = await import('../src/services/historialAsignacionService.js')
const { pdfHistorial } = await import('../src/services/historialAsignacionPdf.js')

const trabajador = {
  id: 7,
  nombres: 'Ana',
  apellidos: 'Rojas',
  tipo_documento: 'CC',
  numero_documento: '1090123',
  cargo: 'Maestro de obra',
}

const asignacion = {
  id: 1,
  proyecto_nombre: 'Torre Norte',
  proyecto_codigo: 'PR-01',
  proyecto_activo: 1,
  actividad_nombre: 'Cimentación',
  rol_en_proyecto: 'Maestro',
  fecha_inicio: '2026-02-01',
  fecha_fin_programada: '2026-03-01',
  fecha_fin_real: '2026-03-04',
  estado: 'FINALIZADO',
}

beforeEach(() => {
  estado.trabajador = { ...trabajador }
  estado.asignaciones = [{ ...asignacion }]
  estado.ultimaConsulta = null
})

describe('historialDeTrabajador', () => {
  test('devuelve el trabajador, sus asignaciones y los filtros aplicados', async () => {
    const r = await historialDeTrabajador(7)

    assert.equal(r.total, 1)
    assert.equal(r.trabajador.id, 7)
    assert.equal(r.trabajador.numero_documento, '1090123')
    assert.equal(r.asignaciones[0].proyecto_nombre, 'Torre Norte')
    assert.deepEqual(r.filtros, { incluir_inactivos: false })
  })

  test('por omisión excluye los proyectos dados de baja', async () => {
    await historialDeTrabajador(7)
    assert.equal(estado.ultimaConsulta.incluirInactivos, false)
  })

  test('el filtro incluir_inactivos llega al repositorio', async () => {
    const r = await historialDeTrabajador(7, { incluirInactivos: true })
    assert.equal(estado.ultimaConsulta.incluirInactivos, true)
    assert.deepEqual(r.filtros, { incluir_inactivos: true })
  })

  test('un trabajador inexistente responde 404', async () => {
    await assert.rejects(() => historialDeTrabajador(99), (err) => err.statusCode === 404)
  })

  test('un identificador inválido responde 400', async () => {
    await assert.rejects(() => historialDeTrabajador('abc'), (err) => err.statusCode === 400)
    await assert.rejects(() => historialDeTrabajador(0), (err) => err.statusCode === 400)
  })

  test('un trabajador sin asignaciones devuelve la lista vacía', async () => {
    estado.asignaciones = []
    const r = await historialDeTrabajador(7)
    assert.deepEqual(r.asignaciones, [])
    assert.equal(r.total, 0)
  })
})

/** Texto de un PDF sin comprimir: pdfkit escribe cada cadena como hexadecimal en el contenido de la página. */
const textoDe = (buffer) =>
  (buffer.toString('latin1').match(/<([0-9a-f]{2,})>/g) ?? [])
    .map((h) => Buffer.from(h.slice(1, -1), 'hex').toString('latin1'))
    .join('')

const generar = (historial, opciones = {}) =>
  pdfHistorial(historial, { generadoEn: new Date('2026-11-19T15:30:00Z'), comprimir: false, ...opciones })

describe('pdfHistorial', () => {
  test('es un PDF real con el nombre del trabajador, los filtros y la fecha de generación', async () => {
    const historial = await historialDeTrabajador(7)
    const { nombreArchivo, buffer } = await generar(historial)
    const texto = textoDe(buffer)

    assert.equal(nombreArchivo, 'historial-asignaciones-1090123.pdf')
    assert.equal(buffer.subarray(0, 5).toString(), '%PDF-')
    assert.match(texto, /Historial de Asignaciones del Trabajador/)
    assert.match(texto, /Ana Rojas/)
    assert.match(texto, /Torre Norte/)
    assert.match(texto, /Cimentación/)
    assert.match(texto, /Finalizado/)
    assert.match(texto, /01\/02\/2026/)
    assert.match(texto, /proyectos dados de baja excluidos/)
    assert.match(texto, /Generado:/)
    assert.match(texto, /Página 1 de 1/)
  })

  test('marca los proyectos dados de baja cuando se incluyen', async () => {
    estado.asignaciones = [{ ...asignacion, proyecto_activo: 0 }]
    const historial = await historialDeTrabajador(7, { incluirInactivos: true })
    const texto = textoDe((await generar(historial)).buffer)

    assert.match(texto, /\(dado de baja\)/)
    assert.match(texto, /proyectos dados de baja INCLUIDOS/)
  })

  test('un trabajador sin asignaciones lleva un mensaje claro en lugar de la tabla', async () => {
    estado.asignaciones = []
    const sin = textoDe((await generar(await historialDeTrabajador(7))).buffer)
    assert.match(sin, /no registra asignaciones/)
    assert.match(sin, /Incluir proyectos dados de baja/)
    assert.doesNotMatch(sin, /FIN PROGRAMADO/)

    const con = textoDe((await generar(await historialDeTrabajador(7, { incluirInactivos: true }))).buffer)
    assert.match(con, /ni siquiera en proyectos dados de baja/)
  })

  test('con muchas asignaciones pagina, repite la cabecera y numera cada página', async () => {
    estado.asignaciones = Array.from({ length: 60 }, (_, i) => ({ ...asignacion, id: i + 1, proyecto_nombre: `Proyecto ${i + 1}` }))
    const { buffer } = await generar(await historialDeTrabajador(7))
    const texto = textoDe(buffer)
    const paginas = (buffer.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length

    assert.ok(paginas > 1)
    assert.match(texto, new RegExp(`Página ${paginas} de ${paginas}`))
    assert.equal((texto.match(/FIN PROGRAMADO/g) ?? []).length, paginas)
    assert.match(texto, /Proyecto 60/)
  })

  test('los datos con caracteres especiales no rompen el documento', async () => {
    const historial = await historialDeTrabajador(7)
    historial.trabajador.nombres = '<b>Ana</b> (Ñ) \\ )'
    const { buffer } = await generar(historial)
    assert.equal(buffer.subarray(0, 5).toString(), '%PDF-')
    assert.ok(buffer.length > 1000)
  })

  test('comprimido (el modo real) sigue siendo un PDF válido', async () => {
    const { buffer } = await pdfHistorial(await historialDeTrabajador(7))
    assert.equal(buffer.subarray(0, 5).toString(), '%PDF-')
    assert.equal(buffer.subarray(-6).toString().trim(), '%%EOF')
  })
})
