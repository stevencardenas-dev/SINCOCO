import { Fragment, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import Paginacion from '../components/Paginacion.jsx'
import BotonActualizar from '../components/BotonActualizar.jsx'
import AlertaFormulario from '../components/AlertaFormulario.jsx'
import FiltrosDesplegable from '../components/FiltrosDesplegable.jsx'
import IconoCargando from '../components/IconoCargando.jsx'
import NombreProyecto from '../components/NombreProyecto.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { costosApi } from '../services/costos'
import { useRecurso } from '../hooks/useRecurso'
import { useFiltros } from '../hooks/useFiltros'
import { usePaginacion } from '../hooks/usePaginacion'
import { coincide } from '../lib/busqueda.js'
import { fmtCOP, fmtFechaHora } from '../lib/format.js'

/**
 * HU-15 y HU-39 · costo real consolidado por proyecto y su desviación.
 *
 * Una sola tabla con un solo filtro: presupuesto, costo real, semáforo y fecha
 * del último corte; cada fila abre su desglose por materiales, servicios
 * externos y órdenes de compra. Consolidar guarda un corte nuevo; el proyecto
 * que nunca se ha consolidado aparece «Sin datos» sin afectar a los demás.
 */
const ESTADOS = {
  PLANIFICACION: 'Planificación',
  EN_EJECUCION: 'En ejecución',
  PAUSADO: 'Congelado',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
}

const SEMAFORO = {
  NORMAL: { label: 'Normal', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', barra: 'bg-emerald-500' },
  ADVERTENCIA: { label: 'Advertencia', cls: 'bg-amber-50 text-amber-800 ring-amber-200', barra: 'bg-amber-500' },
  CRITICA: { label: 'Crítica', cls: 'bg-rose-50 text-rose-700 ring-rose-200', barra: 'bg-rose-500' },
  SIN_DATOS: { label: 'Sin datos', cls: 'bg-slate-100 text-slate-500 ring-slate-200', barra: 'bg-slate-300' },
}

const SIN_FILTROS = { buscar: '', estado: '', semaforo: '' }

/** HU-39 · indicador gráfico: barra horizontal proporcional (0–100 %). */
const Barra = ({ pct, cls }) => (
  <span className="mt-1 block h-1.5 w-24 overflow-hidden rounded bg-slate-100" aria-hidden="true">
    <span className={`block h-full ${cls}`} style={{ width: `${Math.min(Math.abs(pct), 100)}%` }} />
  </span>
)

// HU-39 · los umbrales elegidos se recuerdan en este navegador.
// ponytail: por navegador; pasar a una tabla de parámetros si deben ser comunes a todos.
const CLAVE_UMBRALES = 'costos.umbrales'
const umbralesGuardados = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE_UMBRALES)) || { advertencia: '5', critico: '15' } } catch { return { advertencia: '5', critico: '15' } }
}

