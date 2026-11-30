import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { requirePermiso } from '../middleware/permisos.js'
import { listar, registrar, autorizar, rechazar, reajustar, finalizar, editar, cancelar } from '../controllers/servicioExternoController.js'
import { requireProyectoOperable } from '../middleware/proyectoOperable.js'

const router = Router()
router.use(requireAuth)

// HU-28: el administrador registra y consulta; el gerente solo consulta
// (docs/migraciones/pendientes/migracion_servicios_externos.sql).
router.get('/', requirePermiso('servicios_externos.listar'), listar)
router.post('/', requirePermiso('servicios_externos.crear'), requireProyectoOperable, registrar)

// HU-32: el gerente autoriza o rechaza un sobrecosto; el administrador reajusta
// el monto tras un rechazo y el servicio se reevalúa.
router.patch('/:id/autorizar', requirePermiso('servicios_externos.autorizar'), autorizar)
router.patch('/:id/rechazar', requirePermiso('servicios_externos.autorizar'), rechazar)
router.patch('/:id/valor', requirePermiso('servicios_externos.crear'), reajustar)

// Edición y cancelación de un servicio sin finalizar: quien lo registra.
router.patch('/:id', requirePermiso('servicios_externos.crear'), editar)
router.patch('/:id/cancelar', requirePermiso('servicios_externos.crear'), cancelar)

// HU-41: solo un servicio finalizado se puede calificar.
router.patch('/:id/finalizar', requirePermiso('servicios_externos.crear'), finalizar)

export default router
