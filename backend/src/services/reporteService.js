import * as repo from '../repositories/reporteRepository.js'
import * as usuarioRepository from '../repositories/usuarioRepository.js'
import { alcanceDeUsuario } from './accesoService.js'
import { AppError } from '../utils/AppError.js'

/**
 * HU-25 · generación y exportación de reportes.
 *
 * Filtra por rango de fechas, proyecto, tipo de recurso y, según el tipo, por
 * material, herramienta, trabajador o proveedor. El mismo reporte alimenta la
 * vista previa, el documento imprimible (PDF), la hoja de Excel y el CSV, y su
 * encabezado repite los filtros aplicados y la fecha de generación.
 */

const col = (clave, titulo, formato = 'texto') => ({ clave, titulo, formato })

const distintos = (filas, clave) => new Set(filas.map((f) => f[clave])).size
const sumar = (filas, clave) => filas.reduce((s, f) => s + Number(f[clave] ?? 0), 0)
const dato = (etiqueta, valor, formato = 'numero') => ({ etiqueta, valor, formato })

/** Definición de cada tipo: columnas, filtro propio, columna de dinero y resumen. */
const DEFINICIONES = {
  MATERIALES: {
    etiqueta: 'Salidas de materiales',
    recurso: 'Material',
    consulta: 'materiales',
    total: 'monto',
    columnas: [
      col('fecha', 'Fecha', 'fecha'), col('actividad', 'Actividad'), col('material', 'Material'), col('unidad', 'Unidad'),
      col('cantidad', 'Cantidad', 'numero'), col('costo_unitario', 'Costo unit.', 'pesos'), col('monto', 'Total', 'pesos'),
      col('almacen', 'Almacén'), col('despacho', 'Despachó'), col('recibio', 'Recibió'),
    ],
    // HU-09: las devoluciones aptas vuelven al almacén y se descuentan del costo de
    // materiales con el mismo criterio de HU-15 (por proyecto y sin quedar en negativo).
    resumen: (f, { devoluciones = [] } = {}) => {
      const despachado = sumar(f, 'monto')
      const devuelto = devoluciones.reduce((s, d) => s + Number(d.monto ?? 0), 0)
      const despachadoPorProyecto = new Map()
      for (const fila of f) {
        despachadoPorProyecto.set(fila.proyecto_codigo, (despachadoPorProyecto.get(fila.proyecto_codigo) ?? 0) + Number(fila.monto ?? 0))
      }
      const devueltoPorProyecto = new Map(devoluciones.map((d) => [d.proyecto_codigo, Number(d.monto ?? 0)]))
      const neto = [...despachadoPorProyecto].reduce(
        (s, [codigo, bruto]) => s + Math.max(bruto - (devueltoPorProyecto.get(codigo) ?? 0), 0),
        0,
      )
      return [
        dato('Costo total despachado', despachado, 'pesos'),
        dato('Devoluciones aptas (se descuentan)', devuelto, 'pesos'),
        dato('Costo neto de materiales', neto, 'pesos'),
        dato('Líneas despachadas', f.length),
        dato('Materiales distintos', distintos(f, 'material')),
      ]
    },
  },
  HERRAMIENTAS: {
    etiqueta: 'Préstamos de herramientas',
    recurso: 'Herramienta',
    consulta: 'herramientas',
    columnas: [
      col('fecha', 'Préstamo', 'fecha'), col('herramienta', 'Herramienta'), col('serial', 'Serial'), col('trabajador', 'Trabajador'),
      col('prevista', 'Devolución prevista', 'fecha'), col('devuelta', 'Devolución real', 'fecha'),
      col('estado_entrega', 'Entrega'), col('estado_devolucion', 'Devuelta'), col('estado', 'Estado'),
    ],
    resumen: (f) => [
      dato('Préstamos', f.length), dato('Devueltos', f.filter((x) => x.devuelta).length),
      dato('Atrasados', f.filter((x) => x.estado === 'ATRASADO').length),
    ],
  },
  PERSONAL: {
    etiqueta: 'Personal asignado',
    recurso: 'Trabajador',
    consulta: 'personal',
    columnas: [
      col('trabajador', 'Trabajador'), col('cargo', 'Cargo'), col('actividad', 'Actividad'), col('rol', 'Rol'),
      col('fecha', 'Inicio', 'fecha'), col('fin_programado', 'Fin programado', 'fecha'), col('fin_real', 'Fin real', 'fecha'), col('estado', 'Estado'),
    ],
    resumen: (f) => [dato('Trabajadores', distintos(f, 'trabajador')), dato('Asignaciones', f.length), dato('Activas', f.filter((x) => x.estado === 'ACTIVO').length)],
  },
  SERVICIOS: {
    etiqueta: 'Servicios externos',
    recurso: 'Proveedor',
    consulta: 'servicios',
    total: 'monto',
    columnas: [
      col('servicio', 'Servicio'), col('proveedor', 'Proveedor'), col('actividad', 'Actividad'), col('fecha', 'Inicio', 'fecha'),
      col('fin', 'Fin', 'fecha'), col('monto', 'Valor', 'pesos'), col('estado', 'Estado'), col('autorizacion', 'Autorización'),
    ],
    resumen: (f) => [dato('Valor contratado', sumar(f, 'monto'), 'pesos'), dato('Servicios', f.length), dato('Proveedores', distintos(f, 'proveedor'))],
  },
  COSTOS: {
    etiqueta: 'Costo consolidado',
    consulta: 'costos',
    total: 'monto',
    columnas: [
      col('fecha', 'Consolidado', 'fecha'), col('presupuesto', 'Presupuesto', 'pesos'), col('materiales', 'Materiales', 'pesos'),
      col('servicios', 'Servicios', 'pesos'), col('ordenes', 'Órdenes de compra', 'pesos'), col('monto', 'Costo real', 'pesos'),
      col('desviacion', 'Desviación %', 'numero'),
    ],
    resumen: (f) => [dato('Costo real total', sumar(f, 'monto'), 'pesos'), dato('Presupuesto total', sumar(f, 'presupuesto'), 'pesos'), dato('Proyectos consolidados', f.length)],
  },
}