/** Desglose del corte: cuánto pesa cada fuente y la diferencia contra el presupuesto. */
function Desglose({ proyecto: p }) {
  const parte = (v) => (p.costo_real > 0 ? `${Math.round((v / p.costo_real) * 100)} %` : '—')
  const diferencia = p.costo_real - p.presupuesto_inicial
  const filas = [
    ['Materiales despachados (menos devoluciones aptas)', p.desglose.materiales],
    ['Servicios externos', p.desglose.servicios_externos],
    ['Órdenes de compra', p.desglose.ordenes_compra],
  ]
  return (
    <div className="max-w-2xl">
      <table className="w-full text-left text-sm">
        <thead className="tabla-cabecera">
          <tr>
            <th className="px-3 py-1.5 font-semibold">Concepto</th>
            <th className="px-3 py-1.5 text-right font-semibold">Valor</th>
            <th className="px-3 py-1.5 text-right font-semibold">% del costo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 tabular-nums">
          {filas.map(([concepto, valor]) => (
            <tr key={concepto}>
              <td className="px-3 py-1.5 text-slate-600">{concepto}</td>
              <td className="px-3 py-1.5 text-right text-slate-700">{fmtCOP(valor)}</td>
              <td className="px-3 py-1.5 text-right text-slate-500">
                {parte(valor)}
                {p.costo_real > 0 && <span className="flex justify-end"><Barra pct={(valor / p.costo_real) * 100} cls="bg-sky-500" /></span>}
              </td>
            </tr>
          ))}
          <tr className="font-semibold text-slate-900">
            <td className="px-3 py-1.5">Costo real</td>
            <td className="px-3 py-1.5 text-right">{fmtCOP(p.costo_real)}</td>
            <td className="px-3 py-1.5 text-right">{p.costo_real > 0 ? '100 %' : '—'}</td>
          </tr>
          <tr>
            <td className="px-3 py-1.5 text-slate-600">Presupuesto usado en el cálculo</td>
            <td className="px-3 py-1.5 text-right text-slate-700">{fmtCOP(p.presupuesto_inicial)}</td>
            <td />
          </tr>
          <tr className={`font-semibold ${diferencia > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
            <td className="px-3 py-1.5">Diferencia</td>
            <td className="px-3 py-1.5 text-right">
              {diferencia > 0 ? '+ ' : diferencia < 0 ? '− ' : ''}{fmtCOP(Math.abs(diferencia))}
            </td>
            <td className="px-3 py-1.5 text-right text-xs">{diferencia > 0 ? 'excedido' : 'disponible'}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        Consolidado el {fmtFechaHora(p.consolidado_en)}
        {p.consolidado_por ? `, por ${p.consolidado_por}` : ', de forma programada'}.
      </p>
    </div>
  )
}

export default function Costos() {
  const { puede } = useAuth()
  const puedeConsolidar = puede('costos.consolidar')
  const { filtros, cambiar, activos } = useFiltros(SIN_FILTROS)
  const [umbrales, setUmbralesEstado] = useState(umbralesGuardados)
  const setUmbrales = (u) => {
    setUmbralesEstado((prev) => {
      const nuevo = typeof u === 'function' ? u(prev) : u
      try { localStorage.setItem(CLAVE_UMBRALES, JSON.stringify(nuevo)) } catch { /* sin almacenamiento */ }
      return nuevo
    })
  }
  const [abierto, setAbierto] = useState(null) // id del proyecto con el desglose a la vista
  const costos = useRecurso(
    () => costosApi.desviaciones({ umbral_advertencia: umbrales.advertencia, umbral_critico: umbrales.critico }),
    [umbrales.advertencia, umbrales.critico],
    { mensaje: 'No se pudieron cargar los costos.' },
  )

  const consolidar = (p) =>
    costos.ejecutar(() => costosApi.consolidar(p.id), {
      exito: `Costo de ${p.codigo} consolidado.`,
      error: 'No se pudo consolidar el costo del proyecto.',
    })

  const proyectos = (costos.datos?.proyectos ?? []).filter(
    (p) =>
      coincide(filtros.buscar, p.codigo, p.nombre) &&
      (!filtros.estado || p.estado === filtros.estado) &&
      (!filtros.semaforo || p.semaforo === filtros.semaforo),
  )
  const ultima = costos.datos?.ultima_consolidacion
  const pag = usePaginacion(proyectos, { clave: JSON.stringify(filtros) })

  const opciones = (id, etiqueta, campo, valores, todos) => (
    <div>
      <label htmlFor={id} className="label">{etiqueta}</label>
      <select id={id} className="input" value={filtros[campo]} onChange={(e) => cambiar(campo, e.target.value)}>
        <option value="">{todos}</option>
        {valores.map(([v, texto]) => <option key={v} value={v}>{texto}</option>)}
      </select>
    </div>
  )

  const umbral = (id, etiqueta, campo) => (
    <div>
      <label htmlFor={id} className="label">{etiqueta}</label>
      <input
        id={id} type="number" min="0" step="1" className="input tabular-nums" data-ajuste=""
        value={umbrales[campo]} onChange={(e) => setUmbrales((u) => ({ ...u, [campo]: e.target.value }))}
      />
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        accion={<BotonActualizar onClick={costos.recargar} />}
        title="Costos por proyecto"
        subtitle={`Costo real consolidado frente al presupuesto${ultima ? ` · Última consolidación: ${fmtFechaHora(ultima)}` : ''}`}
      />

      {costos.error && <AlertaFormulario mensaje={costos.error} />}
      {costos.aviso && <AlertaFormulario tipo="aviso" mensaje={costos.aviso} />}

      <FiltrosDesplegable titulo="Filtrar costos" ariaLabel="Filtros de costos" activos={activos}>
        <div>
          <label htmlFor="cos-buscar" className="label">Proyecto</label>
          <input id="cos-buscar" type="search" className="input" placeholder="Nombre o código del proyecto"
            value={filtros.buscar} onChange={(e) => cambiar('buscar', e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {opciones('cos-estado', 'Estado', 'estado', Object.entries(ESTADOS), 'Todos')}
          {opciones('cos-semaforo', 'Semáforo', 'semaforo', Object.entries(SEMAFORO).map(([v, s]) => [v, s.label]), 'Todos')}
          {umbral('cos-advertencia', 'Umbral de advertencia (%)', 'advertencia')}
          {umbral('cos-critico', 'Umbral crítico (%)', 'critico')}
        </div>
      </FiltrosDesplegable>

      <section className="card overflow-hidden">
        {costos.datos === null ? (
          <p className="flex items-center gap-3 px-5 py-6 text-sm text-slate-500">
            {costos.error ? 'No hay datos para mostrar.' : <><IconoCargando /> Cargando…</>}
          </p>
        ) : proyectos.length === 0 ? (
          <p className="estado-vacio">
            {costos.datos.proyectos.length === 0 ? 'No tiene proyectos para consultar.' : 'Ningún proyecto coincide con los filtros.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="tabla-cabecera">
                <tr>
                  <th className="px-4 py-2 font-semibold">Proyecto</th>
                  <th className="px-4 py-2 text-right font-semibold">Presupuesto</th>
                  <th className="px-4 py-2 text-right font-semibold">Costo real</th>
                  <th className="px-4 py-2 font-semibold">Desviación</th>
                  <th className="px-4 py-2 font-semibold">Consolidado</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pag.visibles.map((p) => {
                  const s = SEMAFORO[p.semaforo] ?? SEMAFORO.SIN_DATOS
                  const visible = abierto === p.id && !p.sin_datos
                  return (
                    <Fragment key={p.id}>
                      <tr className="align-middle">
                        <td className="px-4 py-2">
                          <NombreProyecto nombre={p.nombre} codigo={`${p.codigo} · ${ESTADOS[p.estado] ?? p.estado}`} />
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-slate-700">{fmtCOP(p.presupuesto_inicial)}</td>
                        <td className="px-4 py-2 text-right tabular-nums font-medium text-slate-800">
                          {p.costo_real === null ? '—' : fmtCOP(p.costo_real)}
                        </td>
                        <td className="px-4 py-2">
                          <span className={`badge ring-1 ${s.cls}`} title={p.advertencia ?? undefined}>
                            {p.desviacion_porcentaje === null
                              ? s.label
                              : `${p.desviacion_porcentaje > 0 ? '+' : ''}${p.desviacion_porcentaje}% · ${s.label}`}
                          </span>
                          {p.desviacion_porcentaje !== null && <Barra pct={p.desviacion_porcentaje} cls={s.barra} />}
                        </td>
                        <td className="px-4 py-2 text-xs text-slate-500">
                          {p.consolidado_en ? fmtFechaHora(p.consolidado_en) : 'Nunca'}
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex justify-end gap-2">
                            {!p.sin_datos && (
                              <button type="button" className="btn-accion btn-accion-editar" aria-expanded={visible}
                                aria-label={`${visible ? 'Ocultar' : 'Ver'} desglose de ${p.nombre}`}
                                onClick={() => setAbierto(visible ? null : p.id)}>
                                {visible ? 'Ocultar' : 'Desglose'}
                              </button>
                            )}
                            {/* El corte final de un proyecto finalizado es definitivo. */}
                            {puedeConsolidar && !(p.estado === 'FINALIZADO' && !p.sin_datos) && (
                              <button type="button" className="btn-accion btn-accion-plan" onClick={() => consolidar(p)}>
                                Consolidar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {visible && (
                        <tr className="bg-slate-50/60">
                          <td colSpan={6} className="px-4 py-3"><Desglose proyecto={p} /></td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <Paginacion paginacion={pag} />
      </section>

      <p className="text-xs text-slate-500">
        Desviación = (costo real − presupuesto) / presupuesto × 100, sobre el último corte de cada proyecto. El costo
        real suma materiales despachados menos devoluciones aptas, servicios externos contratados y órdenes de compra aprobadas.
      </p>
    </div>
  )
}
