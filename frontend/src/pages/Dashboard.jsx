import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BellAlertIcon,
  ChartBarIcon,
  CurrencyDollarIcon,
  FolderIcon,
  MoonIcon,
  PhotoIcon,
  SunIcon,
} from '@heroicons/react/24/outline'
import StatCard from '../components/StatCard.jsx'
import BotonActualizar from '../components/BotonActualizar.jsx'
import FiltrosDesplegable from '../components/FiltrosDesplegable.jsx'
import AlertaFormulario from '../components/AlertaFormulario.jsx'
import IconoCargando from '../components/IconoCargando.jsx'
import Pestanas from '../components/Pestanas.jsx'
import NombreProyecto from '../components/NombreProyecto.jsx'
import EvidenciasRecientes from '../components/EvidenciasRecientes.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { dashboardApi } from '../services/dashboard'
import { useRecurso } from '../hooks/useRecurso'
import { fmtCOP, fmtCOPCompacto, fmtFecha, fmtFechaHora } from '../lib/format.js'

/**
 * Panel de inicio (HU-16 · HU-22).
 *
 * Una sola consulta (`GET /api/dashboard/indicadores`) con los filtros de
 * proyecto, estado y fechas: avance total, alertas del rol y costo consolidado
 * arriba; debajo, en pestañas, los proyectos, las alertas y las evidencias. El
 * backend entrega a cada rol solo lo que puede consultar.
 */
const ESTADOS = {
  PLANIFICACION: 'Planificación',
  EN_EJECUCION: 'En ejecución',
  PAUSADO: 'Congelado',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
}

const VACIOS = { proyecto_id: '', estado: '', desde: '', hasta: '' }

// Saludo según la hora local del dispositivo (5-11 mañana, 12-18 tarde, resto noche).
const saludoSegunHora = (hora) => {
  if (hora >= 5 && hora < 12) return { texto: 'Buenos días', noche: false }
  if (hora >= 12 && hora < 19) return { texto: 'Buenas tardes', noche: false }
  return { texto: 'Buenas noches', noche: true }
}

const sumar = (filas, campo) => filas.reduce((s, p) => s + Number(p[campo] ?? 0), 0)