export const TIPOS = Object.fromEntries(Object.entries(DEFINICIONES).map(([k, d]) => [k, d.etiqueta]))

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/

const identificador = (valor, campo, mensaje) => {
  if (!valor) return null
  const n = Number(valor)
  if (!Number.isInteger(n) || n <= 0) throw new AppError(mensaje, 400, campo)
  return n
}

export function normalizarFiltros(filtros = {}) {
  const tipo = String(filtros.tipo ?? 'COSTOS').toUpperCase()
  if (!TIPOS[tipo]) {
    throw new AppError(`Tipo de recurso no válido. Use ${Object.keys(TIPOS).join(', ')}`, 400, 'tipo')
  }
  const desde = String(filtros.desde ?? '').trim()
  const hasta = String(filtros.hasta ?? '').trim()
  for (const [campo, valor] of [['desde', desde], ['hasta', hasta]]) {
    if (valor && !ES_FECHA.test(valor)) {
      throw new AppError('Las fechas van en formato AAAA-MM-DD', 400, campo)
    }
  }
  if (desde && hasta && desde > hasta) {
    throw new AppError('La fecha inicial no puede ser posterior a la final', 400, 'desde')
  }
  const normalizados = { tipo, desde, hasta, proyecto_id: identificador(filtros.proyecto_id, 'proyecto_id', 'Proyecto no válido') }
  // El filtro propio solo aplica a los tipos que lo tienen.
  const recursoId = identificador(filtros.recurso_id, 'recurso_id', 'Filtro de recurso no válido')
  if (recursoId && DEFINICIONES[tipo].recurso) normalizados.recurso_id = recursoId
  return normalizados
}

/** HU-16 / HU-39: en costos, panel y reportes el gerente ve solo sus proyectos. */
const alcanceDeReportes = (usuario) =>
  usuario?.id ? alcanceDeUsuario(usuario, { soloPropios: usuario.rol === 'GERENTE' }) : null

export const proyectos = async (usuario = null) => repo.proyectosParaFiltro(await alcanceDeReportes(usuario))

/** Opciones del filtro propio del tipo (materiales, herramientas, trabajadores o proveedores). */
export async function recursos(tipo) {
  const t = normalizarFiltros({ tipo }).tipo
  return { etiqueta: DEFINICIONES[t].recurso ?? null, opciones: DEFINICIONES[t].recurso ? await repo.recursos(t) : [] }
}

const numero = (valor) => (valor === null || valor === undefined || valor === '' ? '' : Number(valor))

