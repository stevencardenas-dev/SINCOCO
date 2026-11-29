import { useEffect, useMemo, useState } from 'react'
import Modal from './Modal.jsx'
import { proyectosApi } from '../services/proyectos'

/**
 * HU-38 · cambio de estado del proyecto.
 *
 * Ofrece solo las transiciones válidas desde el estado actual y exige motivo en
 * todas. Finalizar es irreversible: si el avance no llega a 100%, la API pide
 * confirmación explícita y solo entonces aquí se muestra la casilla.
 */
const TITULO = {
  iniciar: 'Iniciar ejecución',
  congelar: 'Congelar proyecto',
  reanudar: 'Reanudar proyecto',
  finalizar: 'Finalizar proyecto',
}

const AYUDA = {
  iniciar: 'El proyecto pasa de planificación a ejecución.',
  congelar:
    'Mientras esté congelado no se podrán crear asignaciones, solicitudes, salidas, préstamos, servicios ni consumos.',
  reanudar: 'El proyecto vuelve a admitir operaciones nuevas.',
  finalizar:
    'Finalizar es irreversible: cierra las asignaciones vigentes y hace el corte final de costos.',
}

export default function EstadoProyecto({ proyecto, onCerrar, onCambiado }) {
  const acciones = useMemo(() => {
    if (!proyecto) return []
    if (proyecto.estado === 'PLANIFICACION') return ['iniciar']
    if (proyecto.estado === 'EN_EJECUCION') return ['congelar', 'finalizar']
    if (proyecto.estado === 'PAUSADO') return ['reanudar', 'finalizar']
    return []
  }, [proyecto?.estado])

  const [accion, setAccion] = useState(acciones[0] ?? '')
  const [motivo, setMotivo] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [avancePorConfirmar, setAvancePorConfirmar] = useState(null)
  const [error, setError] = useState('')
  const [pendientes, setPendientes] = useState([])
  const [enviando, setEnviando] = useState(false)

  // Cada apertura empieza limpia: sin esto el modal conservaba la acción y el
  // motivo de la vez anterior, y reabría en «reanudar» un proyecto ya reanudado.
  useEffect(() => {
    if (!proyecto) return
    setAccion(acciones[0] ?? '')
    setMotivo('')
    setConfirmar(false)
    setAvancePorConfirmar(null)
    setError('')
    setPendientes([])
  }, [proyecto?.id, proyecto?.estado])

  if (!proyecto) return null

  if (acciones.length === 0) {
    return (
      <Modal abierto titulo="Estado del proyecto" subtitulo={proyecto.nombre} onCerrar={onCerrar}>
        <p className="text-sm text-slate-600">
          Desde <strong>{proyecto.estado}</strong> no hay cambios de estado disponibles.
        </p>
      </Modal>
    )
  }

  const enviar = async (evento) => {
    evento.preventDefault()
    setError('')
    setPendientes([])
    setEnviando(true)
    try {
      await proyectosApi[accion](proyecto.id, { motivo, confirmar })
      onCambiado?.(
        accion === 'iniciar'
          ? `${proyecto.nombre}: proyecto en ejecución.`
          : accion === 'congelar'
          ? `${proyecto.nombre}: proyecto congelado.`
          : accion === 'reanudar'
            ? `${proyecto.nombre}: proyecto reanudado.`
            : `${proyecto.nombre}: proyecto finalizado.`,
      )
    } catch (err) {
      const data = err?.response?.data
      setPendientes(data?.pendientes ?? [])
      setConfirmar(false)
      setAvancePorConfirmar(data?.codigo === 'CONFIRMACION_REQUERIDA' ? data.avance : null)
      setError(data?.error ?? 'No se pudo cambiar el estado del proyecto.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      abierto
      titulo={TITULO[accion]}
      subtitulo={`${proyecto.codigo} · ${proyecto.nombre}`}
      onCerrar={onCerrar}
    >
      <form className="space-y-4" onSubmit={enviar}>
        {acciones.length > 1 && (
          <fieldset className="min-w-0">
            <legend className="label">Acción</legend>
            <div className="flex flex-wrap gap-1.5">
              {acciones.map((a) => (
                <label
                  key={a}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 has-[:checked]:border-accent-500 has-[:checked]:bg-accent-400 has-[:checked]:font-semibold has-[:checked]:text-brand-950"
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name="accion-estado"
                    value={a}
                    checked={accion === a}
                    onChange={() => {
                      setAccion(a)
                      setError('')
                      setPendientes([])
                      setConfirmar(false)
                      setAvancePorConfirmar(null)
                    }}
                  />
                  {TITULO[a]}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <p className="text-xs text-slate-500">{AYUDA[accion]}</p>

        <div>
          <label htmlFor="motivo-estado" className="label">
            Motivo (obligatorio)
          </label>
          <textarea
            id="motivo-estado"
            className="input"
            rows={3}
            required
            minLength={5}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
        </div>

        {accion === 'finalizar' && avancePorConfirmar !== null && (
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
              checked={confirmar}
              onChange={(e) => setConfirmar(e.target.checked)}
            />
            <span>
              Confirmo finalizar con un avance del {avancePorConfirmar}%
              <span className="block text-xs text-slate-500">
                El proyecto no admitirá operaciones nuevas y no se podrá reabrir.
              </span>
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
            {error}
          </p>
        )}

        {pendientes.length > 0 && (
          <div>
            <p className="label">Pendientes por resolver</p>
            <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-sm">
              {pendientes.map((p) => (
                <li key={`${p.tipo}-${p.referencia}`} className="px-3 py-2">
                  <p className="font-medium text-slate-800">
                    {p.tipo} · {p.referencia}
                  </p>
                  <p className="text-xs text-slate-500">{p.detalle}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" className="btn-ghost" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={enviando || motivo.trim().length < 5 || (avancePorConfirmar !== null && !confirmar)}
          >
            {enviando ? 'Guardando…' : TITULO[accion]}
          </button>
        </div>
      </form>
    </Modal>
  )
}
