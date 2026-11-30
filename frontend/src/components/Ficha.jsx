import { Fragment, useMemo, useState } from 'react'
import { ChevronDownIcon, ChevronUpIcon, ChevronUpDownIcon, EyeIcon } from '@heroicons/react/24/outline'
import Modal from './Modal.jsx'
import Paginacion from './Paginacion.jsx'
import { alternarOrden, comparar } from '../lib/ordenarTabla.js'
import { usePaginacion } from '../hooks/usePaginacion'

/**
 * Ficha de un registro (ventana): los datos de las columnas que el celular
 * oculta y, aparte, sus acciones.
 * `campos`: [[etiqueta, valor], …]; los valores vacíos se muestran como «—».
 * `acciones`: botones/enlaces; cualquier clic en uno de ellos cierra la ficha.
 */
export default function Ficha({ titulo, subtitulo, onCerrar, campos = [], acciones, lateral = true }) {
  return (
    <Modal abierto titulo={titulo} subtitulo={subtitulo} onCerrar={onCerrar} ancho="max-w-md" lateral={lateral}>
      <dl className="divide-y divide-slate-100">
        {campos.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="grid grid-cols-3 gap-3 py-2.5 text-sm">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{etiqueta}</dt>
            <dd className="col-span-2 break-words text-slate-800">
              {valor === null || valor === undefined || valor === '' ? '—' : valor}
            </dd>
          </div>
        ))}
      </dl>
      {acciones && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Acciones</p>
          <div
            className="grid grid-cols-2 gap-2 [&>*]:w-full [&>*]:justify-center [&>*:only-child]:col-span-2"
            onClick={(e) => {
              // `data-conserva-ficha`: la acción abre otro panel encima y la ficha queda debajo (Esc vuelve a ella).
              const control = e.target.closest('button, a')
              if (control && !control.hasAttribute('data-conserva-ficha')) onCerrar()
            }}
          >
            {acciones}
          </div>
        </div>
      )}
    </Modal>
  )
}

const vacio = (v) => v === null || v === undefined || v === false || v === ''

/** Texto visible de lo que devuelve `celda` (cadenas, números y elementos con hijos). */
function textoDe(nodo) {
  if (vacio(nodo) || nodo === true) return ''
  if (typeof nodo === 'string' || typeof nodo === 'number') return String(nodo)
  if (Array.isArray(nodo)) return nodo.map(textoDe).join(' ')
  return textoDe(nodo.props?.children)
}

const MONTO = /^\$?\s?-?\d{1,3}(\.\d{3})*(,\d+)?$/

/** Valor por el que se ordena una columna: número si parece un monto/cantidad, si no texto. */
function claveOrden(columna, fila) {
  if (columna.orden) return columna.orden(fila)
  let texto = textoDe(columna.celda(fila, false)).replace(/\s+/g, ' ').trim()
  if (!texto && columna.valor) texto = textoDe(columna.valor(fila)).trim()
  if (MONTO.test(texto)) return Number(texto.replace(/[$\s.]/g, '').replace(',', '.'))
  return texto === '—' ? '' : texto
}

/**
 * Tabla responsive dirigida por columnas.
 *
 * Cada columna: { titulo, celda(fila, enFicha), movil?, acciones?, derecha?, tdClase?, thClase?, valor?(fila) }
 *  - `movil`: la columna se ve también en el celular.
 *  - `acciones`: la columna son botones; en escritorio van en su celda y en el
 *    celular pasan al bloque «Acciones» de la ficha.
 *  - el resto de columnas se ocultan en el celular y la ficha las muestra como
 *    campos; `valor(fila)` permite mostrar en la ficha algo distinto (p. ej. el
 *    texto completo de una celda truncada).
 *
 * `ficha`: { titulo(fila), subtitulo?(fila), etiqueta?(fila), extras?(fila), lateral? }
 * (la ficha se abre como panel a la derecha; `lateral: false` la centra)
 * donde `extras` añade campos que no tienen columna propia.
 * El botón «Ver ficha» solo aparece en el celular.
 *
 * Todas las columnas (menos las de `acciones`) se ordenan de menor a mayor y
 * viceversa al pulsar su encabezado. La clave se toma del texto de la celda;
 * `orden(fila)` la reemplaza cuando ese texto no ordena bien (fechas, estados).
 *
 * `compacta`: las columnas sin `movil` (y las de acciones) se ocultan también en
 * escritorio (salvo las que llevan `escritorio: true`, visibles desde `md`) y el
 * botón «Ver» abre la ficha en todos los tamaños: la tabla solo
 * muestra lo esencial y el resto, con las acciones, vive en la ventana.
 *
 * `alinearArriba`: las celdas se alinean al primer renglón (align-top) en vez
 * de al centro. Sirve cuando hay celdas de varias líneas: así el texto, los
 * selectores y los botones de la fila quedan a la misma altura. Los controles
 * más altos que una línea de texto llevan `-my-1` para centrarse en ese renglón.
 *
 * `paginar`: muestra la lista en páginas de `tamanoPagina` filas (10 por
 * defecto) con su pie `Paginacion`. Se ordena la lista completa antes de
 * paginar. `clavePagina` identifica los filtros aplicados: al cambiarlos se
 * vuelve a la primera página.
 */