/** Filas agrupadas por proyecto, con su subtotal cuando el tipo suma dinero. */
function agrupar(filas, total) {
  const grupos = new Map()
  for (const f of filas) {
    if (!grupos.has(f.proyecto_codigo)) grupos.set(f.proyecto_codigo, { codigo: f.proyecto_codigo, nombre: f.proyecto, filas: [] })
    grupos.get(f.proyecto_codigo).filas.push(f)
  }
  return [...grupos.values()].map((g) => ({ ...g, subtotal: total ? sumar(g.filas, total) : null }))
}

export async function generar(filtrosEntrada = {}, usuario = null) {
  const filtros = normalizarFiltros(filtrosEntrada)
  const definicion = DEFINICIONES[filtros.tipo]
  const alcance = await alcanceDeReportes(usuario)
  const crudas = await repo[definicion.consulta](alcance && !alcance.total ? { ...filtros, alcance } : filtros)
  const numericas = definicion.columnas.filter((c) => c.formato === 'numero' || c.formato === 'pesos').map((c) => c.clave)
  const filas = crudas.map((f) => ({ ...f, ...Object.fromEntries(numericas.map((k) => [k, numero(f[k])])) }))

  const proyecto = filtros.proyecto_id
    ? (await repo.proyectosParaFiltro(alcance)).find((p) => Number(p.id) === filtros.proyecto_id)
    : null
  const elegido = filtros.recurso_id
    ? (await repo.recursos(filtros.tipo)).find((r) => Number(r.id) === filtros.recurso_id)
    : null
  const cuenta = usuario?.id ? await usuarioRepository.findById(usuario.id) : null
  const grupos = agrupar(filas, definicion.total)
  // HU-09: el reporte de materiales muestra devoluciones y costo neto, para que el
  // total despachado no se lea como si todo se hubiera consumido en obra.
  const devoluciones = filtros.tipo === 'MATERIALES'
    ? await repo.devoluciones(alcance && !alcance.total ? { ...filtros, alcance } : filtros)
    : []

  return {
    filtros: {
      ...filtros,
      etiquetaTipo: definicion.etiqueta,
      proyectoNombre: filtros.proyecto_id ? (proyecto ? `${proyecto.codigo} · ${proyecto.nombre}` : `#${filtros.proyecto_id}`) : null,
      recursoEtiqueta: definicion.recurso ?? null,
      recursoNombre: filtros.recurso_id ? (elegido?.nombre ?? `#${filtros.recurso_id}`) : null,
    },
    columnas: definicion.columnas,
    filas,
    grupos,
    resumen: [...definicion.resumen(filas, { devoluciones }), dato('Proyectos incluidos', grupos.length)],
    totales: {
      filas: filas.length,
      cantidad: sumar(filas, 'cantidad'),
      monto: definicion.total ? sumar(filas, definicion.total) : 0,
    },
    generado_por: cuenta?.username ?? null,
    generado_en: new Date().toISOString(),
  }
}

// --- Formato de salida --------------------------------------------------------

const fechaHora = (iso) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
const diaLegible = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('/') : '')
const miles = (n) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n)
const pesos = (n) => `$ ${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(n)}`

/** Texto de una celda tal como la lee una persona. */
const legible = (valor, formato) => {
  if (valor === '' || valor === null || valor === undefined) return '—'
  if (formato === 'fecha') return diaLegible(valor)
  if (formato === 'pesos') return pesos(valor)
  if (formato === 'numero') return miles(valor)
  return String(valor).replaceAll('_', ' ')
}

/** Encabezado común de los tres formatos (criterio 3). */
function encabezado(reporte) {
  const f = reporte.filtros
  return [
    `Desde: ${f.desde || 'sin límite'} · Hasta: ${f.hasta || 'sin límite'}`,
    `Proyecto: ${f.proyectoNombre ?? 'todos'}`,
    ...(f.recursoEtiqueta ? [`${f.recursoEtiqueta}: ${f.recursoNombre ?? 'todos'}`] : []),
    `Generado: ${fechaHora(reporte.generado_en)}${reporte.generado_por ? ` · Por: ${reporte.generado_por}` : ''}`,
  ]
}

/** Las exportaciones planas llevan el proyecto en cada fila para poder filtrar y sumar. */
const columnasPlanas = (reporte) => [col('proyecto_codigo', 'Código'), col('proyecto', 'Proyecto'), ...reporte.columnas]

// Un texto que empieza por = + - @ se ejecutaría como fórmula al abrir la hoja.
const celda = (valor) => {
  const texto = String(valor ?? '')
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto
  return `"${seguro.replaceAll('"', '""')}"`
}

