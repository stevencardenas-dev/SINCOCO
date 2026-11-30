import PDFDocument from 'pdfkit'

/**
 * HU-06 · documento PDF del historial de asignaciones de un trabajador.
 *
 * Recibe lo mismo que devuelve `historialDeTrabajador` (trabajador, asignaciones
 * ya ordenadas por fecha de inicio y filtros aplicados), así que el PDF refleja
 * exactamente lo que se consulta. Es horizontal porque la tabla tiene siete
 * columnas; repite la cabecera en cada página y numera las páginas en el pie.
 */

const TITULO_ESTADO = {
  ACTIVO: 'Activo',
  FINALIZADO: 'Finalizado',
  REASIGNADO: 'Reasignado',
  CANCELADO: 'Cancelado',
}

const MARGEN = 36
const ALTO_PIE = 28
const RELLENO = 5
const COLUMNAS = [
  { titulo: 'Proyecto', peso: 190 },
  { titulo: 'Actividad', peso: 170 },
  { titulo: 'Rol en el proyecto', peso: 110 },
  { titulo: 'Inicio', peso: 70 },
  { titulo: 'Fin programado', peso: 75 },
  { titulo: 'Fin real', peso: 75 },
  { titulo: 'Estado', peso: 80 },
]

/** AAAA-MM-DD -> DD/MM/AAAA; sin valor, un guion. */
const fecha = (valor) => {
  const dia = valor ? String(valor).slice(0, 10) : ''
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '—'
}

