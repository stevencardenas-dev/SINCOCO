import { generar, exportar, proyectos, recursos, aHtml } from '../services/reporteService.js'
import { asyncHandler } from '../utils/http.js'

/**
 * HU-25 · reportes.
 *
 * GET /api/reportes?tipo=&desde=&hasta=&proyecto_id=&recurso_id=   reporte (con `vista=1` incluye el documento)
 * GET /api/reportes/proyectos                                      proyectos para el filtro
 * GET /api/reportes/recursos?tipo=                                 opciones del filtro propio del tipo
 * GET /api/reportes/exportar?formato=csv|xls|html                  archivo descargable
 */

export const listar = asyncHandler(async (req, res) => {
  const reporte = await generar(req.query, req.user)
  // La vista previa es el mismo documento que se imprime, sin abrir el diálogo.
  if (req.query.vista) return res.json({ ...reporte, html: aHtml(reporte, { imprimir: false }) })
  return res.json(reporte)
})

export const listaProyectos = asyncHandler(async (req, res) => {
  return res.json({ proyectos: await proyectos(req.user) })
})

export const listaRecursos = asyncHandler(async (req, res) => {
  return res.json(await recursos(req.query.tipo))
})

export const descargar = asyncHandler(async (req, res) => {
  const { nombre, tipo, contenido } = await exportar(req.query, req.query.formato, req.user)
  res.setHeader('Content-Type', tipo)
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`)
  return res.send(contenido)
})
