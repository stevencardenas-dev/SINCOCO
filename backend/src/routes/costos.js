import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { requirePermiso } from '../middleware/permisos.js'
import { resumen, ultima, consolidar, desviaciones } from '../controllers/consolidacionCostoController.js'

const router = Router()
router.use(requireAuth)

// HU-15: gerente y administrador consultan y consolidan los costos con permisos
// propios (`proyectos.listar` también lo tiene el maestro para sus selectores).
// El alcance por proyecto lo sigue resolviendo el servicio.
router.get('/', requirePermiso('costos.listar'), resumen)
// HU-39: desviación porcentual con desglose y semáforo (antes de '/proyectos/:id').
router.get('/desviaciones', requirePermiso('costos.listar'), desviaciones)
router.get('/proyectos/:id', requirePermiso('costos.listar'), ultima)
router.post('/proyectos/:id', requirePermiso('costos.consolidar'), consolidar)

export default router