function TablaProyectos({ proyectos, veCostos }) {
  if (proyectos.length === 0) return <p className="estado-vacio">No hay proyectos con esos filtros.</p>
  return (
    <div className="max-h-[26rem] overflow-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="tabla-cabecera sticky top-0">
          <tr>
            <th className="px-4 py-2 font-semibold">Proyecto</th>
            <th className="px-4 py-2 font-semibold">Estado</th>
            <th className="px-4 py-2 font-semibold">Avance</th>
            {veCostos && <th className="px-4 py-2 text-right font-semibold">Costo consolidado</th>}
            {veCostos && <th className="px-4 py-2 text-right font-semibold">Desviación</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {proyectos.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-2">
                <Link to={`/proyectos/${p.id}`} className="hover:underline">
                  <NombreProyecto nombre={p.nombre} codigo={p.codigo} />
                </Link>
              </td>
              <td className="px-4 py-2 text-slate-600">{ESTADOS[p.estado] ?? p.estado}</td>
              <td className="px-4 py-2">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-accent-400" style={{ width: `${Math.min(100, p.avance)}%` }} />
                  </div>
                  <span className="tabular-nums text-slate-700">{p.avance}%</span>
                </div>
              </td>
              {veCostos && (
                <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                  {p.costo_real === null ? <span className="text-slate-500">Sin consolidar</span> : fmtCOP(p.costo_real)}
                </td>
              )}
              {veCostos && (
                <td className="px-4 py-2 text-right tabular-nums text-slate-700">
                  {p.desviacion_porcentaje === null ? '—' : `${p.desviacion_porcentaje > 0 ? '+' : ''}${p.desviacion_porcentaje}%`}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ListaAlertas({ alertas, puedeGestionar }) {
  if (alertas.total === 0) return <p className="estado-vacio">No hay alertas pendientes.</p>
  return (
    <div className="p-4">
      <ul className="max-h-[24rem] divide-y divide-slate-100 overflow-auto text-sm">
        {alertas.activas.map((a) => (
          <li key={a.id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium text-slate-800">{a.titulo}</p>
              <p className="text-xs text-slate-500">{a.descripcion}</p>
            </div>
            <span className="shrink-0 text-xs text-slate-500">{fmtFecha(a.creada_en)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {alertas.total > alertas.activas.length
            ? `Se muestran las ${alertas.activas.length} más recientes de ${alertas.total}.`
            : `${alertas.total} ${alertas.total === 1 ? 'alerta pendiente' : 'alertas pendientes'}.`}
        </span>
        {puedeGestionar && <Link to="/alertas" className="btn-ghost text-xs">Gestionar alertas</Link>}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { user, puede } = useAuth()
  const [filtros, setFiltros] = useState(VACIOS)
  const [proyectos, setProyectos] = useState([])
  const [tab, setTab] = useState('proyectos')
  const { datos, error, cargando, recargar } = useRecurso(
    () => dashboardApi.indicadores(filtros),
    [JSON.stringify(filtros)],
    { mensaje: 'No se pudieron cargar los indicadores del panel.' },
  )
  const puedeVerProyectos = puede('proyectos.listar')

  // El selector ofrece solo los proyectos que el panel muestra a quien consulta.
  useEffect(() => {
    if (!puedeVerProyectos) return
    dashboardApi.indicadores({}).then((r) => setProyectos(r.proyectos)).catch(() => setProyectos([]))
  }, [puedeVerProyectos])

  const hoy = new Date().toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const hoyCapitalizado = hoy.charAt(0).toUpperCase() + hoy.slice(1)
  const saludo = saludoSegunHora(new Date().getHours())

  const cambiar = (campo, valor) => setFiltros((f) => ({ ...f, [campo]: valor }))
  const veProyectos = Boolean(datos?.ve.proyectos)
  const veCostos = Boolean(datos?.ve.costos)
  const conCosto = (datos?.proyectos ?? []).filter((p) => p.costo_real !== null)
  const costoTotal = sumar(conCosto, 'costo_real')

  const pestanas = [
    veProyectos && { id: 'proyectos', label: 'Proyectos', icono: FolderIcon },
    { id: 'alertas', label: 'Alertas', icono: BellAlertIcon, cuenta: datos?.alertas.total },
    puede('avance.listar') && { id: 'actividades', label: 'Actividades', icono: PhotoIcon },
  ].filter(Boolean)
  const activa = pestanas.some((t) => t.id === tab) ? tab : pestanas[0].id

  const campoFecha = (id, etiqueta, campo, limites) => (
    <div>
      <label htmlFor={id} className="label">{etiqueta}</label>
      <input id={id} type="date" className="input" value={filtros[campo]} {...limites} onChange={(e) => cambiar(campo, e.target.value)} />
    </div>
  )

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <p className="text-sm text-slate-500">{hoyCapitalizado}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm ring-1 ring-inset ${
              saludo.noche
                ? 'from-slate-400 to-slate-600 text-white ring-slate-600/30'
                : 'from-accent-300 to-accent-500 text-brand-950 ring-accent-500/30'
            }`}
          >
            {saludo.noche ? <MoonIcon className="h-5 w-5" /> : <SunIcon className="h-5 w-5" />}
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {saludo.texto}, {user?.username ?? 'Usuario'}
          </h2>
          <div className="ml-auto flex items-start gap-2">
            {/* HU-16 · criterio 3: filtros por proyecto, estado y rango de fechas de programación. */}
            {puedeVerProyectos && (
              <FiltrosDesplegable compacto titulo="Filtros" ariaLabel="Filtros del panel" activos={Object.values(filtros).filter(Boolean).length}>
                <div>
                  <label htmlFor="ind-proyecto" className="label">Proyecto</label>
                  <select id="ind-proyecto" className="input" value={filtros.proyecto_id} onChange={(e) => cambiar('proyecto_id', e.target.value)}>
                    <option value="">Todos los proyectos</option>
                    {proyectos.map((p) => (
                      <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ind-estado" className="label">Estado</label>
                  <select id="ind-estado" className="input" value={filtros.estado} onChange={(e) => cambiar('estado', e.target.value)}>
                    <option value="">Todos</option>
                    {Object.entries(ESTADOS).map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {campoFecha('ind-desde', 'Desde', 'desde', { max: filtros.hasta || undefined })}
                  {campoFecha('ind-hasta', 'Hasta', 'hasta', { min: filtros.desde || undefined })}
                </div>
              </FiltrosDesplegable>
            )}
            <BotonActualizar onClick={recargar} cargando={cargando} />
          </div>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Resumen operativo de la constructora: proyectos, inventario, personal y costos.
          {datos && <> Datos leídos de la base el {fmtFechaHora(datos.generado_en)}.</>}
        </p>
      </div>

      {error && <AlertaFormulario mensaje={error} />}

      {!datos && !error && (
        <div className="card flex items-center gap-3 px-6 py-12 text-sm text-slate-500">
          <IconoCargando /> Cargando indicadores…
        </div>
      )}

      {datos && (
        <>
          <div className={`grid gap-4 ${veCostos ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
            {veProyectos && (
              <StatCard
                icon={ChartBarIcon}
                tone="accent"
                label="Avance total"
                value={datos.avance_total === null ? '—' : `${datos.avance_total}%`}
                hint={`${datos.proyectos.length} ${datos.proyectos.length === 1 ? 'proyecto' : 'proyectos'} · ponderado por presupuesto`}
              />
            )}
            <StatCard
              icon={BellAlertIcon}
              tone={datos.alertas.total > 0 ? 'amber' : 'slate'}
              label="Alertas activas"
              value={datos.alertas.total}
              hint={datos.alertas.por_tipo.map((t) => `${t.total} ${t.tipo.toLowerCase().replaceAll('_', ' ')}`).join(' · ') || 'Ninguna pendiente'}
            />
            {veCostos && (
              <StatCard
                icon={CurrencyDollarIcon}
                tone="brand"
                label="Costo consolidado"
                value={fmtCOPCompacto(costoTotal)}
                title={fmtCOP(costoTotal)}
                hint={`Presupuesto: ${fmtCOPCompacto(sumar(conCosto, 'presupuesto_inicial'))} · ${datos.proyectos.length - conCosto.length} sin consolidar`}
              />
            )}
          </div>

          <Pestanas tabs={pestanas} activo={activa} onCambiar={setTab} />

          <section className="card overflow-hidden">
            {activa === 'proyectos' && <TablaProyectos proyectos={datos.proyectos} veCostos={veCostos} />}
            {activa === 'alertas' && <ListaAlertas alertas={datos.alertas} puedeGestionar={puede('alertas.listar')} />}
            {activa === 'actividades' && <EvidenciasRecientes />}
          </section>
        </>
      )}
    </div>
  )
}
