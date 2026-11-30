import { listarOrdenes, obtenerOrden, crearOrden, cambiarEstadoOrden } from '../services/ordenCompraService.js'
import { asyncHandler, contexto } from '../utils/http.js'

export const listar = asyncHandler(async (req, res) => res.json(await listarOrdenes()))
export const obtener = asyncHandler(async (req, res) => res.json(await obtenerOrden(req.params.id)))
export const crear = asyncHandler(async (req, res) =>
  res.status(201).json({ message: 'Orden de compra creada', orden: await crearOrden(req.body, contexto(req)) }))
export const transicion = (accion) => asyncHandler(async (req, res) =>
  res.json({ message: 'Orden de compra actualizada', orden: await cambiarEstadoOrden(req.params.id, accion, contexto(req)) }))
