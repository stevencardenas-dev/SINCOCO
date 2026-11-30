import api from './api'
import { datos } from './recurso'

/** Órdenes de compra: borrador → aprobación → envío al proveedor (alimenta HU-19 y HU-41). */
export const ordenesCompraApi = {
  listar: () => datos(api.get('/ordenes-compra')),
  /** Proveedores, proyectos y materiales activos para el formulario. */
  opciones: () => datos(api.get('/ordenes-compra/opciones')),
  crear: (cuerpo) => datos(api.post('/ordenes-compra', cuerpo)),
  // accion: enviar-aprobacion | aprobar | rechazar | enviar-proveedor | cancelar
  editar: (id, cuerpo) => datos(api.patch(`/ordenes-compra/${id}`, cuerpo)),
  transicion: (id, accion, cuerpo) => datos(api.post(`/ordenes-compra/${id}/${accion}`, cuerpo)),
}