export function TablaFicha({
  filas,
  columnas,
  getId = (f) => f.id,
  minWidth = 'md:min-w-[760px]',
  theadClase = 'bg-slate-50 text-xs uppercase tracking-wide text-slate-500',
  filaClase,
  filaProps,
  vacia,
  ficha,
  alinearArriba = false,
  compacta = false,
  paginar = false,
  tamanoPagina = 10,
  clavePagina = '',
}) {
  const [fichaId, setFichaId] = useState(null)
  const [orden, setOrden] = useState(null) // { titulo, desc }
  const actual = fichaId === null ? null : (filas.find((f) => getId(f) === fichaId) ?? null)

  const filasOrdenadas = useMemo(() => {
    const col = orden && columnas.find((c) => c.titulo === orden.titulo && !c.acciones)
    if (!col) return filas
    const claves = new Map(filas.map((f) => [f, claveOrden(col, f)]))
    const signo = orden.desc ? -1 : 1
    return [...filas].sort((x, y) => signo * comparar(claves.get(x), claves.get(y)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, orden])

  // Ciclo: ascendente → descendente → sin orden.
  const alternar = (titulo) => setOrden((o) => alternarOrden(o, titulo))

  const paginacion = usePaginacion(filasOrdenadas, { tamano: tamanoPagina, clave: clavePagina })
  const visibles = paginar ? paginacion.visibles : filasOrdenadas

  const ocultas = columnas.filter((c) => !c.movil && !c.acciones)
  const accionesCols = columnas.filter((c) => c.acciones)

  const campos = actual
    ? [
        ...ocultas.map((c) => [c.titulo, c.valor ? c.valor(actual) : c.celda(actual)]),
        ...(ficha.extras?.(actual) ?? []),
      ]
    : []
  const botones = actual
    ? accionesCols.map((c) => c.celda(actual, true)).filter((n) => !vacio(n))
    : []

  return (
    <>
      <div className="overflow-x-auto">
        <table className={`w-full text-left text-sm ${minWidth}`}>
          <thead>
            <tr className={`border-b border-slate-200 ${theadClase}`}>
              {columnas.map((c) => (
                <th
                  key={c.titulo}
                  aria-sort={orden?.titulo === c.titulo ? (orden.desc ? 'descending' : 'ascending') : undefined}
                  className={`font-semibold ${c.derecha ? 'text-right' : ''} ${
                    c.movil ? 'px-3 py-3 md:px-5 md:py-3.5' : compacta && !c.escritorio ? 'hidden' : 'hidden px-5 py-3.5 md:table-cell'
                  } ${c.thClase ?? ''}`}
                >
                  {c.acciones ? (
                    c.titulo
                  ) : (
                    <button
                      type="button"
                      className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wide hover:text-brand-800 ${
                        c.derecha ? 'flex-row-reverse' : ''
                      }`}
                      onClick={() => alternar(c.titulo)}
                      aria-label={`Ordenar por ${c.titulo}`}
                    >
                      {c.titulo}
                      {orden?.titulo !== c.titulo ? (
                        <ChevronUpDownIcon className="h-3.5 w-3.5 opacity-40" />
                      ) : orden.desc ? (
                        <ChevronDownIcon className="h-3.5 w-3.5 text-brand-700" />
                      ) : (
                        <ChevronUpIcon className="h-3.5 w-3.5 text-brand-700" />
                      )}
                    </button>
                  )}
                </th>
              ))}
              <th className={`px-3 py-3 text-right font-semibold ${compacta ? 'md:px-5' : 'md:hidden'}`}>{compacta ? 'Detalle' : 'Ver ficha'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filas.length === 0 && vacia}
            {visibles.map((f) => (
              <tr
                key={getId(f)}
                className={`${alinearArriba ? 'align-top' : ''} ${filaClase?.(f) ?? ''}`}
                {...(filaProps?.(f) ?? {})}
              >
                {columnas.map((c) => (
                  <td
                    key={c.titulo}
                    className={`${c.derecha ? 'text-right' : ''} ${c.tdClase ?? ''} ${
                      c.movil ? 'px-3 py-3 md:px-5 md:py-4' : compacta && !c.escritorio ? 'hidden' : 'hidden px-5 py-4 md:table-cell'
                    }`}
                  >
                    {c.celda(f, false)}
                  </td>
                ))}
                <td className={`px-3 py-3 text-right ${compacta ? 'md:px-5 md:py-4' : 'md:hidden'}`}>
                  <button
                    type="button"
                    className={`btn-accion btn-accion-editar ${alinearArriba ? '-my-1' : ''}`}
                    onClick={() => setFichaId(getId(f))}
                    aria-label={`Ver ficha de ${ficha.etiqueta?.(f) ?? ficha.titulo(f)}`}
                  >
                    <EyeIcon className="h-4 w-4" /> {compacta ? 'Ver' : 'Ver ficha'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {paginar && <Paginacion paginacion={paginacion} />}

      {actual && (
        <Ficha
          titulo={ficha.titulo(actual)}
          subtitulo={ficha.subtitulo?.(actual)}
          lateral={ficha.lateral}
          onCerrar={() => setFichaId(null)}
          campos={campos}
          acciones={botones.length > 0 ? botones.map((b, i) => <Fragment key={i}>{b}</Fragment>) : null}
        />
      )}
    </>
  )
}
