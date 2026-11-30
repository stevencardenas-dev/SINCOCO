import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'

// Carga diferida por ruta: recharts (dashboard) no pesa en el chunk inicial
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Proyectos = lazy(() => import('./pages/Proyectos.jsx'))
const Usuarios = lazy(() => import('./pages/Usuarios.jsx'))
const RolesPermisos = lazy(() => import('./pages/RolesPermisos.jsx'))
const Catalogo = lazy(() => import('./pages/Catalogo.jsx'))
const Perfil = lazy(() => import('./pages/Perfil.jsx'))
const Auditoria = lazy(() => import('./pages/Auditoria.jsx'))
const Personal = lazy(() => import('./pages/Personal.jsx'))
const PlanProyecto = lazy(() => import('./pages/PlanProyecto.jsx'))
const Herramientas = lazy(() => import('./pages/Herramientas.jsx'))
const Solicitudes = lazy(() => import('./pages/Solicitudes.jsx'))
const Movimientos = lazy(() => import('./pages/Movimientos.jsx'))
const Alertas = lazy(() => import('./pages/Alertas.jsx'))
const Materiales = lazy(() => import('./pages/Materiales.jsx'))
const Incidencias = lazy(() => import('./pages/Incidencias.jsx'))
const ProveedoresServicios = lazy(() => import('./pages/ProveedoresServicios.jsx'))
const OrdenesCompra = lazy(() => import('./pages/OrdenesCompra.jsx'))
const Costos = lazy(() => import('./pages/Costos.jsx'))
const Reportes = lazy(() => import('./pages/Reportes.jsx'))

/**
 * RNF05 · RBAC en las rutas: ocultar la opción del menú no basta, alguien
 * puede escribir la URL. Un rol sin permiso vuelve al dashboard.
 */
function RutaPorRol({ roles, children }) {
  const { user } = useAuth()
  return roles.includes(user?.rol) ? children : <Navigate to="/" replace />
}

/**
 * Igual que RutaPorRol, pero para módulos que la matriz de Roles y permisos
 * decide: la ruta se abre con al menos uno de los permisos indicados.
 */
function RutaPorPermiso({ permisos, children }) {
  const { puede, cargandoPermisos } = useAuth()
  // Sin la respuesta de permisos todavía no se decide: si se redirige antes,
  // recargar la página en /catalogo llevaría al dashboard sin motivo.
  if (cargandoPermisos) return <Spinner />
  return puede(...permisos) ? children : <Navigate to="/" replace />
}

const ADMIN = 'ADMINISTRADOR'
const GERENTE = 'GERENTE'
const BODEGA = 'ENCARGADO_BODEGA'

const Spinner = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-accent-500" />
  </div>
)