/** Genera el PDF en memoria y lo devuelve junto con el nombre sugerido del archivo. */
export function pdfHistorial(historial, { generadoEn = new Date(), comprimir = true } = {}) {
  const { trabajador, asignaciones, filtros } = historial
  const nombre = `${trabajador.nombres} ${trabajador.apellidos}`.trim()
  const documento = `${trabajador.tipo_documento ?? ''} ${trabajador.numero_documento ?? ''}`.trim()
  const incluidos = Boolean(filtros?.incluir_inactivos)

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: MARGEN,
    bufferPages: true,
    compress: comprimir,
    info: { Title: `Historial de asignaciones - ${nombre}`, Author: 'SINCOCO' },
  })
  const trozos = []
  doc.on('data', (t) => trozos.push(t))
  const terminado = new Promise((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(trozos)))
    doc.on('error', reject)
  })

  const ancho = doc.page.width - MARGEN * 2
  const total = COLUMNAS.reduce((s, c) => s + c.peso, 0)
  const columnas = COLUMNAS.map((c) => ({ ...c, ancho: (c.peso / total) * ancho }))
  const limite = () => doc.page.height - MARGEN - ALTO_PIE

  // Encabezado: título, trabajador, fecha de generación y filtros aplicados.
  doc.font('Helvetica-Bold').fontSize(17).fillColor('#0f172a').text('Historial de Asignaciones del Trabajador')
  doc.moveDown(0.3)
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e293b').text(nombre)
  doc.font('Helvetica').fontSize(9).fillColor('#475569')
  doc.text([documento, trabajador.cargo].filter(Boolean).join('  ·  ') || 'Sin documento registrado')
  doc.text(`Generado: ${generadoEn.toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })}`)
  doc.moveDown(0.5)
  doc.font('Helvetica-Bold').fillColor('#334155').text('Filtros aplicados: ', { continued: true })
  doc.font('Helvetica').text(
    `proyectos dados de baja ${incluidos ? 'INCLUIDOS' : 'excluidos'}  ·  ` +
      `${asignaciones.length} ${asignaciones.length === 1 ? 'asignación' : 'asignaciones'}  ·  ordenadas por fecha de inicio`,
  )
  doc.moveDown(0.8)

  const cabecera = () => {
    const y = doc.y
    doc.rect(MARGEN, y, ancho, 20).fill('#f1f5f9')
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#475569')
    let x = MARGEN
    for (const c of columnas) {
      doc.text(c.titulo.toUpperCase(), x + RELLENO, y + 6, { width: c.ancho - RELLENO * 2, lineBreak: false })
      x += c.ancho
    }
    doc.y = y + 20
  }

  if (asignaciones.length === 0) {
    const y = doc.y
    doc.roundedRect(MARGEN, y, ancho, 54, 6).lineWidth(0.7).strokeColor('#cbd5e1').stroke()
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#334155')
    doc.text('El trabajador no registra asignaciones.', MARGEN, y + 12, { width: ancho, align: 'center' })
    doc.font('Helvetica').fontSize(9).fillColor('#64748b')
    doc.text(
      incluidos
        ? 'No existen registros disponibles, ni siquiera en proyectos dados de baja.'
        : 'No existen registros disponibles. Active «Incluir proyectos dados de baja» para revisar también los proyectos inactivos.',
      MARGEN,
      y + 30,
      { width: ancho, align: 'center' },
    )
  } else {
    cabecera()
    doc.font('Helvetica').fontSize(8.5)
    for (const a of asignaciones) {
      const celdas = [
        `${a.proyecto_nombre}${a.proyecto_activo === 0 ? ' (dado de baja)' : ''}`,
        a.actividad_nombre ?? 'Todo el proyecto',
        a.rol_en_proyecto ?? '—',
        fecha(a.fecha_inicio),
        Number(a.extensiones) > 0
          ? `${fecha(a.fecha_fin_programada)} (original ${fecha(a.fecha_fin_original)}, ${a.extensiones} ext.)`
          : fecha(a.fecha_fin_programada),
        fecha(a.fecha_fin_real),
        TITULO_ESTADO[a.estado] ?? String(a.estado ?? '—'),
      ]
      const alto = Math.max(
        ...celdas.map((t, i) => doc.heightOfString(t, { width: columnas[i].ancho - RELLENO * 2 })),
      ) + RELLENO * 2
      if (doc.y + alto > limite()) {
        doc.addPage()
        cabecera()
        doc.font('Helvetica').fontSize(8.5)
      }
      const y = doc.y
      let x = MARGEN
      celdas.forEach((t, i) => {
        const baja = i === 0 && a.proyecto_activo === 0
        doc.fillColor(baja ? '#b91c1c' : '#1e293b').text(t, x + RELLENO, y + RELLENO, { width: columnas[i].ancho - RELLENO * 2 })
        x += columnas[i].ancho
      })
      doc.moveTo(MARGEN, y + alto).lineTo(MARGEN + ancho, y + alto).lineWidth(0.5).strokeColor('#e2e8f0').stroke()
      doc.y = y + alto
    }
  }

  // Pie: numeración «Página i de n» en cada página (se escribe al final, ya con el total).
  const { start, count } = doc.bufferedPageRange()
  for (let i = 0; i < count; i += 1) {
    doc.switchToPage(start + i)
    // Se escribe bajo el margen inferior: sin esto pdfkit abriría una página nueva por cada pie.
    doc.page.margins.bottom = 0
    doc.font('Helvetica').fontSize(8).fillColor('#94a3b8')
    doc.text(
      `SINCOCO · historial de asignaciones · ${nombre}`,
      MARGEN,
      doc.page.height - MARGEN + 4,
      { width: ancho / 2, align: 'left', lineBreak: false },
    )
    doc.text(`Página ${i + 1} de ${count}`, MARGEN + ancho / 2, doc.page.height - MARGEN + 4, {
      width: ancho / 2,
      align: 'right',
      lineBreak: false,
    })
  }
  doc.end()

  const sufijo = String(trabajador.numero_documento ?? trabajador.id).replace(/[^\w-]/g, '')
  return terminado.then((buffer) => ({ nombreArchivo: `historial-asignaciones-${sufijo}.pdf`, buffer }))
}
