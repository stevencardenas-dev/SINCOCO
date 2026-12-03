import IconoCargando from './IconoCargando.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUturnLeftIcon, CalendarDaysIcon, ExclamationTriangleIcon, InformationCircleIcon, UserIcon, WrenchIcon, WrenchScrewdriverIcon } from '@heroicons/react/24/outline'
import Modal from './Modal.jsx'
import ModalFormulario from './ModalFormulario.jsx'
import TablaSolicitudes from './TablaSolicitudes.jsx'
import Paginacion from './Paginacion.jsx'
import { usePaginacion } from '../hooks/usePaginacion.js'
import { useAuth } from '../context/AuthContext.jsx'
import BotonActualizar from './BotonActualizar.jsx'
import AlertaFormulario from './AlertaFormulario.jsx'
import PageHeader from './PageHeader.jsx'
import { TablaFicha } from './Ficha.jsx'
import { prestamosHerramientasApi } from '../services/prestamosHerramientas'
import { solicitudesHerramientasApi } from '../services/solicitudesHerramientas'
import { useRecurso } from '../hooks/useRecurso'
import { fmtFecha } from '../lib/format.js'
import { mensajeError } from '../lib/errores'
import SelectBuscable from './SelectBuscable.jsx'

/**
 * HU-11 panel de préstamos para bodega (pestañas de Herramientas).
 * `vista="prestamos"` lista las solicitudes de los maestros de obra que esperan
 * aprobación y entrega; `vista="entregados"` lista los préstamos ya registrados
 * (con su devolución). Cada vista es una sola tabla, no dos en la misma sección.
 */
const ESTADOS_PRESTAMO = {
  ACTIVO: 'bg-sky-50 text-sky-700 ring-sky-200',
  DEVUELTO: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  ATRASADO: 'bg-red-50 text-red-700 ring-red-200',
  CON_NOVEDAD: 'bg-amber-50 text-amber-700 ring-amber-200',
}
// HU-12: condiciones con que vuelve la herramienta; las dos últimas exigen observación y generan una incidencia.
const CONDICIONES = [
  ['EXCELENTE', 'Excelente'], ['BUENO', 'Bueno'], ['REGULAR', 'Regular'], ['DANIADA', 'Dañada'], ['PERDIDA', 'Perdida'],
]
const CON_NOVEDAD = ['DANIADA', 'PERDIDA']
const insignia = (mapa, valor) => (
  <span className={`badge badge-tabla ring-1 ${mapa[valor] ?? 'bg-slate-100 text-slate-500 ring-slate-200'}`}>{valor}</span>
)

const Cargando = () => (
  <p className="flex items-center gap-3 px-5 py-6 text-sm text-slate-500">
    <IconoCargando /> Cargando…
  </p>
)

/** Resumen del préstamo sobre el que actúa un formulario (herramienta, trabajador y fecha estimada). */
const ResumenPrestamo = ({ prestamo }) => (
  <dl className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
    <div className="flex items-center gap-2 text-slate-800">
      <WrenchIcon className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
      <dt className="sr-only">Herramienta</dt>
      <dd className="font-semibold">{prestamo.herramienta} <span className="font-normal text-slate-500">({prestamo.codigo_serial})</span></dd>
    </div>
    <div className="flex items-center gap-2 text-slate-600">
      <UserIcon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <dt className="sr-only">Trabajador</dt>
      <dd>{prestamo.trabajador}</dd>
    </div>
    <div className="flex items-center gap-2 text-slate-600">
      <CalendarDaysIcon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <dt className="sr-only">Devolución estimada</dt>
      <dd>Devolución estimada {fmtFecha(prestamo.fecha_estimada_devolucion)}</dd>
    </div>
  </dl>
)

/** Nota con icono bajo los campos de un formulario. */
const Nota = ({ children, aviso = false }) => (
  <p className={`flex items-start gap-2 text-xs ${aviso ? 'text-amber-700' : 'text-slate-500'}`}>
    {aviso
      ? <ExclamationTriangleIcon className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
      : <InformationCircleIcon className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />}
    <span>{children}</span>
  </p>
)

