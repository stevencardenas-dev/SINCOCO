import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import authRoutes from './routes/auth.js'
import usuariosRoutes from './routes/usuarios.js'
import rolesRoutes from './routes/roles.js'
import auditoriaRoutes from './routes/auditoria.js'
import dashboardRoutes from './routes/dashboard.js'
import costosRoutes from './routes/costos.js'
import evidenciasRoutes from './routes/evidencias.js'
import reportesRoutes from './routes/reportes.js'
import proyectosRoutes from './routes/proyectos.js'
import clientesRoutes from './routes/clientes.js'
import proveedoresRoutes from './routes/proveedores.js'
import trabajadoresRoutes from './routes/trabajadores.js'
import catalogosRoutes from './routes/catalogos.js'
import herramientasRoutes from './routes/herramientas.js'
import materialesRoutes from './routes/materiales.js'
import perfilRoutes from './routes/perfil.js'
import etapasRoutes from './routes/etapas.js'
import plantillasEtapasRoutes from './routes/plantillasEtapas.js'
import actividadesRoutes from './routes/actividades.js'
import asignacionesRoutes from './routes/asignaciones.js'
import solicitudesHerramientasRoutes from './routes/solicitudesHerramientas.js'
import prestamosHerramientasRoutes from './routes/prestamosHerramientas.js'
import incidenciasRoutes from './routes/incidencias.js'
import serviciosExternosRoutes from './routes/serviciosExternos.js'
import solicitudesMaterialesRoutes from './routes/solicitudesMateriales.js'
import entradasInventarioRoutes from './routes/entradasInventario.js'
import ordenesCompraRoutes from './routes/ordenesCompra.js'
import alertasRoutes from './routes/alertas.js'
import notificacionesRoutes from './routes/notificaciones.js'
import devolucionesMaterialesRoutes from './routes/devolucionesMateriales.js'
import consumosMaterialesRoutes from './routes/consumosMateriales.js'
import salidasMaterialesRoutes from './routes/salidasMateriales.js'
import actasRecepcionRoutes from './routes/actasRecepcion.js'
import trasladosMaterialesRoutes from './routes/trasladosMateriales.js'
import { errorHandler } from './middleware/errorHandler.js'
import { rutasSeguras } from './middleware/rutasSeguras.js'
import { programarCierreAutomatico } from './services/cierreAsignacionesService.js'
import { programarConsolidacionDiaria } from './services/consolidacionCostoService.js'
import { programarEvaluacionAtrasos } from './services/alertaOperativaService.js'

// Red de seguridad del proceso: si algo se escapa fuera de una ruta (una
// promesa rechazada al leer la base, por ejemplo), queda en el log en vez de
// terminar el proceso y dejar sin servicio a todos los conectados.
process.on('unhandledRejection', (motivo) => {
  console.error('[promesa rechazada sin capturar]', motivo)
})

const app = express()
// Cadena: cliente → CloudFront → nginx (mismo servidor) → Node. Son dos saltos de
// proxy: nginx (127.0.0.1) y el edge de CloudFront. Se confía en ambos para que
// req.ip sea el cliente real (X-Forwarded-For) y no la IP del edge de CloudFront.
// Es seguro porque nginx solo acepta peticiones que traen X-Origin-Verify.
app.set('trust proxy', 2)
// El frontend se sirve en el mismo origen (nginx en producción, proxy de Vite en
// desarrollo): CORS solo se abre a los orígenes listados en CORS_ORIGIN.
// Content-Disposition se expone para que un cliente de otro origen lea el nombre de los archivos descargados.
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : false,
  exposedHeaders: ['Content-Disposition'],
}))
// El navegador respeta el Content-Type declarado y no adivina otro (archivos servidos en línea).
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff')
  next()
})
// Las incidencias aceptan una foto en base64: su propio límite, antes del global.
app.use('/api/incidencias', express.json({ limit: '3mb' }))
// HU-22: evidencias de hasta 3 MB en base64 (+33 %); nginx admite 5 MB.
app.use('/api/evidencias', express.json({ limit: '4.5mb' }))
app.use(express.json())

