import api from './api'
import { datos } from './recurso'

/** Órdenes de compra: borrador → aprobación → envío al proveedor (alimenta HU-19 y HU-41). */
export const ordenesCompraApi = {
  listar: () => datos(api.get('/ordenes-compra')),
  crear: (cuerpo) => datos(api.post('/ordenes-compra', cuerpo)),
  // accion: enviar-aprobacion | aprobar | rechazar | enviar-proveedor | cancelar
  transicion: (id, accion) => datos(api.post(`/ordenes-compra/${id}/${accion}`)),
}
