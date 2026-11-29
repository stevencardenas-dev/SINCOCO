import { useEffect, useRef, useState } from 'react'
import { PrinterIcon } from '@heroicons/react/24/outline'
import PageHeader from '../components/PageHeader.jsx'
import AlertaFormulario from '../components/AlertaFormulario.jsx'
import IconoCargando from '../components/IconoCargando.jsx'
import { reportesApi } from '../services/reportes'
import { descargarBlob } from '../lib/descargar.js'
import { mensajeError } from '../lib/errores'

/**
 * HU-25 · reportes.
 *
 * «Generar» crea el documento con los filtros elegidos y lo muestra tal como se
 * imprimirá; desde esa vista previa se descarga en Excel, PDF o CSV. Si cambia un
 * filtro, las descargas se bloquean hasta volver a generar, para que el archivo
 * siempre coincida con lo que se ve.
 */
const TIPOS = [
  { valor: 'MATERIALES', etiqueta: 'Materiales' },
  { valor: 'HERRAMIENTAS', etiqueta: 'Herramientas' },
  { valor: 'PERSONAL', etiqueta: 'Personal' },
  { valor: 'SERVICIOS', etiqueta: 'Servicios externos' },
  { valor: 'COSTOS', etiqueta: 'Costo consolidado' },
]

const INICIALES = { tipo: 'MATERIALES', desde: '', hasta: '', proyecto_id: '', recurso_id: '' }
const SIN_RECURSOS = { etiqueta: null, opciones: [] }

export default function Reportes() {
  const [filtros, setFiltros] = useState(INICIALES)
  const [proyectos, setProyectos] = useState([])
  const [recursos, setRecursos] = useState(SIN_RECURSOS)
  const [generado, setGenerado] = useState(null) // { reporte, filtros }
  const [cargando, setCargando] = useState(false)
  const [exportando, setExportando] = useState('')
  const [error, setError] = useState('')
  const vista = useRef(null)

  useEffect(() => {
    reportesApi
      .proyectos()
      .then((r) => setProyectos(r.proyectos ?? []))
      .catch(() => setError('No se pudieron cargar los proyectos.'))
  }, [])

  // Cada tipo trae su propio filtro: material, herramienta, trabajador o proveedor.
  useEffect(() => {
    let vigente = true
    setRecursos(SIN_RECURSOS)
    reportesApi
      .recursos(filtros.tipo)
      .then((r) => vigente && setRecursos(r))
      .catch(() => vigente && setError('No se pudieron cargar las opciones del filtro.'))
    return () => {
      vigente = false
    }
  }, [filtros.tipo])

  const cambiar = (campo, valor) =>
    setFiltros((f) => ({ ...f, [campo]: valor, ...(campo === 'tipo' ? { recurso_id: '' } : {}) }))

  const generar = async (e) => {
    e.preventDefault()
    setError('')
    if (filtros.desde && filtros.hasta && filtros.desde > filtros.hasta) {
      setError('La fecha «Desde» no puede ser posterior a «Hasta».')
      return
    }
    setCargando(true)
    try {
      const reporte = await reportesApi.generar({ ...filtros, vista: 1 })
      setGenerado({ reporte, filtros })
    } catch (err) {
      setGenerado(null)
      setError(mensajeError(err, 'No se pudo generar el reporte.'))
    } finally {
      setCargando(false)
    }
  }

  const cambiados = generado !== null && JSON.stringify(filtros) !== JSON.stringify(generado.filtros)
  const sinDatos = generado !== null && generado.reporte.totales.filas === 0
  const bloqueado = !generado || cambiados || sinDatos || exportando !== ''

  const exportar = async (formato) => {
    setExportando(formato)
    setError('')
    try {
      const { blob, nombre } = await reportesApi.exportar(generado.filtros, formato)
      descargarBlob(blob, nombre)
    } catch (err) {
      setError(mensajeError(err, 'No se pudo exportar el reporte.'))
    } finally {
      setExportando('')
    }
  }

  // El marco crece hasta el alto del documento para no tener dos barras de desplazamiento.
  const ajustarAlto = () => {
    const marco = vista.current
    if (marco?.contentDocument) marco.style.height = `${marco.contentDocument.documentElement.scrollHeight + 4}px`
  }

  const selector = (id, etiqueta, campo, opciones, todos) => (
    <div>
      <label htmlFor={id} className="label">{etiqueta}</label>
      <select id={id} className="input" value={filtros[campo]} onChange={(e) => cambiar(campo, e.target.value)}>
        {todos && <option value="">{todos}</option>}
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>{o.etiqueta}</option>
        ))}
      </select>
    </div>
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Reportes" subtitle="Genere el documento por proyecto, periodo y recurso, y expórtelo a Excel, PDF o CSV" />

      <form onSubmit={generar} className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {selector('rep-tipo', 'Tipo de recurso', 'tipo', TIPOS)}
        {['desde', 'hasta'].map((campo) => (
          <div key={campo}>
            <label htmlFor={`rep-${campo}`} className="label">{campo === 'desde' ? 'Desde' : 'Hasta'}</label>
            <input id={`rep-${campo}`} type="date" className="input" value={filtros[campo]} onChange={(e) => cambiar(campo, e.target.value)} />
          </div>
        ))}
        {selector('rep-proyecto', 'Proyecto', 'proyecto_id', proyectos.map((p) => ({ valor: String(p.id), etiqueta: `${p.codigo} · ${p.nombre}` })), 'Todos')}
        {recursos.etiqueta &&
          selector('rep-recurso', recursos.etiqueta, 'recurso_id', recursos.opciones.map((o) => ({ valor: String(o.id), etiqueta: o.nombre })), 'Todos')}
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full justify-center" disabled={cargando}>
            {cargando ? 'Generando…' : 'Generar'}
          </button>
        </div>
      </form>

      {error && <AlertaFormulario mensaje={error} />}
      {cambiados && <AlertaFormulario tipo="aviso" mensaje="Los filtros cambiaron: pulse «Generar» para actualizar el documento." />}

      {cargando && (
        <p className="card flex items-center gap-3 px-5 py-6 text-sm text-slate-500">
          <IconoCargando /> Generando reporte…
        </p>
      )}

      {!generado && !cargando && <p className="card estado-vacio">Elija los filtros y pulse «Generar».</p>}

      {generado && !cargando && (
        <section className="space-y-3">
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-ghost text-xs" onClick={() => exportar('xls')} disabled={bloqueado}>
              {exportando === 'xls' ? 'Exportando…' : 'Exportar Excel'}
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={() => vista.current?.contentWindow?.print()} disabled={bloqueado}>
              <PrinterIcon className="h-4 w-4" aria-hidden="true" /> PDF / imprimir
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={() => exportar('csv')} disabled={bloqueado}>
              {exportando === 'csv' ? 'Exportando…' : 'Exportar CSV'}
            </button>
          </div>
          {/* Sin `allow-scripts`: el documento se muestra e imprime, pero no ejecuta nada. */}
          <iframe
            ref={vista}
            title="Vista previa del reporte"
            sandbox="allow-same-origin allow-modals"
            srcDoc={generado.reporte.html}
            onLoad={ajustarAlto}
            className="card min-h-[420px] w-full"
          />
        </section>
      )}
    </div>
  )
}