export default function PrestamosHerramientas({ pestanas, vista = 'prestamos' }) {
  const verSolicitudes = vista !== 'entregados'
  const { puede } = useAuth()
  const puedeResolver = puede('solicitudes_herramientas.resolver')
  const puedeEntregar = puede('prestamos_herramientas.crear')
  const puedeReemplazar = puede('prestamos_herramientas.reemplazar')
  const puedeDevolver = puede('prestamos_herramientas.devolver')
  // HU-12: devolución de una herramienta prestada.
  const [devolucion, setDevolucion] = useState(null) // { prestamo, condicion, fecha, observaciones }
  const [errorDevolucion, setErrorDevolucion] = useState('')
  const [guardandoDevolucion, setGuardandoDevolucion] = useState(false)
  const [avisoDevolucion, setAvisoDevolucion] = useState('')
  // HU-35: avería de una herramienta prestada y su reemplazo.
  const [averia, setAveria] = useState(null) // { prestamo, novedad, reemplazo, opciones }
  const [errorAveria, setErrorAveria] = useState('')
  const [guardandoAveria, setGuardandoAveria] = useState(false)
  const [avisoAveria, setAvisoAveria] = useState('')
  const [sugerirSolicitud, setSugerirSolicitud] = useState(false)
  const avisoAveriaRef = useRef(null)
  const [porEntregarSol, setPorEntregarSol] = useState(null)
  const [entrega, setEntrega] = useState({ fecha_estimada_devolucion: '', observaciones: '' })
  const [errorEntrega, setErrorEntrega] = useState('')
  const [guardandoEntrega, setGuardandoEntrega] = useState(false)
  const [avisoEntrega, setAvisoEntrega] = useState('')
  const [porRechazar, setPorRechazar] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [errorRechazo, setErrorRechazo] = useState('')
  const sol = useRecurso(() => solicitudesHerramientasApi.listar(), [], { mensaje: 'No se pudieron cargar las solicitudes.' })
  const pre = useRecurso(() => prestamosHerramientasApi.listar(), [], { mensaje: 'No se pudieron cargar los préstamos.' })

  const porEntregar = (sol.datos ?? []).filter((s) => s.estado === 'PENDIENTE' || s.estado === 'APROBADA')
  const paginacionEntrega = usePaginacion(porEntregar)
  const recargar = () => Promise.all([sol.recargar(), pre.recargar()])

  const VIGENTES = ['ACTIVO', 'ATRASADO', 'CON_NOVEDAD']
  const abrirAveria = async (p) => {
    setErrorAveria('')
    setAveria({ prestamo: p, novedad: '', reemplazo: '', opciones: null })
    try {
      const opciones = await prestamosHerramientasApi.reemplazos(p.id)
      setAveria((a) => (a ? { ...a, opciones } : a))
    } catch (e) {
      setAveria((a) => (a ? { ...a, opciones: [] } : a))
      setErrorAveria(mensajeError(e, 'No se pudieron cargar las herramientas de reemplazo.'))
    }
  }
  const abrirDevolucion = (p) => {
    setErrorDevolucion('')
    setDevolucion({ prestamo: p, condicion: p.estado_entrega || 'BUENO', fecha: '', observaciones: '' })
  }
  const confirmarDevolucion = async () => {
    const { prestamo, condicion, fecha, observaciones } = devolucion
    const conNovedad = CON_NOVEDAD.includes(condicion)
    if (conNovedad && !observaciones.trim()) return setErrorDevolucion('Una herramienta dañada o perdida exige una observación.')
    setGuardandoDevolucion(true)
    try {
      const r = await prestamosHerramientasApi.devolver(prestamo.id, {
        condicion, fecha_real_devolucion: fecha || undefined, observaciones: observaciones.trim() || undefined,
      })
      setDevolucion(null)
      await recargar()
      setAvisoDevolucion(
        r.incidencia_id
          ? `Devolución registrada: ${prestamo.herramienta} ${condicion === 'PERDIDA' ? 'se dio de baja por pérdida' : 'pasó a reparación'} y se generó la incidencia #${r.incidencia_id}.`
          : `Devolución registrada: ${prestamo.herramienta} quedó disponible en estado ${condicion}.`,
      )
    } catch (e) {
      setErrorDevolucion(mensajeError(e, 'No se pudo registrar la devolución.'))
    } finally {
      setGuardandoDevolucion(false)
    }
  }
  // El aviso va arriba del listado: se lleva a la vista para que la sugerencia (o la entrega del reemplazo) no pase inadvertida.
  useEffect(() => {
    if (avisoAveria) avisoAveriaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [avisoAveria])
  const confirmarAveria = async () => {
    if (!averia.novedad.trim()) return setErrorAveria('Debe describir la avería (novedad) para registrar el reemplazo.')
    setGuardandoAveria(true)
    try {
      const r = await prestamosHerramientasApi.reemplazar(averia.prestamo.id, {
        novedad: averia.novedad.trim(), herramienta_reemplazo_id: averia.reemplazo || undefined,
      })
      setAveria(null)
      await recargar()
      setSugerirSolicitud(Boolean(r.sugerir_solicitud))
      setAvisoAveria(r.sugerir_solicitud
        ? 'Avería registrada y préstamo cerrado sin reemplazo. Registre una solicitud de herramienta (Solicitudes) para que el trabajador siga con su labor.'
        : `Avería registrada: el reemplazo (${r.prestamo_reemplazo.herramienta}) quedó entregado a ${r.prestamo_reemplazo.trabajador} con devolución estimada el ${fmtFecha(r.prestamo_reemplazo.fecha_estimada_devolucion)}.`)
    } catch (e) {
      setErrorAveria(mensajeError(e, 'No se pudo registrar la avería.'))
    } finally {
      setGuardandoAveria(false)
    }
  }

  const accion = (fn, s, exito) =>
    sol.ejecutar(() => fn(s.id), { exito: `${exito} ${s.codigo}.`, error: 'No se pudo completar la acción.' }).then(() => pre.recargar())

  const rechazar = async () => {
    if (!motivo.trim()) return setErrorRechazo('Debe indicar la observación que justifica el rechazo.')
    const s = porRechazar
    setPorRechazar(null)
    await sol.ejecutar(() => solicitudesHerramientasApi.rechazar(s.id, motivo.trim()), {
      exito: `Solicitud ${s.codigo} rechazada.`, error: 'No se pudo rechazar la solicitud.',
    })
  }

  const abrirEntrega = (s) => {
    setEntrega({ fecha_estimada_devolucion: String(s.fecha_estimada_devolucion ?? '').slice(0, 10), observaciones: '' })
    setErrorEntrega('')
    setPorEntregarSol(s)
  }

  const entregar = async () => {
    if (!entrega.fecha_estimada_devolucion) return setErrorEntrega('La fecha estimada de devolución es obligatoria.')
    const s = porEntregarSol
    setGuardandoEntrega(true)
    try {
      await prestamosHerramientasApi.entregar({ solicitud_id: s.id, ...entrega, observaciones: entrega.observaciones.trim() })
      setPorEntregarSol(null)
      await recargar()
      setAvisoEntrega(`Entrega registrada: ${s.herramienta} (${s.codigo_serial}) quedó prestada a ${s.trabajador} con devolución estimada el ${fmtFecha(entrega.fecha_estimada_devolucion)}. El préstamo quedó registrado en la pestaña Entregados.`)
    } catch (e) {
      setErrorEntrega(mensajeError(e, 'No se pudo registrar la entrega.'))
    } finally {
      setGuardandoEntrega(false)
    }
  }

  // Aprobar, rechazar y atender son de bodega: el maestro solo solicita y cancela.
  const acciones = (s) => {
    if (!puedeResolver) return null
    if (s.estado === 'PENDIENTE') {
      return (
        <>
          <button type="button" className="btn-primary text-xs" onClick={() => accion(solicitudesHerramientasApi.aprobar, s, 'Aprobada')}>Aprobar</button>
          <button type="button" className="btn-ghost text-xs" onClick={() => { setMotivo(''); setErrorRechazo(''); setPorRechazar(s) }}>Rechazar</button>
        </>
      )
    }
    if (s.estado === 'APROBADA') {
      return puedeEntregar
        ? <button type="button" className="btn-primary text-xs" onClick={() => abrirEntrega(s)}>Entregar</button>
        : null
    }
    return null
  }

  return (
    <div className="space-y-6">
      <PageHeader
        accion={<BotonActualizar onClick={recargar} />}
        title="Herramientas"
        subtitle={verSolicitudes
          ? 'Solicitudes de herramienta: aprobar y entregar al trabajador'
          : 'Préstamos entregados, con su devolución y su estado'}
      />
      {pestanas}

      {(verSolicitudes ? sol.error : pre.error) && <AlertaFormulario mensaje={verSolicitudes ? sol.error : pre.error} />}
      {sol.aviso && <AlertaFormulario tipo="aviso" mensaje={sol.aviso} />}
      {avisoAveria && (
        <div ref={avisoAveriaRef} className="space-y-2">
          <AlertaFormulario tipo="aviso" mensaje={avisoAveria} />
          {/* HU-35 · Alt. 1: sin reemplazo se sugiere pedir la herramienta con una solicitud (HU-30). */}
          {sugerirSolicitud && puede('solicitudes_herramientas.listar') && (
            <Link to="/solicitudes" className="btn-ghost inline-block text-sm">Ir a Solicitudes</Link>
          )}
        </div>
      )}
      {avisoDevolucion && <AlertaFormulario tipo="aviso" mensaje={avisoDevolucion} />}
      {avisoEntrega && <AlertaFormulario tipo="aviso" mensaje={avisoEntrega} />}

      {verSolicitudes && <section className="card overflow-hidden">
        <h2 className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-800">
          Solicitudes por entregar {sol.datos && <span className="font-normal text-slate-500">({porEntregar.length})</span>}
        </h2>
        {sol.datos === null ? (
          <Cargando />
        ) : porEntregar.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">
            No hay solicitudes pendientes ni aprobadas. Las herramientas entregadas quedan en la pestaña <strong className="font-semibold text-slate-700">Entregados</strong>.
          </p>
        ) : (
          <>
            <TablaSolicitudes filas={paginacionEntrega.visibles} acciones={acciones} />
            <Paginacion paginacion={paginacionEntrega} />
          </>
        )}
      </section>}

      {!verSolicitudes && <section className="card overflow-hidden">
        <h2 className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-800">
          Préstamos entregados {pre.datos && <span className="font-normal text-slate-500">({pre.datos.length})</span>}
        </h2>
        {pre.datos === null ? (
          <Cargando />
        ) : pre.datos.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-500">Aún no hay préstamos registrados.</p>
        ) : (
          <TablaFicha
            paginar
            filas={pre.datos}
            compacta
            minWidth="md:min-w-0"
            ficha={{ titulo: (p) => p.herramienta, subtitulo: (p) => p.trabajador, lateral: true }}
            columnas={[
              { titulo: 'Herramienta', movil: true, tdClase: 'text-slate-700', celda: (p) => `${p.herramienta} (${p.codigo_serial})` },
              { titulo: 'Trabajador', movil: true, tdClase: 'text-slate-600', celda: (p) => p.trabajador },
              { titulo: 'Estado', movil: true, celda: (p) => insignia(ESTADOS_PRESTAMO, p.estado_prestamo) },
              { titulo: 'Proyecto', celda: (p) => p.proyecto },
              { titulo: 'Solicitud', celda: (p) => p.solicitud ?? '—' },
              { titulo: 'Entregada', celda: (p) => fmtFecha(p.fecha_prestamo), orden: (p) => p.fecha_prestamo },
              { titulo: 'Devolución estimada', celda: (p) => fmtFecha(p.fecha_estimada_devolucion) },
              { titulo: 'Devuelta', celda: (p) => (p.fecha_real_devolucion ? fmtFecha(p.fecha_real_devolucion) : '—') },
              { titulo: 'Estado al entregar', celda: (p) => p.estado_entrega },
              { titulo: 'Entregó', celda: (p) => p.entregado_por ?? '—' },
              { titulo: 'Condiciones de entrega', celda: (p) => p.observaciones_entrega || '—' },
              { titulo: 'Recibió', celda: (p) => (p.fecha_real_devolucion ? p.recibido_por ?? '—' : '—') },
              { titulo: 'Condición al devolver', celda: (p) => p.estado_devolucion ?? '—' },
              { titulo: 'Novedad al devolver', celda: (p) => p.observaciones_devolucion || '—' },
              { titulo: 'Reemplaza a', celda: (p) => p.reemplaza_a ?? '—' },
              { titulo: 'Reemplazado por', celda: (p) => p.reemplazado_por ?? '—' },
              { titulo: 'Incidencia', celda: (p) => (p.incidencia_id ? `#${p.incidencia_id}` : '—') },
              {
                titulo: 'Acciones',
                acciones: true,
                derecha: true,
                celda: (p, enFicha) => (enFicha && VIGENTES.includes(p.estado_prestamo) ? (
                  <>
                    {puedeDevolver && <button type="button" data-conserva-ficha className="btn-primary inline-flex items-center gap-1.5 text-xs" onClick={() => abrirDevolucion(p)}><ArrowUturnLeftIcon className="h-4 w-4" aria-hidden="true" /> Registrar devolución</button>}
                    {puedeReemplazar && <button type="button" data-conserva-ficha className="btn-ghost inline-flex items-center gap-1.5 text-xs" onClick={() => abrirAveria(p)}><WrenchScrewdriverIcon className="h-4 w-4" aria-hidden="true" /> Registrar avería y reemplazo</button>}
                  </>
                ) : null),
              },
            ]}
          />
        )}
      </section>}

      {/* HU-30: entrega de una solicitud aprobada (mismo panel lateral que devolución y avería). */}
      <ModalFormulario abierto={porEntregarSol !== null} titulo="Entregar herramienta" subtitulo="Solicitud de herramienta aprobada"
        onCerrar={() => !guardandoEntrega && setPorEntregarSol(null)} onGuardar={(e) => { e.preventDefault(); entregar() }}
        guardando={guardandoEntrega} error={errorEntrega} textoGuardar="Registrar entrega" textoGuardando="Registrando…" espaciado="space-y-4">
        {porEntregarSol && <ResumenPrestamo prestamo={porEntregarSol} />}
        <div>
          <label htmlFor="pe-fecha" className="label">Fecha estimada de devolución</label>
          <input id="pe-fecha" type="date" className="input" required value={entrega.fecha_estimada_devolucion}
            onChange={(e) => { setEntrega({ ...entrega, fecha_estimada_devolucion: e.target.value }); setErrorEntrega('') }} />
        </div>
        <div>
          <label htmlFor="pe-obs" className="label">Observaciones</label>
          <textarea id="pe-obs" className="input" rows={3} maxLength={500} value={entrega.observaciones}
            onChange={(e) => setEntrega({ ...entrega, observaciones: e.target.value })} />
        </div>
        <Nota>Al registrar la entrega, la herramienta queda prestada a nombre del trabajador y sale de las disponibles.</Nota>
      </ModalFormulario>

      {/* HU-12: devolución de una herramienta prestada (panel lateral). */}
      <ModalFormulario abierto={devolucion !== null} titulo="Registrar devolución" subtitulo="Préstamo de herramienta"
        onCerrar={() => !guardandoDevolucion && setDevolucion(null)} onGuardar={(e) => { e.preventDefault(); confirmarDevolucion() }}
        guardando={guardandoDevolucion} error={errorDevolucion} textoGuardar="Confirmar devolución" textoGuardando="Registrando…" espaciado="space-y-4">
        {devolucion && (
          <>
            <ResumenPrestamo prestamo={devolucion.prestamo} />
            <div>
              <label htmlFor="dv-condicion" className="label">Condición de la herramienta al devolverla</label>
              <select id="dv-condicion" className="input" value={devolucion.condicion}
                onChange={(e) => { setDevolucion({ ...devolucion, condicion: e.target.value }); setErrorDevolucion('') }}>
                {CONDICIONES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="dv-fecha" className="label">Fecha de devolución (opcional)</label>
              <input id="dv-fecha" type="date" className="input" value={devolucion.fecha}
                min={String(devolucion.prestamo.fecha_prestamo ?? '').slice(0, 10)} max={new Date().toLocaleDateString('en-CA')}
                onChange={(e) => { setDevolucion({ ...devolucion, fecha: e.target.value }); setErrorDevolucion('') }} />
              <p className="mt-1 text-xs text-slate-500">Si no la indica, se registra la fecha y hora actuales.</p>
            </div>
            <div>
              <label htmlFor="dv-obs" className="label">
                Observaciones{CON_NOVEDAD.includes(devolucion.condicion) ? ' (obligatorias)' : ' (opcionales)'}
              </label>
              <textarea id="dv-obs" className="input" rows={3} maxLength={500} value={devolucion.observaciones}
                onChange={(e) => { setDevolucion({ ...devolucion, observaciones: e.target.value }); setErrorDevolucion('') }} />
            </div>
            <Nota aviso={CON_NOVEDAD.includes(devolucion.condicion)}>
              {devolucion.condicion === 'DANIADA' && 'La herramienta pasará a reparación y se generará una incidencia.'}
              {devolucion.condicion === 'PERDIDA' && 'La herramienta se dará de baja y se generará una incidencia.'}
              {!CON_NOVEDAD.includes(devolucion.condicion) && 'La herramienta quedará disponible con esa condición.'}
            </Nota>
          </>
        )}
      </ModalFormulario>

      {/* HU-35: avería de una herramienta prestada, con su reemplazo (panel lateral). */}
      <ModalFormulario abierto={averia !== null} titulo="Registrar avería y reemplazo" subtitulo="Préstamo de herramienta"
        onCerrar={() => !guardandoAveria && setAveria(null)} onGuardar={(e) => { e.preventDefault(); confirmarAveria() }}
        guardando={guardandoAveria} error={errorAveria} textoGuardar="Registrar avería" textoGuardando="Registrando…" espaciado="space-y-4">
        {averia && (
          <>
            <ResumenPrestamo prestamo={averia.prestamo} />
            <div>
              <label htmlFor="av-novedad" className="label">Novedad: descripción de la avería</label>
              <textarea id="av-novedad" className="input" rows={3} maxLength={500} value={averia.novedad}
                onChange={(e) => { setAveria({ ...averia, novedad: e.target.value }); setErrorAveria('') }} />
            </div>
            <div>
              <label htmlFor="av-reemplazo" className="label">Herramienta de reemplazo</label>
              <SelectBuscable id="av-reemplazo" className="input" value={averia.reemplazo} disabled={averia.opciones === null}
                onChange={(e) => setAveria({ ...averia, reemplazo: e.target.value })}>
                <option value="">{averia.opciones === null ? 'Cargando…' : 'Sin reemplazo (cierra solo el préstamo averiado)'}</option>
                {(averia.opciones ?? []).map((h) => (
                  <option key={h.id} value={h.id}>{h.nombre} ({h.codigo_serial}) · {h.almacen}{h.equivalente ? ' · equivalente' : ''}</option>
                ))}
              </SelectBuscable>
            </div>
            {averia.opciones && averia.opciones.length === 0 && (
              <Nota aviso>No hay una herramienta operativa disponible: se cerrará solo el préstamo averiado y deberá registrar una solicitud de herramienta.</Nota>
            )}
            <Nota>La herramienta averiada pasa a reparación y se genera la incidencia. El reemplazo se entrega al mismo trabajador, con la misma fecha estimada de devolución.</Nota>
          </>
        )}
      </ModalFormulario>

      <Modal abierto={porRechazar !== null} titulo="Rechazar solicitud" onCerrar={() => setPorRechazar(null)} ancho="max-w-md">
        <label htmlFor="sh-motivo" className="label">Observación (obligatoria)</label>
        <textarea id="sh-motivo" className="input" rows={3} maxLength={500} value={motivo}
          onChange={(e) => { setMotivo(e.target.value); setErrorRechazo('') }} />
        {errorRechazo && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{errorRechazo}</p>}
        <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
          <button type="button" className="btn-primary" onClick={rechazar}>Rechazar</button>
          <button type="button" className="btn-ghost" onClick={() => setPorRechazar(null)}>Cancelar</button>
        </div>
      </Modal>
    </div>
  )
}
