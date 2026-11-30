import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { requirePermiso } from '../middleware/permisos.js'
import { listar, obtener, crear, transicion } from '../controllers/ordenCompraController.js'

const router = Router()
router.use(requireAuth)

// Flujo de pedidos: quien compra arma y envía la orden; gerencia la aprueba o la devuelve.
const comprar = requirePermiso('ordenes_compra.crear')
const aprobar = requirePermiso('ordenes_compra.aprobar')
router.get('/', requirePermiso('ordenes_compra.listar'), listar)
router.get('/:id', requirePermiso('ordenes_compra.listar'), obtener)
router.post('/', comprar, crear)
router.post('/:id/enviar-aprobacion', comprar, transicion('enviar_aprobacion'))
router.post('/:id/aprobar', aprobar, transicion('aprobar'))
router.post('/:id/rechazar', aprobar, transicion('rechazar'))
router.post('/:id/enviar-proveedor', comprar, transicion('enviar_proveedor'))
router.post('/:id/cancelar', comprar, transicion('cancelar'))

export default router
