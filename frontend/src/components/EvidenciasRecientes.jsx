import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AlertaFormulario from './AlertaFormulario.jsx'
import IconoCargando from './IconoCargando.jsx'
import { evidenciasApi, abrirEvidencia } from '../services/evidencias'
import { fmtFechaHora } from '../lib/format.js'
import { mensajeError } from '../lib/errores'

/**
 * HU-22 · últimas evidencias de avance de las actividades de los proyectos.
 *
 * El dashboard muestra qué actividades se documentaron en obra recientemente,
 * con acceso al archivo y al proyecto donde se registró.
 */
export default function EvidenciasRecientes() {
  const [evidencias, setEvidencias] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    evidenciasApi
      .recientes(12)
      .then((r) => setEvidencias(r.evidencias ?? []))
      .catch((err) => setError(mensajeError(err, 'No se pudieron cargar las evidencias.')))
  }, [])

  const abrir = (e) =>
    abrirEvidencia(e.id).catch((err) => setError(mensajeError(err, 'No se pudo abrir el archivo.')))

  return (
    <div className="p-4">
      {error && <AlertaFormulario mensaje={error} />}
      {evidencias === null ? (
        !error && (
          <p className="flex items-center gap-3 py-6 text-sm text-slate-500">
            <IconoCargando /> Cargando evidencias…
          </p>
        )
      ) : evidencias.length === 0 ? (
        <p className="estado-vacio">
          Aún no hay actividades con evidencias. Se adjuntan al registrar el avance.
        </p>
      ) : (
        <ul className="grid gap-x-6 text-sm md:grid-cols-2">
          {evidencias.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 border-b border-slate-100 py-2">
              <div className="min-w-0">
                <button type="button" onClick={() => abrir(e)} className="block max-w-full truncate text-left font-medium text-brand-700 hover:underline">
                  {e.nombre_archivo}
                </button>
                <p className="truncate text-xs text-slate-500">
                  {e.actividad_nombre} · {fmtFechaHora(e.subido_en)}
                </p>
              </div>
              <Link to={`/proyectos/${e.proyecto_id}`} className="max-w-[45%] shrink-0 truncate text-xs text-slate-500 hover:underline" title={e.proyecto_nombre}>
                {e.proyecto_nombre}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
