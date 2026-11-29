import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { requirePermiso } from '../middleware/permisos.js'
import { listar, listaProyectos, listaRecursos, descargar } from '../controllers/reporteController.js'

const router = Router()
router.use(requireAuth)

// HU-25: los reportes son de consulta gerencial; exportarlos usa el mismo permiso.
router.get('/', requirePermiso('reportes.generar'), listar)
router.get('/proyectos', requirePermiso('reportes.generar'), listaProyectos)
router.get('/recursos', requirePermiso('reportes.generar'), listaRecursos)
router.get('/exportar', requirePermiso('reportes.generar'), descargar)

export default router
