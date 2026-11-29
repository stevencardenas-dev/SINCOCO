import { resumenCostos, consolidarProyecto, ultimaConsolidacion } from '../services/consolidacionCostoService.js'
import { listarDesviaciones, alcanceDeCostos, exigirProyectoDeCostos } from '../services/desviacionService.js'
import { asyncHandler, contexto } from '../utils/http.js'

/**
 * HU-15 · costo real consolidado por proyecto.
 *
 * `GET  /api/costos`                lista de proyectos con su costo y desviación.
 * `GET  /api/costos/proyectos/:id`  último corte e historial del proyecto.
 * `POST /api/costos/proyectos/:id`  ejecuta la consolidación y guarda el corte.
 */

export const resumen = asyncHandler(async (req, res) =>
  res.json(await resumenCostos({ estado: req.query.estado ?? '', alcance: await alcanceDeCostos(req.user) })))

export const ultima = asyncHandler(async (req, res) => {
  await exigirProyectoDeCostos(req.user, req.params.id)
  return res.json(await ultimaConsolidacion(req.params.id))
})

export const consolidar = asyncHandler(async (req, res) => {
  await exigirProyectoDeCostos(req.user, req.params.id)
  const consolidacion = await consolidarProyecto(req.params.id, contexto(req))
  return res.status(201).json({ message: 'Costo consolidado', consolidacion })
})

/**
 * GET /api/costos/desviaciones -> HU-39. Filtros: `proyecto_id`, `estado`,
 * `umbral_advertencia` y `umbral_critico` (porcentajes).
 */
export const desviaciones = asyncHandler(async (req, res) =>
  res.json(await listarDesviaciones(req.query, req.user)))