export function aCsv(reporte) {
  const columnas = columnasPlanas(reporte)
  const valorCsv = (v, formato) => {
    if (v === '' || v === null || v === undefined) return celda('')
    // Números sin separador de miles y con coma decimal: Excel en es-CO los suma.
    if (formato === 'pesos' || formato === 'numero') return `"${String(Number(v)).replace('.', ',')}"`
    return celda(formato === 'fecha' ? diaLegible(v) : v)
  }
  const lineas = [
    celda(`Reporte: ${reporte.filtros.etiquetaTipo}`),
    ...encabezado(reporte).map(celda),
    '',
    columnas.map((c) => celda(c.titulo)).join(';'),
    ...reporte.filas.map((f) => columnas.map((c) => valorCsv(f[c.clave], c.formato)).join(';')),
    '',
    celda(`Total filas: ${reporte.totales.filas}`),
    ...reporte.resumen.map((r) => `${celda(r.etiqueta)};"${String(r.valor).replace('.', ',')}"`),
  ]
  return lineas.join('\r\n')
}

/** Escapa texto para HTML/XML: el reporte se muestra en el mismo origen. */
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** HU-25: hoja de cálculo SpreadsheetML (Excel la abre sin dependencias extra). */
export function aExcel(reporte) {
  const columnas = columnasPlanas(reporte)
  const texto = (v, estilo) => `<Cell${estilo ? ` ss:StyleID="${estilo}"` : ''}><Data ss:Type="String">${esc(v)}</Data></Cell>`
  const valor = (v, formato) => {
    if ((formato === 'pesos' || formato === 'numero') && v !== '' && v !== null && v !== undefined) {
      return `<Cell ss:StyleID="${formato}"><Data ss:Type="Number">${Number(v)}</Data></Cell>`
    }
    return texto(formato === 'fecha' ? diaLegible(v) : (v ?? ''))
  }
  const fila = (celdas) => `<Row>${celdas.join('')}</Row>`
  const filas = [
    fila([texto(`SINCOCO · Reporte de ${reporte.filtros.etiquetaTipo}`, 'titulo')]),
    ...encabezado(reporte).map((l) => fila([texto(l)])),
    fila([]),
    ...reporte.resumen.map((r) => fila([texto(r.etiqueta, 'resalte'), valor(r.valor, r.formato)])),
    fila([]),
    fila(columnas.map((c) => texto(c.titulo, 'cabecera'))),
    ...reporte.filas.map((f) => fila(columnas.map((c) => valor(f[c.clave], c.formato)))),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>
<Style ss:ID="titulo"><Font ss:Bold="1" ss:Size="14"/></Style>
<Style ss:ID="resalte"><Font ss:Bold="1"/></Style>
<Style ss:ID="cabecera"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#1F2530" ss:Pattern="Solid"/></Style>
<Style ss:ID="pesos"><NumberFormat ss:Format="&quot;$&quot; #,##0"/></Style>
<Style ss:ID="numero"><NumberFormat ss:Format="#,##0.##"/></Style>
</Styles>
<Worksheet ss:Name="Reporte"><Table>
${columnas.map((c) => `<Column ss:Width="${c.formato === 'texto' ? 150 : 95}"/>`).join('')}
${filas.join('\n')}
</Table></Worksheet></Workbook>`
}

/** Documento con membrete, resumen y detalle por proyecto; `imprimir` abre el diálogo al cargar. */
export function aHtml(reporte, { imprimir = true } = {}) {
  const clase = (formato) => (formato === 'pesos' || formato === 'numero' ? ' class="num"' : '')
  const cabecera = `<thead><tr>${reporte.columnas.map((c) => `<th${clase(c.formato)}>${esc(c.titulo)}</th>`).join('')}</tr></thead>`
  const indiceTotal = reporte.columnas.findIndex((c) => c.clave === 'monto')
  const grupos = reporte.grupos
    .map((g) => {
      const filas = g.filas
        .map((f) => `<tr>${reporte.columnas.map((c) => `<td${clase(c.formato)}>${esc(legible(f[c.clave], c.formato))}</td>`).join('')}</tr>`)
        .join('\n')
      const etiquetaSubtotal = reporte.filtros.tipo === 'MATERIALES' ? 'Subtotal despachado' : 'Subtotal'
      const subtotal = g.subtotal === null || indiceTotal < 0
        ? `<tr class="sub"><td colspan="${reporte.columnas.length}">${g.filas.length} registro(s)</td></tr>`
        : `<tr class="sub"><td colspan="${indiceTotal}">${etiquetaSubtotal} (${g.filas.length} registro(s))</td><td class="num">${pesos(g.subtotal)}</td>${
            reporte.columnas.length - indiceTotal - 1 > 0 ? `<td colspan="${reporte.columnas.length - indiceTotal - 1}"></td>` : ''
          }</tr>`
      return `<h2>${esc(g.codigo)} · ${esc(g.nombre)}</h2>\n<table>${cabecera}<tbody>${filas}${subtotal}</tbody></table>`
    })
    .join('\n')
  const resumen = reporte.resumen
    .map((r) => `<div class="dato"><span>${esc(r.etiqueta)}</span><strong>${esc(legible(r.valor, r.formato))}</strong></div>`)
    .join('')
  // En materiales el total de la tabla es lo despachado, no lo consumido: el neto va en el resumen.
  const total = indiceTotal >= 0 && reporte.filas.length
    ? `<p class="total"><span>${reporte.filtros.tipo === 'MATERIALES' ? 'TOTAL DESPACHADO' : 'TOTAL GENERAL'}</span><span>${pesos(reporte.totales.monto)}</span></p>`
    : ''
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Reporte ${esc(reporte.filtros.etiquetaTipo)}</title>
<style>
  @page{size:A4 landscape;margin:12mm;@bottom-right{content:"Página " counter(page) " de " counter(pages);font-size:9px;color:#667085}}
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font-family:system-ui,"Segoe UI",Arial,sans-serif;margin:24px;color:#1f2530}
  header{border-bottom:4px solid #facc15;padding-bottom:12px}
  .marca{font-size:22px;font-weight:800;letter-spacing:.04em}
  h1{font-size:17px;margin:10px 0 4px}
  ul{list-style:none;padding:0;margin:0;font-size:12px;color:#4b5768;display:flex;flex-wrap:wrap;gap:4px 18px}
  .resumen{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0}
  .dato{border:1px solid #dde2e9;border-radius:10px;padding:8px 14px;min-width:150px}
  .dato span{display:block;font-size:10px;text-transform:uppercase;color:#667085}
  .dato strong{font-size:18px}
  h2{font-size:13px;margin:18px 0 6px;border-left:5px solid #facc15;padding-left:8px;break-after:avoid}
  table{border-collapse:collapse;width:100%;font-size:11px}
  th,td{border-bottom:1px solid #dde2e9;padding:5px 7px;text-align:left;vertical-align:top}
  th{background:#eceff3;font-size:10px;text-transform:uppercase}
  thead{display:table-header-group}
  tr{break-inside:avoid}
  .num{text-align:right;white-space:nowrap}
  .sub td{background:#fefce8;font-weight:600}
  .total{display:flex;justify-content:space-between;background:#1f2530;color:#fff;font-weight:700;padding:9px 12px;margin-top:14px;font-size:13px}
  .vacio{border:1px dashed #c6cdd8;border-radius:10px;padding:30px;text-align:center;color:#667085}
  footer{margin-top:18px;font-size:10px;color:#667085}
  @media print{body{margin:0}}
</style></head>
<body>
  <header>
    <div class="marca">SINCOCO</div>
    <h1>SINCOCO · Reporte de ${esc(reporte.filtros.etiquetaTipo)}</h1>
    <ul>${encabezado(reporte).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
  </header>
  <section class="resumen">${resumen}</section>
  ${grupos || '<p class="vacio">No hay datos para los filtros elegidos.</p>'}
  ${total}
  <footer>SINCOCO · documento generado automáticamente con los datos registrados al momento de generarlo.</footer>
  ${imprimir ? "<script>addEventListener('load', () => print())</script>" : ''}
</body></html>`
}

export async function exportar(filtros, formato = 'csv', usuario = null) {
  const reporte = await generar(filtros, usuario)
  const base = `reporte-${reporte.filtros.tipo.toLowerCase()}-${reporte.generado_en.slice(0, 10)}`
  if (String(formato).toLowerCase() === 'xls') {
    return { nombre: `${base}.xls`, tipo: 'application/vnd.ms-excel; charset=utf-8', contenido: aExcel(reporte) }
  }
  if (String(formato).toLowerCase() === 'html') {
    return { nombre: `${base}.html`, tipo: 'text/html; charset=utf-8', contenido: aHtml(reporte) }
  }
  return { nombre: `${base}.csv`, tipo: 'text/csv; charset=utf-8', contenido: `﻿${aCsv(reporte)}` }
}
