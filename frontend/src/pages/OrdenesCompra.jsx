import { useEffect, useState } from 'react'
import { PencilSquareIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import PageHeader from '../components/PageHeader.jsx'
import ModalFormulario from '../components/ModalFormulario.jsx'
import Modal from '../components/Modal.jsx'
import AlertaFormulario from '../components/AlertaFormulario.jsx'
import BotonActualizar from '../components/BotonActualizar.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { ordenesCompraApi } from '../services/ordenesCompra'
import { useRecurso } from '../hooks/useRecurso'
import { fmtFecha } from '../lib/format.js'
import { mensajeError } from '../lib/errores'

/**
 * Flujo de pedidos: la orden nace en BORRADOR, pasa por aprobación y se envía
 * al proveedor; las entradas de inventario (HU-19) la reciben. Las reglas de
 * transición viven en el backend (409 si el estado ya cambió).
 */
const ESTADOS = {
  BORRADOR: 'bg-slate-100 text-slate-700',
  PENDIENTE_APROBACION: 'bg-amber-100 text-amber-800',
  APROBADA: 'bg-emerald-100 text-emerald-800',
  ENVIADA_PROVEEDOR: 'bg-sky-100 text-sky-800',
  RECIBIDA_PARCIAL: 'bg-indigo-100 text-indigo-800',
  RECIBIDA_TOTAL: 'bg-indigo-100 text-indigo-800',
  CANCELADA: 'bg-red-100 text-red-700',
}

// [acción del backend, etiqueta, estados de origen, permiso]
const ACCIONES = [
  ['enviar-aprobacion', 'Enviar a aprobación', ['BORRADOR'], 'ordenes_compra.crear'],
  ['aprobar', 'Aprobar', ['PENDIENTE_APROBACION'], 'ordenes_compra.aprobar'],
  ['rechazar', 'Devolver', ['PENDIENTE_APROBACION'], 'ordenes_compra.aprobar'],
  ['enviar-proveedor', 'Enviar al proveedor', ['APROBADA'], 'ordenes_compra.crear'],
  ['cancelar', 'Cancelar', ['BORRADOR', 'PENDIENTE_APROBACION', 'APROBADA', 'ENVIADA_PROVEEDOR'], 'ordenes_compra.crear'],
]

const LINEA = { material_id: '', cantidad: '', precio_unitario: '' }
const VACIO = { proveedor_id: '', proyecto_id: '', fecha_entrega_estimada: '', monto_impuestos: '', observaciones: '', detalles: [LINEA] }
const cop = (n) => Number(n || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })

export default function OrdenesCompra({ pestanas }) {
  const { puede } = useAuth()
  const { datos, cargando, recargar } = useRecurso(() => ordenesCompraApi.listar(), [])
  const ordenes = datos || []
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [devolucion, setDevolucion] = useState(null) // { orden, motivo }
  const [opciones, setOpciones] = useState({ proveedores: [], proyectos: [], materiales: [] })

  useEffect(() => {
    if (!form || opciones.proveedores.length) return
    ordenesCompraApi.opciones()
      .then(setOpciones)
      .catch((e) => setError(mensajeError(e, 'No se pudieron cargar las listas del formulario.')))
  }, [form, opciones.proveedores.length])

  const campo = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  // Vista previa con la misma cuenta del backend: líneas redondeadas a 2 decimales más impuestos.
  const subtotal = (form?.detalles ?? []).reduce((t, d) => t + Math.round(Number(d.cantidad) * Number(d.precio_unitario) * 100) / 100, 0)
  const impuestos = Number(form?.monto_impuestos || 0)
  const linea = (i, k) => (e) =>
    setForm({ ...form, detalles: form.detalles.map((d, j) => (j === i ? { ...d, [k]: e.target.value } : d)) })

  async function guardar(enviarAprobacion) {
    setGuardando(true)
    setError('')
    try {
      const { id, ...datosForm } = form
      const cuerpo = {
        ...datosForm,
        enviar_aprobacion: enviarAprobacion,
        detalles: form.detalles.map((d) => ({
          material_id: Number(d.material_id),
          cantidad: Number(d.cantidad),
          precio_unitario: Number(d.precio_unitario),
        })),
      }
      await (id ? ordenesCompraApi.editar(id, cuerpo) : ordenesCompraApi.crear(cuerpo))
      setForm(null)
      recargar()
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setGuardando(false)
    }
  }

  const editar = (o) => {
    setError('')
    setForm({
      id: o.id,
      proveedor_id: String(o.proveedor_id),
      proyecto_id: String(o.proyecto_id),
      fecha_entrega_estimada: String(o.fecha_entrega_estimada ?? '').slice(0, 10),
      monto_impuestos: String(Number(o.monto_impuestos)),
      observaciones: o.observaciones ?? '',
      detalles: o.detalles.map((d) => ({
        material_id: String(d.material_id),
        cantidad: String(Number(d.cantidad_pedida)),
        precio_unitario: String(Number(d.precio_unitario)),
      })),
    })
  }

  async function devolver(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      await ordenesCompraApi.transicion(devolucion.orden.id, 'rechazar', { motivo: devolucion.motivo })
      setDevolucion(null)
      recargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  async function ejecutar(o, accion, etiqueta) {
    if (accion === 'rechazar') {
      setError('')
      return setDevolucion({ orden: o, motivo: '' })
    }
    if (accion === 'cancelar' && !window.confirm(`¿Cancelar la orden ${o.codigo}?`)) return
    try {
      await ordenesCompraApi.transicion(o.id, accion)
      recargar()
    } catch (e) {
      window.alert(`${etiqueta}: ${mensajeError(e)}`)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Órdenes de compra" subtitle="Pedidos a proveedores y su aprobación" accion={<BotonActualizar onClick={recargar} />}>
        {puede('ordenes_compra.crear') && (
          <button className="btn-primary" onClick={() => { setError(''); setForm(VACIO) }}>
            <PlusIcon className="h-4 w-4" /> Nueva orden
          </button>
        )}
      </PageHeader>
      {pestanas}

      <div className="card overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Código</th><th className="px-4 py-3">Proveedor</th><th className="px-4 py-3">Proyecto</th>
              <th className="px-4 py-3">Emisión</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cargando && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Cargando…</td></tr>}
            {!cargando && !ordenes.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No hay órdenes de compra.</td></tr>}
            {ordenes.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3 font-medium">
                  {o.codigo}
                  <div className="text-xs font-normal text-slate-500">
                    {o.detalles?.map((d) => `${d.material} × ${Number(d.cantidad_pedida)}`).join(', ')}
                  </div>
                </td>
                <td className="px-4 py-3">{o.proveedor}</td>
                <td className="px-4 py-3">{o.proyecto}</td>
                <td className="px-4 py-3">{fmtFecha(o.fecha_emision)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{cop(o.monto_total)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADOS[o.estado] || ''}`}>{o.estado.replaceAll('_', ' ')}</span>
                  {o.estado === 'BORRADOR' && o.motivo_devolucion && (
                    <p className="mt-1 max-w-[16rem] text-xs text-amber-700">Devuelta: {o.motivo_devolucion}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {o.estado === 'BORRADOR' && puede('ordenes_compra.crear') && (
                      <button type="button" className="btn-accion btn-accion-editar" onClick={() => editar(o)}>
                        <PencilSquareIcon className="h-4 w-4" /> Editar
                      </button>
                    )}
                    {ACCIONES.filter(([, , desde, permiso]) => desde.includes(o.estado) && puede(permiso)).map(([accion, etiqueta]) => (
                      <button key={accion} type="button" className="btn-ghost text-xs" onClick={() => ejecutar(o, accion, etiqueta)}>
                        {etiqueta}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ModalFormulario
        abierto={!!form}
        titulo={form?.id ? 'Editar orden de compra' : 'Nueva orden de compra'}
        ancho="max-w-3xl"
        onGuardar={() => guardar(false)}
        onCerrar={() => setForm(null)}
        guardando={guardando}
        error={error}
        textoGuardar="Guardar borrador"
        acciones={<button type="button" className="btn-ghost" disabled={guardando} onClick={() => guardar(true)}>Guardar y enviar a aprobación</button>}
      >
        {form && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">Proveedor
                <select className="input" required value={form.proveedor_id} onChange={campo('proveedor_id')}>
                  <option value="">Seleccione…</option>
                  {opciones.proveedores.map((p) => <option key={p.id} value={p.id}>{p.razon_social}</option>)}
                </select>
              </label>
              <label className="block text-sm">Proyecto
                <select className="input" required value={form.proyecto_id} onChange={campo('proyecto_id')}>
                  <option value="">Seleccione…</option>
                  {opciones.proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
              <label className="block text-sm">Entrega estimada
                <input type="date" className="input" value={form.fecha_entrega_estimada} onChange={campo('fecha_entrega_estimada')} />
              </label>
              <label className="block text-sm">Impuestos (COP)
                <input type="number" min="0" step="1" className="input" value={form.monto_impuestos} onChange={campo('monto_impuestos')} />
              </label>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Materiales</legend>
              {form.detalles.map((d, i) => (
                <div key={i} className="flex flex-wrap items-end gap-2">
                  <select aria-label="Material" className="input flex-1" required value={d.material_id} onChange={linea(i, 'material_id')}>
                    <option value="">Material…</option>
                    {opciones.materiales.map((m) => <option key={m.id} value={m.id}>{m.codigo} — {m.descripcion}</option>)}
                  </select>
                  <input aria-label="Cantidad" type="number" min="0.01" step="0.01" placeholder="Cantidad" className="input w-28" required value={d.cantidad} onChange={linea(i, 'cantidad')} />
                  <input aria-label="Precio unitario" type="number" min="0" step="1" placeholder="Precio unit." className="input w-32" required value={d.precio_unitario} onChange={linea(i, 'precio_unitario')} />
                  {form.detalles.length > 1 && (
                    <button type="button" className="btn-ghost" aria-label="Quitar línea"
                      onClick={() => setForm({ ...form, detalles: form.detalles.filter((_, j) => j !== i) })}>
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              <button type="button" className="btn-ghost text-xs" onClick={() => setForm({ ...form, detalles: [...form.detalles, LINEA] })}>
                <PlusIcon className="h-4 w-4" /> Agregar material
              </button>
            </fieldset>
            <dl aria-live="polite" className="space-y-1 rounded-xl bg-slate-50 px-4 py-3 text-sm tabular-nums">
              <div className="flex justify-between gap-3 text-slate-600"><dt>Subtotal</dt><dd>{cop(subtotal)}</dd></div>
              <div className="flex justify-between gap-3 text-slate-600"><dt>Impuestos</dt><dd>{cop(impuestos)}</dd></div>
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-1 font-semibold text-slate-900"><dt>Total</dt><dd>{cop(subtotal + impuestos)}</dd></div>
            </dl>
            <label className="block text-sm">Observaciones
              <textarea className="input" rows={2} value={form.observaciones} onChange={campo('observaciones')} />
            </label>
          </div>
        )}
      </ModalFormulario>

      {devolucion && (
        <Modal abierto lateral titulo="Devolver orden de compra" subtitulo={`${devolucion.orden.codigo} · ${devolucion.orden.proveedor}`}
          onCerrar={() => setDevolucion(null)}>
          <form onSubmit={devolver} className="space-y-4">
            {error && <AlertaFormulario mensaje={error} />}
            <div>
              <label htmlFor="oc-motivo" className="label">Motivo de la devolución</label>
              <textarea id="oc-motivo" rows={3} maxLength={500} required className="input" value={devolucion.motivo}
                placeholder="Qué debe corregir quien creó la orden"
                onChange={(e) => setDevolucion({ ...devolucion, motivo: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={guardando}>Devolver a borrador</button>
              <button type="button" className="btn-ghost" onClick={() => setDevolucion(null)}>Cerrar</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