// `rutasSeguras` envuelve los controladores para que un AppError lanzado dentro
// de un `async` llegue al errorHandler en vez de tumbar el proceso (ver el
// comentario del middleware).
app.use('/api/auth', rutasSeguras(authRoutes))
app.use('/api/usuarios', rutasSeguras(usuariosRoutes))
app.use('/api/roles', rutasSeguras(rolesRoutes))
app.use('/api/auditoria', rutasSeguras(auditoriaRoutes))
app.use('/api/dashboard', rutasSeguras(dashboardRoutes))
// HU-15: costo real consolidado por proyecto.
app.use('/api/costos', rutasSeguras(costosRoutes))
// HU-22: evidencias del avance de las actividades.
app.use('/api/evidencias', rutasSeguras(evidenciasRoutes))
// HU-25: reportes filtrados y sus exportaciones.
app.use('/api/reportes', rutasSeguras(reportesRoutes))
app.use('/api/proyectos', rutasSeguras(proyectosRoutes))
app.use('/api/clientes', rutasSeguras(clientesRoutes))
app.use('/api/proveedores', rutasSeguras(proveedoresRoutes))
app.use('/api/servicios-externos', rutasSeguras(serviciosExternosRoutes))
app.use('/api/trabajadores', rutasSeguras(trabajadoresRoutes))
app.use('/api/catalogos', rutasSeguras(catalogosRoutes))
app.use('/api/herramientas', rutasSeguras(herramientasRoutes))
app.use('/api/materiales', rutasSeguras(materialesRoutes))
app.use('/api/perfil', rutasSeguras(perfilRoutes))
app.use('/api/etapas', rutasSeguras(etapasRoutes))
app.use('/api/plantillas-etapas', rutasSeguras(plantillasEtapasRoutes))
app.use('/api/actividades', rutasSeguras(actividadesRoutes))
app.use('/api/asignaciones', rutasSeguras(asignacionesRoutes))
app.use('/api/solicitudes-herramientas', rutasSeguras(solicitudesHerramientasRoutes))
app.use('/api/prestamos-herramientas', rutasSeguras(prestamosHerramientasRoutes))
app.use('/api/solicitudes-materiales', rutasSeguras(solicitudesMaterialesRoutes))
app.use('/api/entradas-inventario', rutasSeguras(entradasInventarioRoutes))
app.use('/api/ordenes-compra', rutasSeguras(ordenesCompraRoutes))
app.use('/api/alertas', rutasSeguras(alertasRoutes))
app.use('/api/notificaciones', rutasSeguras(notificacionesRoutes))
app.use('/api/devoluciones-materiales', rutasSeguras(devolucionesMaterialesRoutes))
app.use('/api/consumos-materiales', rutasSeguras(consumosMaterialesRoutes))
app.use('/api/salidas-materiales', rutasSeguras(salidasMaterialesRoutes))
app.use('/api/actas-recepcion', rutasSeguras(actasRecepcionRoutes))
app.use('/api/traslados-materiales', rutasSeguras(trasladosMaterialesRoutes))

app.use('/api/incidencias', rutasSeguras(incidenciasRoutes))

app.use((req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado' })
})

app.use(errorHandler)

// Sin secreto los tokens no se pueden firmar: mejor no arrancar que fallar en cada login.
if (!process.env.JWT_SECRET) {
  console.error('Falta JWT_SECRET en el entorno (.env); el servidor no arranca.')
  process.exit(1)
}

const port = process.env.PORT || 3000
app.listen(port, () => {
  console.log(`SINCOCO backend en http://localhost:${port}`)
  programarCierreAutomatico()
  programarConsolidacionDiaria()
  programarEvaluacionAtrasos()
})
