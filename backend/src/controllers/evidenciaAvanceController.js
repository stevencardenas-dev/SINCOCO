import {
  subirEvidencia,
  listarDeActividad,
  listarRecientes,
  contenidoEvidencia,
  eliminarEvidencia,
} from '../services/evidenciaAvanceService.js'
import {
  exigirAccesoActividad,
  exigirAccesoEvidencia,
  exigirOperarActividad,
  exigirOperarEvidencia,
  alcanceDeRecientes,
} from '../services/accesoEvidenciaService.js'
import { asyncHandler, contexto } from '../utils/http.js'

/**
 * HU-22 · evidencias de avance.
 *
 * GET    /api/evidencias?actividad_id=1      evidencias de la actividad
 * GET    /api/evidencias?recientes=6         últimas evidencias (dashboard)
 * GET    /api/evidencias/:id/archivo         descarga del archivo
 * POST   /api/evidencias (actividad_id, nombre_archivo, tipo_archivo, contenido)
 * DELETE /api/evidencias/:id
 */

export const listar = asyncHandler(async (req, res) => {
  if (req.query.recientes !== undefined) {
    const alcance = await alcanceDeRecientes(req.user)
    return res.json({ evidencias: await listarRecientes(req.query.recientes, alcance) })
  }
  const actividadId = req.query.actividad_id
  if (!actividadId) {
    const error = new Error('Indique la actividad')
    error.statusCode = 400
    throw error
  }
  await exigirAccesoActividad(req.user, actividadId)
  return res.json({ evidencias: await listarDeActividad(actividadId) })
})

export const subir = asyncHandler(async (req, res) => {
  await exigirOperarActividad(req.user, req.body?.actividad_id)
  const datos = await subirEvidencia(req.body?.actividad_id, req.body ?? {}, contexto(req))
  return res.status(201).json({ message: 'Evidencia adjuntada', evidencia: datos })
})

export const archivo = asyncHandler(async (req, res) => {
  await exigirAccesoEvidencia(req.user, req.params.id)
  const { buffer, tipo, nombre } = await contenidoEvidencia(req.params.id)
  res.setHeader('Content-Type', tipo)
  res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(nombre)}"`)
  return res.send(buffer)
})

export const eliminar = asyncHandler(async (req, res) => {
  await exigirOperarEvidencia(req.user, req.params.id)
  const r = await eliminarEvidencia(req.params.id, contexto(req))
  return res.json({ message: 'Evidencia eliminada', ...r })
})