export default function App() {
  const { user, loading } = useAuth()

  if (loading) return <Spinner />

  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

        <Route element={user ? <Layout /> : <Navigate to="/login" replace />}>
          <Route index element={<Dashboard />} />
          {/* HU-01 · HU-04: información personal de cualquier usuario autenticado */}
          <Route path="perfil" element={<Perfil />} />
          <Route
            path="proyectos"
            element={
              <RutaPorPermiso permisos={['proyectos.listar']}>
                <Proyectos />
              </RutaPorPermiso>
            }
          />
          {/* RF03–RF04 · HU-03 */}
          <Route
            path="proyectos/:id"
            element={
              <RutaPorPermiso permisos={['proyectos.listar']}>
                <PlanProyecto />
              </RutaPorPermiso>
            }
          />
          {/* RF06–RF07 · HU-04 */}
          <Route path="personal" element={<RutaPorRol roles={[ADMIN, GERENTE]}><Personal /></RutaPorRol>} />
          {/* Inventario de materiales */}
          {/* HU-07: catálogo de materiales; la matriz de permisos decide quién entra. */}
          <Route
            path="materiales"
            element={
              <RutaPorPermiso permisos={['materiales.listar']}>
                <Materiales />
              </RutaPorPermiso>
            }
          />
          {/* Movimientos de materiales (HU-19, HU-26, HU-09, HU-29): cada pestaña lleva su propio permiso. */}
          <Route
            path="movimientos"
            element={
              <RutaPorPermiso
                permisos={['entradas_inventario.listar', 'salidas_materiales.listar', 'devoluciones_materiales.listar', 'traslados_materiales.listar', 'actas_recepcion.listar']}
              >
                <Movimientos />
              </RutaPorPermiso>
            }
          />
          <Route path="ingresos" element={<Navigate to="/movimientos?tab=ingresos" replace />} />
          <Route path="salidas" element={<Navigate to="/movimientos?tab=salidas" replace />} />
          <Route path="devoluciones" element={<Navigate to="/movimientos?tab=devoluciones" replace />} />
          <Route path="traslados" element={<Navigate to="/movimientos?tab=traslados" replace />} />
          {/* HU-20: el consumo de materiales ya no es una sección; se registra desde cada actividad del plan. */}
          <Route path="consumos" element={<Navigate to="/proyectos" replace />} />
          <Route
            path="alertas"
            element={
              <RutaPorPermiso permisos={['alertas.listar']}>
                <Alertas />
              </RutaPorPermiso>
            }
          />
          {/* HU-15: costo real consolidado por proyecto y su desviación. */}
          <Route
            path="costos"
            element={
              <RutaPorPermiso permisos={['costos.listar']}>
                <Costos />
              </RutaPorPermiso>
            }
          />
          {/* Inventario de herramientas */}
          {/* HU-10: catálogo de herramientas; la matriz de permisos decide quién entra. */}
          <Route
            path="herramientas"
            element={
              <RutaPorPermiso permisos={['herramientas.listar']}>
                <Herramientas />
              </RutaPorPermiso>
            }
          />
          {/* Solicitudes al inventario: pestañas Herramientas (HU-30) y Materiales (HU-08). */}
          <Route
            path="solicitudes"
            element={
              <RutaPorPermiso permisos={['solicitudes_herramientas.listar', 'solicitudes_materiales.listar']}>
                <Solicitudes />
              </RutaPorPermiso>
            }
          />
                    {/* HU-13 y HU-28: proveedores y servicios externos en pestañas; la matriz de permisos decide quién entra. */}
          <Route
            path="proveedores"
            element={
              <RutaPorPermiso permisos={['proveedores.listar', 'servicios_externos.listar']}>
                <ProveedoresServicios />
              </RutaPorPermiso>
            }
          />
          {/* Compras: órdenes a proveedores; se reciben en Movimientos → Ingresos. */}
          <Route path="compras" element={<RutaPorPermiso permisos={['ordenes_compra.listar']}><OrdenesCompra /></RutaPorPermiso>} />
          {/* Incidencias de obra */}
          <Route
            path="incidencias"
            element={
              <RutaPorPermiso permisos={['incidencias.listar']}>
                <Incidencias />
              </RutaPorPermiso>
            }
          />
          {/* Reportes */}
          <Route path="reportes" element={<RutaPorPermiso permisos={['reportes.generar']}><Reportes /></RutaPorPermiso>} />
          {/* RF18 · HU-17: bitácora de trazabilidad (solo el administrador) */}
          <Route path="auditoria" element={<RutaPorPermiso permisos={['auditoria.listar']}><Auditoria /></RutaPorPermiso>} />
          {/* RF1 */}
          <Route path="usuarios" element={<RutaPorPermiso permisos={['usuarios.listar']}><Usuarios /></RutaPorPermiso>} />
          {/* RF1 · monitoreo de la matriz roles_permisos */}
          <Route path="roles" element={<RutaPorPermiso permisos={['roles.gestionar']}><RolesPermisos /></RutaPorPermiso>} />
          {/* RF01 · RF06: cargos, especialidades y clientes. La matriz de Roles y
              permisos decide quién ve el módulo (`catalogos.listar`), igual que el menú. */}
          <Route
            path="catalogo"
            element={
              <RutaPorPermiso permisos={['catalogos.listar', 'catalogos.gestionar']}>
                <Catalogo />
              </RutaPorPermiso>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}