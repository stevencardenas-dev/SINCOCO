import ConfirmarEliminar from './ConfirmarEliminar.jsx'
import { useEffect, useState } from 'react'
import { evidenciasApi, archivoABase64, abrirEvidencia } from '../services/evidencias'
import { mensajeError } from '../lib/errores'
import { fmtFechaHora } from '../lib/format.js'

/**
 * HU-22 · evidencias de la actividad.
 *
 * Se adjuntan JPG, PNG, WEBP o PDF de hasta 3 MB sobre el último corte de
 * avance; la lista muestra tipo, fecha, quién la subió y deja abrirla o
 * eliminarla. Los límites los valida el backend, aquí solo se avisan.
 * Con `soloLectura` solo se consultan.
 */
const MAXIMO = 3 * 1024 * 1024
const ACEPTADOS = '.jpg,.jpeg,.png,.webp,.pdf'
const CATEGORIAS = ['FOTO', 'PLANO', 'ACTA', 'OTRO']

const peso = (bytes) => {
  const n = Number(bytes ?? 0)
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
}

// «application/pdf» → «PDF», «image/jpeg» → «JPEG».
const formato = (tipo) => String(tipo ?? '').split('/').pop().toUpperCase()

// Un nombre muy largo se acorta por el medio en los avisos, conservando la extensión.
const abreviar = (nombre) => (nombre.length > 60 ? `${nombre.slice(0, 40)}…${nombre.slice(-15)}` : nombre)

export default function EvidenciasAvance({ actividadId, soloLectura = false }) {
  const [evidencias, setEvidencias] = useState(null)
  const [categoria, setCategoria] = useState('FOTO')
  const [subiendo, setSubiendo] = useState(false)
  const [porEliminar, setPorEliminar] = useState(null)
  const [error, setError] = useState('')

  const cargar = () => {
    evidenciasApi
      .deActividad(actividadId)
      .then((r) => setEvidencias(r.evidencias ?? []))
      .catch(() => setEvidencias([]))
  }

  useEffect(() => {
    setEvidencias(null)
    setError('')
    cargar()
  }, [actividadId])

  const adjuntar = async (evento) => {
    const archivos = [...(evento.target.files ?? [])]
    evento.target.value = ''
    if (archivos.length === 0) return
    setError('')
    setSubiendo(true)
    // Cada archivo se intenta por separado: uno rechazado no frena a los demás.
    const fallos = []
    for (const archivo of archivos) {
      if (archivo.size > MAXIMO) {
        fallos.push(`${abreviar(archivo.name)} supera el máximo de 3 MB.`)
        continue
      }
      try {
        await evidenciasApi.subir({
          actividad_id: actividadId,
          nombre_archivo: archivo.name,
          tipo_archivo: archivo.type,
          categoria,
          contenido: await archivoABase64(archivo),
        })
      } catch (err) {
        fallos.push(`${abreviar(archivo.name)}: ${mensajeError(err, 'No se pudo adjuntar la evidencia.')}`)
      }
    }
    setError(fallos.join('\n'))
    cargar()
    setSubiendo(false)
  }

  const eliminar = async (evidencia) => {
    setError('')
    try {
      await evidenciasApi.eliminar(evidencia.id)
      cargar()
    } catch (err) {
      setError(mensajeError(err, 'No se pudo eliminar la evidencia.'))
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="label mb-0">Evidencias de avance</p>
        {!soloLectura && (
          <div className="flex items-center gap-2">
            <select className="input h-8 py-0 text-xs" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              {CATEGORIAS.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0) + c.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
            <label className={`btn-ghost text-xs ${subiendo ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}>
              {subiendo ? 'Subiendo…' : 'Adjuntar'}
              <input type="file" className="sr-only" accept={ACEPTADOS} multiple onChange={adjuntar} disabled={subiendo} />
            </label>
          </div>
        )}
      </div>

      {!soloLectura && <p className="mt-1 text-xs text-slate-500">JPG, PNG, WEBP o PDF · máximo 3 MB por archivo.</p>}

      {error && (
        <p role="alert" className="mt-2 whitespace-pre-line rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200 [overflow-wrap:anywhere]">
          {error}
        </p>
      )}

      {evidencias === null ? (
        <p className="mt-2 text-sm text-slate-500">Cargando evidencias…</p>
      ) : evidencias.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">
          Todavía no hay evidencias. Se adjuntan sobre el último corte de avance.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white text-sm">
          {evidencias.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => abrirEvidencia(e.id).catch((err) => setError(mensajeError(err, 'No se pudo abrir el archivo.')))}
                  className="max-w-full truncate text-left font-medium text-brand-700 hover:underline"
                >
                  {e.nombre_archivo}
                </button>
                <p className="text-xs text-slate-500">
                  {formato(e.tipo_archivo)} · {e.categoria ?? 'FOTO'} · {peso(e.tamano_bytes)} · {e.subido_por} ·{' '}
                  {fmtFechaHora(e.subido_en)}
                </p>
              </div>
              {!soloLectura && (
                <button type="button" className="btn-accion btn-accion-peligro" onClick={() => setPorEliminar(e)}>
                  Eliminar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmarEliminar
        nombre={porEliminar?.nombre_archivo}
        onCancelar={() => setPorEliminar(null)}
        onConfirmar={() => {
          setPorEliminar(null)
          eliminar(porEliminar)
        }}
      />
    </section>
  )
}
