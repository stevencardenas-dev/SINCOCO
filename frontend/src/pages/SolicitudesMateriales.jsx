import IconoCargando from '../components/IconoCargando.jsx'
import { useEffect, useState } from 'react'
import { CheckIcon, ClipboardDocumentListIcon, DocumentTextIcon, NoSymbolIcon, PlusIcon, TrashIcon, TruckIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import BotonActualizar from '../components/BotonActualizar.jsx'
import AlertaFormulario from '../components/AlertaFormulario.jsx'
import Modal from '../components/Modal.jsx'
import ModalFormulario from '../components/ModalFormulario.jsx'
import FiltrosDesplegable from '../components/FiltrosDesplegable.jsx'
import Paginacion from '../components/Paginacion.jsx'
import { TablaFicha } from '../components/Ficha.jsx'
import { useFiltros } from '../hooks/useFiltros'
import { usePaginacion } from '../hooks/usePaginacion'
import { coincide } from '../lib/busqueda.js'
import { useAuth } from '../context/AuthContext.jsx'
import { solicitudesMaterialesApi } from '../services/solicitudesMateriales'
import { notificacionesApi } from '../services/notificaciones'
import { salidasMaterialesApi } from '../services/salidasMateriales'
import { mensajeError } from '../lib/errores'
import { proyectosApi } from '../services/proyectos'
import { actividadesApi } from '../services/actividades'
import { herramientasApi } from '../services/herramientas'
import { useRecurso } from '../hooks/useRecurso'
import { fmtFecha } from '../lib/format.js'
import SelectBuscable from '../components/SelectBuscable.jsx'

/**
 * Solicitudes de materiales (HU-08 · HU-36 · HU-26), en dos entradas con la
 * misma pantalla:
 *  - Solicitudes → Materiales: el maestro de obra (y el administrador) piden
 *    materiales para una actividad y siguen su estado.
 *  - Materiales → Despachos (`despachos`): bodega y el administrador aprueban,
 *    rechazan, despachan (solo aquí) y cancelan saldos.
 * Estados: pendiente, aprobada, despachada (parcial/total), rechazada y cancelada.
 */
const ESTADOS = {
  PENDIENTE: 'bg-amber-50 text-amber-700 ring-amber-200',
  APROBADA: 'bg-sky-50 text-sky-700 ring-sky-200',
  APROBADA_PARCIAL: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  RECHAZADA: 'bg-red-50 text-red-700 ring-red-200',
  DESPACHADA_PARCIAL: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  DESPACHADA_TOTAL: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  CANCELADA: 'bg-slate-100 text-slate-500 ring-slate-200',
}
// HU-36: estados desde los que se puede despachar (incluido el saldo de una aprobación parcial).
const ESTADOS_DESPACHABLES = ['APROBADA', 'APROBADA_PARCIAL', 'DESPACHADA_PARCIAL']
const LINEA = { material_id: '', cantidad: '' }
// Lo aprobado que aún no se despacha de una línea (redondeado a 2 decimales como en la base).
const pendienteDespacho = (d) => Math.max(0, Math.round((Number(d.cantidad_aprobada) - Number(d.cantidad_despachada)) * 100) / 100)
// Cantidad que se propone despachar: lo aprobado que falta o, si ya salió todo lo aprobado, el saldo pendiente.
const sugeridoDespacho = (d) => pendienteDespacho(d) || Math.max(0, Number(d.por_despachar) || 0)
const FILTROS_VACIOS = { buscar: '', estado: '', proyecto: '', desde: '' }
const VACIO = { proyecto_id: '', actividad_id: '', fecha_requerida: '', observaciones: '' }

export default function SolicitudesMateriales({ pestanas, despachos = false }) {
  const { puede } = useAuth()
  // En Despachos no se piden materiales: solo se atienden.
  const puedeCrear = !despachos && puede('solicitudes_materiales.crear')
  const puedeResolver = puede('solicitudes_materiales.resolver')
  // El despacho solo se hace desde Materiales → Despachos.
  const puedeDespachar = despachos && puedeResolver
  const [form, setForm] = useState(VACIO)
  const [lineas, setLineas] = useState([{ ...LINEA }])
  const [actividades, setActividades] = useState([])
  const [error, setError] = useState('')
  const [excesos, setExcesos] = useState([]) // materiales que superan lo presupuestado (CU-08 Alt 1)
  const [confirmaExceso, setConfirmaExceso] = useState(false)
  const [aviso, setAviso] = useState('')
  const [verConstancia, setVerConstancia] = useState(false) // tras un despacho: enlace a la constancia (Movimientos → Salidas)
  const [guardando, setGuardando] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const controles = useFiltros(FILTROS_VACIOS)
  const { filtros } = controles
  const [aprobando, setAprobando] = useState(null) // { solicitud, cantidades }
  const [despachando, setDespachando] = useState(null) // { solicitud, almacen, trabajador, cantidades }
  const [detalleId, setDetalleId] = useState(null) // solicitud abierta en la ventana de detalle
  const [rechazando, setRechazando] = useState(null) // { solicitud, motivo }
  const [cancelandoSaldo, setCancelandoSaldo] = useState(null) // { solicitud, motivo }
  const [errorAccion, setErrorAccion] = useState('')
  const solicitudes = useRecurso(() => solicitudesMaterialesApi.listar(), [], { mensaje: 'No se pudieron cargar las solicitudes.' })
  const materiales = useRecurso(() => (puedeCrear ? solicitudesMaterialesApi.catalogo() : Promise.resolve([])), [puedeCrear], { mensaje: 'No se pudieron cargar los materiales.' })
  const notificaciones = useRecurso(() => notificacionesApi.listar({ soloNoLeidas: true }), [], { mensaje: 'No se pudieron cargar las notificaciones.' })
  const proyectos = useRecurso(() => proyectosApi.listar(), [], { mensaje: 'No se pudieron cargar los proyectos.' })
  const almacenes = useRecurso(() => (puedeResolver ? herramientasApi.almacenes() : Promise.resolve([])), [puedeResolver], { mensaje: 'No se pudieron cargar los almacenes.' })
  const trabajadores = useRecurso(() => (puedeResolver ? solicitudesMaterialesApi.trabajadores() : Promise.resolve([])), [puedeResolver], { mensaje: 'No se pudieron cargar los trabajadores.' })
  // HU-26: existencia por almacén, para ver cuánto hay en el almacén de origen antes de despachar.
  const existencias = useRecurso(() => (puedeResolver && puede('salidas_materiales.listar') ? salidasMaterialesApi.existencias() : Promise.resolve([])), [puedeResolver], { mensaje: 'No se pudo cargar la existencia por almacén.' })

  useEffect(() => {
    if (!form.proyecto_id) { setActividades([]); return }
    actividadesApi.listar({ proyecto_id: form.proyecto_id }).then(setActividades).catch(() => setActividades([]))
  }, [form.proyecto_id])

  const cambiarLinea = (i, campo) => (e) => { setLineas(lineas.map((l, j) => (j === i ? { ...l, [campo]: e.target.value } : l))); setError(''); setExcesos([]); setConfirmaExceso(false) }
  const marcarLeida = (n) => notificaciones.ejecutar(() => notificacionesApi.marcarLeida(n.id), {
    exito: 'Notificación marcada como leída.',
    error: 'No se pudo marcar la notificación.',
  })
  const marcarTodasLeidas = () =>
    notificaciones.ejecutar(() => notificacionesApi.marcarTodas(), {
      exito: 'Notificaciones marcadas como leídas.',
      error: 'No se pudieron marcar las notificaciones.',
    })

  const enviar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setAviso('')
    try {
      const { solicitud } = await solicitudesMaterialesApi.crear({
        ...form, observaciones: form.observaciones.trim(), detalles: lineas, confirmar_exceso: confirmaExceso,
      })
      setAviso(`Solicitud ${solicitud.codigo} registrada${solicitud.excede_presupuesto ? ' (excede lo presupuestado)' : ''}: bodega fue notificada.`)
      setForm(VACIO)
      setLineas([{ ...LINEA }])
      setExcesos([])
      setConfirmaExceso(false)
      setAbierto(false)
      await solicitudes.recargar()
    } catch (err) {
      const data = err?.response?.data
      if (data?.codigo === 'EXCEDE_PRESUPUESTO') {
        // CU-08 Alt 1: se alerta y se exige confirmar (con justificación) antes de continuar.
        setExcesos(data.excesos ?? [])
        setConfirmaExceso(false)
        setError('')
      } else {
        setError(mensajeError(err, 'No se pudo registrar la solicitud.'))
      }
    } finally {
      setGuardando(false)
    }
  }

  const accion = (fn, s, texto) =>
    solicitudes.ejecutar(() => fn(s.id), { exito: `${texto} ${s.codigo}.`, error: 'No se pudo completar la acción.' })

  const confirmar = async (fn, cerrar, mensaje, constancia = false) => {
    try {
      const r = await fn()
      cerrar()
      setErrorAccion('')
      setError('')
      setAviso(typeof mensaje === 'function' ? mensaje(r) : (mensaje ?? ''))
      setVerConstancia(constancia)
      await Promise.all([solicitudes.recargar(), existencias.recargar()])
    } catch (err) {
      setErrorAccion(mensajeError(err, 'No se pudo completar la acción.'))
    }
  }

  const abrirAprobar = (s) => {
    setErrorAccion('')
    // Por defecto se propone aprobar lo solicitado, sin pasar de la existencia; lo demás queda como saldo.
    setAprobando({
      solicitud: s,
      cantidades: Object.fromEntries(s.detalles.map((d) => [d.id, String(Math.min(Number(d.cantidad_solicitada), Number(d.existencia_total)))])),
      observaciones: {},
    })
  }

  const filtradas = (solicitudes.datos ?? []).filter((s) =>
    coincide(filtros.buscar, s.codigo, s.proyecto, s.actividad, s.solicitante, ...s.detalles.map((d) => `${d.material_codigo} ${d.material}`))
    && (!filtros.estado || s.estado === filtros.estado)
    && (!filtros.proyecto || s.proyecto === filtros.proyecto)
    && (!filtros.desde || String(s.fecha_solicitud).slice(0, 10) >= filtros.desde))
  const proyectosFila = [...new Set((solicitudes.datos ?? []).map((s) => s.proyecto).filter(Boolean))].sort()
  const detalle = detalleId === null ? null : ((solicitudes.datos ?? []).find((s) => s.id === detalleId) ?? null)
  const paginacion = usePaginacion(filtradas, { clave: JSON.stringify(filtros) })

  const acciones = (s) => (
    <>
              {puedeResolver && s.estado === 'PENDIENTE' && (
                <>
                  <button type="button" data-conserva-detalle className="btn-primary inline-flex items-center gap-1.5 text-xs" onClick={() => abrirAprobar(s)}><CheckIcon className="h-4 w-4" aria-hidden="true" /> Aprobar</button>
                  <button type="button" data-conserva-detalle className="btn-ghost inline-flex items-center gap-1.5 text-xs" onClick={() => { setErrorAccion(''); setRechazando({ solicitud: s, motivo: '' }) }}><XMarkIcon className="h-4 w-4" aria-hidden="true" /> Rechazar</button>
                </>
              )}
              {puedeDespachar && ESTADOS_DESPACHABLES.includes(s.estado) && (
                <button type="button" data-conserva-detalle className="btn-primary inline-flex items-center gap-1.5 text-xs" onClick={() => { setErrorAccion(''); setDespachando({ solicitud: s, almacen: '', trabajador: '', cantidades: Object.fromEntries(s.detalles.map((d) => [d.id, String(sugeridoDespacho(d))])) }) }}>
                  <TruckIcon className="h-4 w-4" aria-hidden="true" /> {s.detalles.some((d) => d.saldo_pendiente > 0) ? 'Despachar (incluye el saldo)' : 'Despachar'}
                </button>
              )}
              {puedeResolver && ESTADOS_DESPACHABLES.includes(s.estado) && s.detalles.some((d) => d.por_despachar > 0) && (
                <button type="button" data-conserva-detalle className="btn-ghost inline-flex items-center gap-1.5 text-xs" onClick={() => { setErrorAccion(''); setCancelandoSaldo({ solicitud: s, motivo: '' }) }}><NoSymbolIcon className="h-4 w-4" aria-hidden="true" /> Cancelar saldo</button>
              )}
              {(s.estado === 'PENDIENTE' || s.estado === 'APROBADA' || s.estado === 'APROBADA_PARCIAL') && (
                <button type="button" className="btn-ghost inline-flex items-center gap-1.5 text-xs" onClick={() => accion(solicitudesMaterialesApi.cancelar, s, 'Cancelada')}><TrashIcon className="h-4 w-4" aria-hidden="true" /> Cancelar solicitud</button>
              )}
    </>
  )

  // Despacho: existencia del material en el almacén elegido y cantidades sugeridas (lo que falta, sin pasar de lo que hay).
  const disponibleDespacho = (d, almacen) => (almacen
    ? Number((existencias.datos ?? []).find((x) => String(x.almacen_id) === String(almacen) && x.material_id === d.material_id)?.existencia ?? 0)
    : null)
  const elegirAlmacenDespacho = (almacen) => setDespachando((p) => ({
    ...p,
    almacen,
    cantidades: Object.fromEntries(p.solicitud.detalles.filter((d) => d.por_despachar > 0)
      .map((d) => [d.id, Math.min(sugeridoDespacho(d), disponibleDespacho(d, almacen) ?? Infinity)])),
  }))

  const insignias = (s) => (
    <>
      <span className={`badge ring-1 ${ESTADOS[s.estado] ?? ''}`}>{s.estado.replace('_', ' ')}{s.estado === 'DESPACHADA_TOTAL' && s.saldo_cancelado ? ' · saldo cancelado' : ''}</span>
      {Boolean(s.excede_presupuesto) && <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">Excede lo presupuestado</span>}
    </>
  )

  const tablaMateriales = (s) => {
    const resuelta = s.estado !== 'PENDIENTE' && s.estado !== 'RECHAZADA'
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="tabla-cabecera">
              <th className="py-2 pr-3 font-medium">Material</th>
              <th className="px-3 py-2 text-right font-medium">Solicitado</th>
              <th className="px-3 py-2 text-right font-medium">Aprobado</th>
              <th className="px-3 py-2 text-right font-medium">Despachado</th>
              <th className="py-2 pl-3 text-right font-medium">Pendiente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {s.detalles.map((d) => {
              const base = Number(d.cantidad_aprobada) || 0
              const pct = base > 0 ? Math.min(100, Math.round((Number(d.cantidad_despachada) / base) * 100)) : 0
              return (
                <tr key={d.id}>
                  <td className="py-2 pr-3">
                    <span className="font-medium text-slate-800">{d.material}</span>
                    <span className="block text-xs text-slate-400">{d.material_codigo} · {d.unidad_medida}</span>
                    {d.observacion_aprobacion && <span className="block text-xs text-slate-500">Bodega: {d.observacion_aprobacion}</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">{d.cantidad_solicitada}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">{resuelta ? d.cantidad_aprobada : '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                    {resuelta ? (
                      <>
                        {d.cantidad_despachada}
                        <span className="ml-auto mt-1 block h-1.5 w-20 rounded-full bg-slate-100">
                          <span className="block h-1.5 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                        </span>
                      </>
                    ) : '—'}
                  </td>
                  <td className={`py-2 pl-3 text-right tabular-nums ${resuelta && d.saldo_pendiente > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'}`}>
                    {resuelta ? d.saldo_pendiente : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  const notas = (s) => (
    <>
      {s.observaciones && <p className="text-xs text-slate-500">{s.observaciones}</p>}
      {Boolean(s.saldo_cancelado) && <p className="text-xs text-slate-500">Saldo cancelado por bodega: {s.saldo_cancelado_observacion}</p>}
    </>
  )

  // Avance de despacho: lo despachado sobre lo aprobado, sumando todas las líneas de la solicitud.
  const avanceDespacho = (s) => {
    const aprobado = s.detalles.reduce((t, d) => t + (Number(d.cantidad_aprobada) || 0), 0)
    const despachado = s.detalles.reduce((t, d) => t + (Number(d.cantidad_despachada) || 0), 0)
    return aprobado > 0 ? Math.min(100, Math.round((despachado / aprobado) * 100)) : null
  }

  // Lista en tabla (como Proyectos): una fila por solicitud, con ficha en celular y el detalle en una ventana.
  const tabla = () => (
    <div className="card overflow-hidden">
      <TablaFicha
        filas={paginacion.visibles}
        minWidth="md:min-w-[760px]"
        filaClase={() => 'transition hover:bg-slate-50/70'}
        ficha={{
          titulo: (s) => s.codigo,
          subtitulo: (s) => s.proyecto,
          extras: (s) => [
            ['Solicitó', s.solicitante],
            ['Fecha', fmtFecha(s.fecha_solicitud)],
          ],
        }}
        columnas={[
          {
            titulo: 'Solicitud',
            movil: true,
            celda: (s) => (
              <>
                <p className="font-semibold text-slate-900">{s.codigo}</p>
                <p className="text-xs text-slate-400">{s.proyecto}{s.actividad ? ' · ' + s.actividad : ''}</p>
              </>
            ),
            valor: (s) => s.codigo,
          },
          {
            titulo: 'Solicitó',
            tdClase: 'text-slate-600',
            celda: (s) => (
              <>
                <p>{s.solicitante}</p>
                <p className="text-xs text-slate-400">{fmtFecha(s.fecha_solicitud)}</p>
              </>
            ),
            orden: (s) => s.fecha_solicitud,
          },
          { titulo: 'Estado', movil: true, celda: (s) => <div className="flex flex-wrap items-center gap-1">{insignias(s)}</div>, valor: (s) => s.estado },
          {
            titulo: 'Despacho',
            thClase: 'md:w-36',
            celda: (s) => {
              const avance = avanceDespacho(s)
              if (avance === null) return <span className="text-xs text-slate-400">—</span>
              return (
                <div className="flex items-center gap-2">
                  <div className="h-2 w-16 overflow-hidden rounded-full bg-brand-100">
                    <div className="h-full rounded-full bg-accent-500 transition-all" style={{ width: `${avance}%` }} />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-slate-600">{avance}%</span>
                </div>
              )
            },
            valor: (s) => avanceDespacho(s) ?? -1,
          },
          {
            titulo: 'Detalle',
            acciones: true,
            celda: (s) => (
              <button type="button" className="btn-accion btn-accion-plan" onClick={() => setDetalleId(s.id)}>
                <ClipboardDocumentListIcon className="h-4 w-4" /> {despachos ? 'Ver materiales' : 'Ver'}
              </button>
            ),
          },
        ]}
      />
    </div>
  )


  return (
    <div className="space-y-6">
      <PageHeader accion={<BotonActualizar onClick={solicitudes.recargar} />} title={despachos ? 'Despachos de materiales' : 'Solicitud de materiales'} subtitle={despachos ? 'Apruebe las solicitudes, despache y cierre los saldos pendientes' : 'Pida materiales al inventario para una actividad y siga su aprobación y despacho'}>
        {puedeCrear && (
          <button type="button" className="btn-primary" onClick={() => { setAviso(''); setError(''); setAbierto(true) }}>
            <PlusIcon className="h-5 w-5" /> Nueva solicitud
          </button>
        )}
      </PageHeader>
      {pestanas}
      {solicitudes.error && <AlertaFormulario mensaje={solicitudes.error} />}
      {solicitudes.aviso && <AlertaFormulario tipo="aviso" mensaje={solicitudes.aviso} />}
      {aviso && <AlertaFormulario tipo="aviso" mensaje={aviso} />}
      {aviso && verConstancia && puede('salidas_materiales.listar') && (
        <Link to="/movimientos?tab=salidas" className="btn-ghost inline-flex items-center gap-1.5 text-sm">
          <DocumentTextIcon className="h-4 w-4" aria-hidden="true" /> Ver constancia del despacho
        </Link>
      )}
      {materiales.error && <AlertaFormulario mensaje={materiales.error} />}
      {trabajadores.error && <AlertaFormulario mensaje={trabajadores.error} />}
      {notificaciones.error && <AlertaFormulario mensaje={notificaciones.error} />}
      {notificaciones.aviso && <AlertaFormulario tipo="aviso" mensaje={notificaciones.aviso} />}

      {(notificaciones.datos ?? []).length > 0 && (
        <section aria-label="Notificaciones" className="card space-y-2 border-sky-200 border-l-4 border-l-sky-500 bg-sky-100 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-800">
              Notificaciones sin leer
            </p>
            <button type="button" className="btn-ghost text-xs" onClick={marcarTodasLeidas}>
              <CheckIcon className="h-4 w-4" aria-hidden="true" /> Marcar todas como leídas
            </button>
          </div>
          {notificaciones.datos.map((n) => (
            <div key={n.id} className="flex flex-wrap items-start justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold text-slate-800">{n.titulo}</p>
                <p className="text-xs text-slate-600">{n.mensaje}</p>
              </div>
              <button type="button" className="btn-ghost text-xs" onClick={() => marcarLeida(n)}>Marcar como leída</button>
            </div>
          ))}
        </section>
      )}

      {puedeCrear && (
        <ModalFormulario abierto={abierto} titulo="Nueva solicitud de materiales" subtitulo="Bodega recibe el aviso para aprobarla" ancho="max-w-3xl"
          onGuardar={enviar} onCerrar={() => setAbierto(false)} guardando={guardando} error={error}
          deshabilitado={excesos.length > 0 && !confirmaExceso}
          textoGuardar="Solicitar materiales" textoGuardando="Enviando…" espaciado="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sm-proyecto" className="label">Proyecto</label>
            <SelectBuscable id="sm-proyecto" className="input" value={form.proyecto_id} required
              onChange={(e) => { setForm({ ...form, proyecto_id: e.target.value, actividad_id: '' }); setError(''); setExcesos([]); setConfirmaExceso(false) }}>
              <option value="">Seleccione…</option>
              {(proyectos.datos ?? []).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </SelectBuscable>
          </div>
          <div>
            <label htmlFor="sm-actividad" className="label">Actividad</label>
            <SelectBuscable id="sm-actividad" className="input" value={form.actividad_id} required disabled={!form.proyecto_id}
              onChange={(e) => { setForm({ ...form, actividad_id: e.target.value }); setError(''); setExcesos([]); setConfirmaExceso(false) }}>
              <option value="">{form.proyecto_id ? 'Seleccione…' : 'Elija primero el proyecto'}</option>
              {actividades.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
            </SelectBuscable>
          </div>
          <div>
            <label htmlFor="sm-fecha" className="label">Fecha requerida (opcional)</label>
            <input id="sm-fecha" type="date" className="input" value={form.fecha_requerida} onChange={(e) => setForm({ ...form, fecha_requerida: e.target.value })} />
          </div>
          <div>
            <label htmlFor="sm-obs" className="label">Observaciones</label>
            <input id="sm-obs" className="input" maxLength={500} required={excesos.length > 0} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} />
          </div>
          <div className="space-y-3 sm:col-span-2">
            <p className="label">Materiales</p>
            {lineas.map((l, i) => (
              <div key={i} className="grid items-end gap-3 sm:grid-cols-[3fr_1fr_auto]">
                <SelectBuscable aria-label="Material" className="input" value={l.material_id} onChange={cambiarLinea(i, 'material_id')} required>
                  <option value="">Seleccione…</option>
                  {(materiales.datos ?? []).map((m) => <option key={m.id} value={m.id}>{m.codigo} · {m.descripcion}</option>)}
                </SelectBuscable>
                <input aria-label="Cantidad" type="number" min="0.01" step="0.01" placeholder="Cantidad" className="input" value={l.cantidad} onChange={cambiarLinea(i, 'cantidad')} required />
                <button type="button" className="btn-ghost" aria-label="Quitar línea" disabled={lineas.length === 1} onClick={() => setLineas(lineas.filter((_, j) => j !== i))}>
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button type="button" className="btn-ghost text-xs" onClick={() => setLineas([...lineas, { ...LINEA }])}>
              <PlusIcon className="h-4 w-4" /> Agregar material
            </button>
          </div>
          {excesos.length > 0 && (
            <div role="alert" className="space-y-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 sm:col-span-2">
              <p className="font-semibold">Alerta: la cantidad solicitada supera lo presupuestado para la actividad.</p>
              <ul className="list-disc pl-5 text-xs">
                {excesos.map((x) => (
                  <li key={x.material_id}>{x.material}: presupuestado {x.presupuestado}, ya solicitado {x.ya_solicitado}, ahora solicita {x.solicitado}</li>
                ))}
              </ul>
              <label className="flex items-start gap-2 text-xs font-medium">
                <input type="checkbox" className="mt-0.5" checked={confirmaExceso} onChange={(e) => setConfirmaExceso(e.target.checked)} />
                <span>Confirmo que necesito esta cantidad adicional. Justifíquela en Observaciones; bodega lo verá al revisar.</span>
              </label>
            </div>
          )}
        </div>
        </ModalFormulario>
      )}

      <FiltrosDesplegable titulo="Buscar solicitudes" ariaLabel="Filtros de solicitudes de materiales" activos={controles.activos}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label htmlFor="sm-f-buscar" className="label">Búsqueda</label>
            <input id="sm-f-buscar" type="search" className="input" placeholder="Código, proyecto, actividad, solicitante o material"
              value={filtros.buscar} onChange={(e) => controles.cambiar('buscar', e.target.value)} />
          </div>
          <div>
            <label htmlFor="sm-f-estado" className="label">Estado</label>
            <select id="sm-f-estado" className="input" value={filtros.estado} onChange={(e) => controles.cambiar('estado', e.target.value)}>
              <option value="">Todos</option>
              {Object.keys(ESTADOS).map((k) => <option key={k} value={k}>{k.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sm-f-proyecto" className="label">Proyecto</label>
            <SelectBuscable id="sm-f-proyecto" className="input" value={filtros.proyecto} onChange={(e) => controles.cambiar('proyecto', e.target.value)}>
              <option value="">Todos</option>
              {proyectosFila.map((p) => <option key={p} value={p}>{p}</option>)}
            </SelectBuscable>
          </div>
          <div>
            <label htmlFor="sm-f-desde" className="label">Solicitada desde</label>
            <input id="sm-f-desde" type="date" className="input" value={filtros.desde} onChange={(e) => controles.cambiar('desde', e.target.value)} />
          </div>
        </div>
      </FiltrosDesplegable>

      <section className="space-y-3">
        {solicitudes.datos === null ? (
          <p className="card flex items-center gap-3 px-5 py-6 text-sm text-slate-500">
            <IconoCargando /> Cargando…
          </p>
        ) : filtradas.length === 0 ? (
          <p className="card px-5 py-6 text-sm text-slate-500">{solicitudes.datos.length === 0 ? 'No hay solicitudes de materiales.' : 'Ninguna solicitud coincide con los filtros.'}</p>
        ) : tabla()}
        {filtradas.length > 0 && <div className="card"><Paginacion paginacion={paginacion} /></div>}
      </section>

      <Modal abierto={aprobando !== null} titulo="Aprobar solicitud" subtitulo={aprobando?.solicitud.codigo} onCerrar={() => setAprobando(null)} lateral>
        {aprobando && (
          <>
            <p className="mb-3 text-xs text-slate-500">Ajuste lo que aprueba según el stock real: no puede superar lo solicitado ni la existencia. Lo que no apruebe queda como saldo pendiente y se avisa al solicitante. Una línea en cero exige observación.</p>
            {aprobando.solicitud.detalles.map((d) => {
              const tope = Math.min(Number(d.cantidad_solicitada), Number(d.existencia_total))
              const valor = aprobando.cantidades[d.id]
              const saldo = Math.round((Number(d.cantidad_solicitada) - Number(valor || 0)) * 100) / 100
              return (
                <div key={d.id} className="mb-3">
                  <label htmlFor={`ap-${d.id}`} className="label">{d.material} (solicitado {d.cantidad_solicitada}, existencia {d.existencia_total} {d.unidad_medida})</label>
                  <input id={`ap-${d.id}`} type="number" min="0" max={tope} step="0.01" className="input" value={valor}
                    onChange={(e) => setAprobando({ ...aprobando, cantidades: { ...aprobando.cantidades, [d.id]: e.target.value } })} />
                  {saldo > 0 && <p className="mt-1 text-xs text-amber-700">Saldo pendiente: {saldo} {d.unidad_medida}</p>}
                  {Number(valor) === 0 && (
                    <input aria-label={`Observación de ${d.material}`} placeholder="Observación (obligatoria si aprueba cero)" maxLength={500} className="input mt-2"
                      value={aprobando.observaciones[d.id] ?? ''}
                      onChange={(e) => setAprobando({ ...aprobando, observaciones: { ...aprobando.observaciones, [d.id]: e.target.value } })} />
                  )}
                </div>
              )
            })}
            {errorAccion && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{errorAccion}</p>}
            <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4">
              <button type="button" className="btn-primary" onClick={() => confirmar(
                () => solicitudesMaterialesApi.aprobar(aprobando.solicitud.id, {
                  detalles: aprobando.solicitud.detalles.map((d) => ({
                    detalle_id: d.id, cantidad_aprobada: Number(aprobando.cantidades[d.id]), observacion: (aprobando.observaciones[d.id] ?? '').trim() || undefined,
                  })),
                }), () => setAprobando(null), () => {
                  const parcial = aprobando.solicitud.detalles.some((d) => Number(aprobando.cantidades[d.id]) < Number(d.cantidad_solicitada))
                  return parcial
                    ? `Solicitud ${aprobando.solicitud.codigo} aprobada parcialmente: el resto queda como saldo pendiente y se avisó al solicitante.`
                    : `Solicitud ${aprobando.solicitud.codigo} aprobada: se avisó al solicitante.`
                })}><CheckIcon className="h-4 w-4" aria-hidden="true" /> Aprobar</button>
              <button type="button" className="btn-ghost" onClick={() => setAprobando(null)}>Cancelar</button>
            </div>
          </>
        )}
      </Modal>

      <Modal abierto={rechazando !== null} titulo="Rechazar solicitud" onCerrar={() => setRechazando(null)} lateral>
        {rechazando && (
          <>
            <label htmlFor="sm-motivo" className="label">Observación (obligatoria)</label>
            <textarea id="sm-motivo" className="input" rows={3} maxLength={500} value={rechazando.motivo} onChange={(e) => setRechazando({ ...rechazando, motivo: e.target.value })} />
            {errorAccion && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{errorAccion}</p>}
            <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4">
              <button type="button" className="btn-primary" onClick={() => confirmar(
                () => solicitudesMaterialesApi.rechazar(rechazando.solicitud.id, rechazando.motivo.trim()), () => setRechazando(null))}>Rechazar</button>
              <button type="button" className="btn-ghost" onClick={() => setRechazando(null)}>Cancelar</button>
            </div>
          </>
        )}
      </Modal>

      {/* HU-36: cancelar el saldo pendiente con una observación obligatoria. */}
      <Modal abierto={cancelandoSaldo !== null} titulo="Cancelar el saldo pendiente" onCerrar={() => setCancelandoSaldo(null)} lateral>
        {cancelandoSaldo && (
          <>
            <p className="mb-3 text-xs text-slate-500">La solicitud se cierra con lo despachado y se avisa al solicitante. Pendiente por despachar que se cancela:</p>
            <ul className="mb-3 list-disc pl-5 text-sm text-slate-700">
              {cancelandoSaldo.solicitud.detalles.filter((d) => d.por_despachar > 0).map((d) => (
                <li key={d.id}>{d.material}: {d.por_despachar} {d.unidad_medida}</li>
              ))}
            </ul>
            <label htmlFor="cs-motivo" className="label">Observación (obligatoria)</label>
            <textarea id="cs-motivo" className="input" rows={3} maxLength={500} value={cancelandoSaldo.motivo}
              onChange={(e) => setCancelandoSaldo({ ...cancelandoSaldo, motivo: e.target.value })} />
            {errorAccion && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{errorAccion}</p>}
            <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4">
              <button type="button" className="btn-primary" onClick={() => confirmar(
                () => solicitudesMaterialesApi.cancelarSaldo(cancelandoSaldo.solicitud.id, cancelandoSaldo.motivo.trim()), () => setCancelandoSaldo(null))}>Cancelar saldo</button>
              <button type="button" className="btn-ghost" onClick={() => setCancelandoSaldo(null)}>Volver</button>
            </div>
          </>
        )}
      </Modal>

      <Modal abierto={despachando !== null} titulo="Despachar materiales" subtitulo={despachando?.solicitud.codigo} onCerrar={() => setDespachando(null)} lateral>
        {despachando && (
          <>
            <p className="mb-3 text-xs text-slate-500">Indique cuánto despachar de cada material: por defecto lo aprobado que falta, y puede sumar el saldo pendiente si ya hay existencia. La solicitud se cierra cuando sale todo lo solicitado.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="dp-almacen" className="label">Almacén de origen</label>
                <SelectBuscable id="dp-almacen" className="input" value={despachando.almacen} onChange={(e) => elegirAlmacenDespacho(e.target.value)}>
                  <option value="">Seleccione…</option>
                  {(almacenes.datos ?? []).map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </SelectBuscable>
              </div>
              <div>
                <label htmlFor="dp-trabajador" className="label">Entregado a</label>
                <SelectBuscable id="dp-trabajador" className="input" value={despachando.trabajador} onChange={(e) => setDespachando({ ...despachando, trabajador: e.target.value })}>
                  <option value="">Seleccione…</option>
                  {(trabajadores.datos ?? []).map((t) => <option key={t.id} value={t.id}>{t.nombres} {t.apellidos}</option>)}
                </SelectBuscable>
              </div>
            </div>
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="tabla-cabecera">
                  <tr>
                    <th className="px-3 py-2 font-medium">Material</th>
                    <th className="px-3 py-2 text-right font-medium">Por despachar</th>
                    <th className="px-3 py-2 text-right font-medium">En este almacén</th>
                    <th className="px-3 py-2 text-right font-medium">Cantidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {despachando.solicitud.detalles.filter((d) => d.por_despachar > 0).map((d) => {
                    const hay = disponibleDespacho(d, despachando.almacen)
                    const sinStock = hay !== null && hay <= 0
                    return (
                      <tr key={d.id} className={sinStock ? 'bg-slate-50/70 text-slate-400' : 'text-slate-800'}>
                        <td className="px-3 py-2">
                          <span className="block font-medium">{d.material}</span>
                          <span className="block text-xs text-slate-400">
                            Aprobado pendiente {pendienteDespacho(d)} · saldo pendiente {d.saldo_pendiente} · en todas las bodegas {d.existencia_total} {d.unidad_medida}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{d.por_despachar}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {hay === null ? '—' : hay}
                          {sinStock && <span className="block text-xs font-medium text-amber-600">Sin existencia aquí</span>}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input aria-label={'Cantidad a despachar de ' + d.material} type="number" min="0" step="0.01" disabled={sinStock}
                            max={hay === null ? d.por_despachar : Math.min(d.por_despachar, hay)} className="input ml-auto w-24 text-right"
                            value={despachando.cantidades[d.id] ?? ''}
                            onChange={(e) => setDespachando({ ...despachando, cantidades: { ...despachando.cantidades, [d.id]: e.target.value } })} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {despachando.almacen && despachando.solicitud.detalles.some((d) => d.por_despachar > 0 && disponibleDespacho(d, despachando.almacen) <= 0) && (
              <p className="mt-2 text-xs text-amber-700">
                Los materiales sin existencia en este almacén quedan en 0: despáchelos en otra pasada desde la bodega donde estén.
              </p>
            )}
            {errorAccion && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{errorAccion}</p>}
            <div className="mt-4 flex gap-3 border-t border-slate-100 pt-4">
              <button type="button" className="btn-primary" onClick={() => confirmar(
                () => solicitudesMaterialesApi.despachar(despachando.solicitud.id, {
                  almacen_origen_id: despachando.almacen, entregado_a_trabajador_id: despachando.trabajador,
                  detalles: despachando.solicitud.detalles.filter((d) => d.por_despachar > 0)
                    .map((d) => ({ detalle_id: d.id, cantidad: Number(despachando.cantidades[d.id] || 0) })),
                }), () => setDespachando(null),
                (r) => `Despacho de ${despachando.solicitud.codigo} registrado: la existencia se descontó del almacén y la constancia quedó en Movimientos → Salidas.${r?.estado === 'DESPACHADA_TOTAL' ? ' La solicitud quedó despachada en su totalidad.' : ' Aún queda material por despachar.'}`,
                true)}><TruckIcon className="h-4 w-4" aria-hidden="true" /> Despachar</button>
              <button type="button" className="btn-ghost" onClick={() => setDespachando(null)}>Cancelar</button>
            </div>
          </>
        )}
      </Modal>

      {/* Detalle de la solicitud: materiales con su avance de despacho y las acciones disponibles. */}
      <Modal abierto={detalle !== null} titulo={detalle?.codigo ?? ''} subtitulo="Materiales de la solicitud" onCerrar={() => setDetalleId(null)} lateral>
        {detalle && (
          <div className="space-y-4">
            {detalle.fecha_requerida && (
              <p className="text-xs text-slate-500">Requerida para el <strong className="font-medium text-slate-700">{fmtFecha(detalle.fecha_requerida)}</strong></p>
            )}
            {notas(detalle)}
            {tablaMateriales(detalle)}
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 empty:hidden"
              onClick={(e) => { const b = e.target.closest('button'); if (b && !b.hasAttribute('data-conserva-detalle')) setDetalleId(null) }}>
              {acciones(detalle)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
