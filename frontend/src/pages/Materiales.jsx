import IconoCargando from '../components/IconoCargando.jsx'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUturnLeftIcon,
  BuildingStorefrontIcon,
  CubeIcon,
  PencilSquareIcon,
  PlusIcon,
  TruckIcon,
} from '@heroicons/react/24/outline'
import Pestanas from '../components/Pestanas.jsx'
import SolicitudesMateriales from './SolicitudesMateriales.jsx'
import Modal from '../components/Modal.jsx'
import ModalFormulario from '../components/ModalFormulario.jsx'
import { BotonDarDeBaja } from '../components/BotonesBaja.jsx'
import CampoMoneda from '../components/CampoMoneda.jsx'
import { TablaFicha } from '../components/Ficha.jsx'
import BotonActualizar from '../components/BotonActualizar.jsx'
import FiltrosDesplegable from '../components/FiltrosDesplegable.jsx'
import { Interruptor } from '../components/FiltrosControles.jsx'
import AlertaFormulario from '../components/AlertaFormulario.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { materialesApi } from '../services/materiales'
import { useRecurso } from '../hooks/useRecurso'
import { useFiltros } from '../hooks/useFiltros'
import { useFormulario } from '../hooks/useFormulario'
import { fmtCOP, fmtFecha } from '../lib/format.js'
import SelectBuscable from '../components/SelectBuscable.jsx'

/**
 * HU-07 (CU-07): catálogo de materiales con su código, categoría, unidad,
 * costo de referencia y nivel mínimo de existencia.
 *
 * Reglas que viven en el backend y aquí solo se reflejan:
 *   - el código es obligatorio, alfanumérico y único (se guarda en mayúsculas);
 *   - todo material requiere una categoría y una unidad de medida válidas;
 *   - el nivel mínimo es el umbral de las alertas de stock;
 *   - la existencia nace en cero y no se edita aquí: la mueven las entradas,
 *     salidas, traslados y devoluciones de inventario;
 *   - dar de baja (HU-18) no se permite mientras haya existencia en bodega.
 */

const VACIO = {
  codigo: '',
  categoria_id: '',
  descripcion: '',
  unidad_medida: '',
  costo_referencia: '',
  nivel_minimo: '',
}

const SIN_FILTROS = { buscar: '', categoria_id: '', almacen_id: '', bajo_minimo: '' }

const cantidad = (n) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(Number(n ?? 0))

// Búsqueda del inventario: ignora mayúsculas y tildes, como la colación de la base.
const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

const TABS = [
  { id: 'catalogo', label: 'Catálogo', icono: CubeIcon },
  { id: 'almacenes', label: 'Almacenes', icono: BuildingStorefrontIcon },
  // HU-36 · HU-26: bodega y administrador atienden aquí las solicitudes de materiales.
  { id: 'despachos', label: 'Despachos', icono: TruckIcon, permiso: 'solicitudes_materiales.resolver' },
]

export default function Materiales() {
  const { puede } = useAuth()
  const [tab, setTab] = useState('catalogo')
  const tabs = TABS.filter((t) => !t.permiso || puede(t.permiso))
  const activa = tabs.some((t) => t.id === tab) ? tab : tabs[0].id
  const pestanas = tabs.length > 1 ? <Pestanas tabs={tabs} activo={activa} onCambiar={setTab} /> : null

  if (activa === 'despachos') return <SolicitudesMateriales pestanas={pestanas} despachos />
  return activa === 'almacenes' ? <InventarioPorAlmacen pestanas={pestanas} /> : <CatalogoMateriales pestanas={pestanas} />
}

/**
 * Existencias por almacén: el catálogo dice cuánto hay en total; aquí se ve
 * cuánto hay en un almacén concreto. El backend ya devuelve solo los materiales
 * con saldo allí y su cantidad en `existencia_almacen`.
 */
function InventarioPorAlmacen({ pestanas }) {
  const [almacenes, setAlmacenes] = useState([])
  const [almacenId, setAlmacenId] = useState('')
  // Búsqueda por nombre o código dentro del almacén elegido.
  const [buscar, setBuscar] = useState('')
  const [errorAlmacenes, setErrorAlmacenes] = useState('')

  useEffect(() => {
    materialesApi
      .almacenes()
      .then((lista) => {
        setAlmacenes(lista)
        // Arranca en el central (o en el primero) para no abrir la pestaña vacía.
        const inicial = lista.find((a) => Number(a.es_central) === 1) ?? lista[0]
        setAlmacenId(String(inicial?.id ?? ''))
      })
      .catch(() => setErrorAlmacenes('No se pudieron cargar los almacenes. Recargue la página.'))
  }, [])

  const {
    datos: materiales,
    error,
    recargar,
  } = useRecurso(
    () => (almacenId ? materialesApi.listar({ almacen_id: almacenId }) : Promise.resolve([])),
    [almacenId],
    { mensaje: 'No se pudo cargar el inventario del almacén.', reiniciar: true },
  )

  const almacen = almacenes.find((a) => String(a.id) === String(almacenId))
  // La búsqueda se filtra en el navegador: el inventario de un almacén es corto y así
  // no se vacía la tabla ni se pide de nuevo en cada tecla.
  const visibles = useMemo(() => {
    const t = normalizar(buscar)
    if (!t) return materiales ?? []
    return (materiales ?? []).filter((m) => normalizar(m.descripcion).includes(t) || normalizar(m.codigo).includes(t))
  }, [materiales, buscar])

  return (
    <div className="space-y-6">
      <PageHeader
        accion={<BotonActualizar onClick={recargar} />}
        title="Materiales"
        subtitle="Inventario por almacén: qué materiales hay en cada bodega y en qué cantidad"
      />

      {pestanas}

      {(errorAlmacenes || error) && <AlertaFormulario mensaje={errorAlmacenes || error} />}

      {/* El almacén va en el panel de filtros (atajo F), como en los demás listados. */}
      <FiltrosDesplegable
        ariaLabel="Filtros del inventario por almacén"
        activos={almacenId ? 1 : 0}
        titulo="Filtrar inventario"
        resumen={
          almacen
            ? `${almacen.codigo}${almacen.ubicacion ? ` · ${almacen.ubicacion}` : ''}${Number(almacen.es_central) === 1 ? ' · Almacén central' : ''}${materiales !== null ? ` · ${materiales.length} ${materiales.length === 1 ? 'material' : 'materiales'} ${buscar ? 'que coinciden' : 'con existencia'}` : ''}`
            : 'Elija un almacén para ver su inventario.'
        }
      >
        {/* El buscador se muestra en la barra superior (FiltrosDesplegable lo saca del panel). */}
        <input
          type="search"
          placeholder="Buscar material por nombre o código…"
          aria-label="Buscar material"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
        <div>
          <label htmlFor="inv-almacen" className="label">
            Almacén
          </label>
          <SelectBuscable
            id="inv-almacen"
            className="input"
            value={almacenId}
            onChange={(e) => setAlmacenId(e.target.value)}
          >
            {almacenes.length === 0 && <option value="">Sin almacenes activos</option>}
            {almacenes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </SelectBuscable>
        </div>
      </FiltrosDesplegable>

      {materiales === null && !error && (
        <div className="card flex items-center gap-3 px-6 py-12 text-sm text-slate-500">
          <IconoCargando /> Cargando inventario…
        </div>
      )}

      {materiales !== null && visibles.length === 0 && !error && (
        <div className="card flex flex-col items-center gap-2 px-6 py-16 text-center">
          <CubeIcon className="h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">
            {!almacenId
              ? 'Elija un almacén para ver su inventario'
              : materiales.length === 0
                ? 'Este almacén no tiene materiales con existencia'
                : `Ningún material coincide con «${buscar}»`}
          </p>
          <p className="text-xs text-slate-500">
            {!almacenId
              ? 'Pulse F para abrir los filtros y seleccione el almacén.'
              : materiales.length === 0
                ? 'Registre una entrada de inventario o elija otro almacén.'
                : 'Pruebe con otro nombre o código, o borre la búsqueda.'}
          </p>
        </div>
      )}

      {materiales !== null && visibles.length > 0 && (
        <div className="card overflow-hidden">
          <TablaFicha
            paginar
            clavePagina={`${almacenId}|${buscar}`}
            filas={visibles}
            minWidth="md:min-w-[820px]"
            filaClase={() => 'transition hover:bg-slate-50/70'}
            ficha={{ titulo: (m) => m.descripcion, subtitulo: (m) => m.codigo }}
            columnas={[
              { titulo: 'Código', tdClase: 'font-medium tabular-nums text-slate-800', celda: (m) => m.codigo },
              {
                titulo: 'Material',
                movil: true,
                tdClase: 'text-slate-700',
                celda: (m) => (
                  <>
                    {m.descripcion}
                    <span className="block text-xs tabular-nums text-slate-400 md:hidden">{m.codigo}</span>
                  </>
                ),
              },
              { titulo: 'Categoría', tdClase: 'text-slate-600', celda: (m) => m.categoria },
              {
                titulo: 'En este almacén',
                movil: true,
                tdClase: 'tabular-nums font-semibold text-slate-800',
                celda: (m) => `${cantidad(m.existencia_almacen)} ${m.unidad_medida}`,
              },
              {
                titulo: 'En todas las bodegas',
                tdClase: 'tabular-nums text-slate-600',
                celda: (m) => `${cantidad(m.existencia_total)} ${m.unidad_medida}`,
              },
              {
                titulo: 'Nivel mínimo',
                tdClase: 'tabular-nums text-slate-600',
                celda: (m) => `${cantidad(m.nivel_minimo)} ${m.unidad_medida}`,
              },
              { titulo: 'Costo ref.', tdClase: 'tabular-nums text-slate-600', celda: (m) => fmtCOP(m.costo_referencia) },
            ]}
          />
        </div>
      )}
    </div>
  )
}

function CatalogoMateriales({ pestanas }) {
  const { puede } = useAuth()
  const puedeCrear = puede('materiales.crear')
  const puedeEditar = puede('materiales.editar')
  const puedeBaja = puede('materiales.dar_baja')

  // HU-18: por defecto no se muestran los materiales dados de baja.
  const [incluirInactivos, setIncluirInactivos] = useState(false)
  const [categorias, setCategorias] = useState([])
  const [unidades, setUnidades] = useState([])
  const [almacenes, setAlmacenes] = useState([])
  // Saldo por almacén del material que se está editando.
  const [porAlmacen, setPorAlmacen] = useState([])
  const {
    filtros,
    cambiar: cambiarFiltro,
    limpiar: limpiarFiltros,
    activos: filtrosActivos,
    hayFiltros,
  } = useFiltros(SIN_FILTROS)

  const {
    datos: materiales,
    error,
    setError,
    aviso,
    setAviso,
    recargar,
    ejecutar,
  } = useRecurso(
    () =>
      materialesApi.listar({
        incluirInactivos,
        buscar: filtros.buscar,
        categoria_id: filtros.categoria_id,
        almacen_id: filtros.almacen_id,
        bajo_minimo: filtros.bajo_minimo === '1',
      }),
    [incluirInactivos, filtros],
    { mensaje: 'No se pudo cargar el catálogo de materiales.' },
  )

  useEffect(() => {
    const fallo = () => setError('No se pudieron cargar categorías, unidades o almacenes. Recargue la página.')
    materialesApi.categorias().then(setCategorias).catch(fallo)
    materialesApi.unidades().then(setUnidades).catch(fallo)
    materialesApi.almacenes().then(setAlmacenes).catch(fallo)
  }, [])

  /** CU-07: registrar o actualizar. `registro` es el material en edición (null = nuevo). */
  const formulario = useFormulario(VACIO, {
    enviar: (f, material) => {
      const cuerpo = {
        ...f,
        categoria_id: f.categoria_id ? Number(f.categoria_id) : '',
        costo_referencia: f.costo_referencia === '' ? '' : Number(f.costo_referencia),
        nivel_minimo: f.nivel_minimo === '' ? '' : Number(f.nivel_minimo),
      }
      return material ? materialesApi.actualizar(material.id, cuerpo) : materialesApi.crear(cuerpo)
    },
    alGuardar: ({ material: m }, { registro }) => {
      setAviso(
        registro
          ? `${m.codigo} · ${m.descripcion}: información actualizada.`
          : `${m.codigo} · ${m.descripcion} registrado en el catálogo.`,
      )
      return recargar()
    },
    error: 'No se pudo guardar el material.',
  })
  const form = formulario.valores
  const editando = formulario.registro
  const campo = formulario.claseCampo

  /** HU-18: confirmación de «Dar de baja» (`registro` es el material). */
  const baja = useFormulario(null, {
    enviar: (_, m) => materialesApi.baja(m.id),
    alGuardar: (_, { registro: m }) => {
      formulario.cerrar()
      setError('')
      setAviso(`${m.codigo} · ${m.descripcion} se dio de baja del catálogo.`)
      return recargar()
    },
    error: 'No se pudo dar de baja el material.',
  })
  const porDarDeBaja = baja.registro

  const abrirEditar = (m) => {
    setAviso('')
    setPorAlmacen([])
    materialesApi.existencias(m.id).then(setPorAlmacen).catch(() => {})
    formulario.abrir(
      {
        codigo: m.codigo ?? '',
        categoria_id: String(m.categoria_id ?? ''),
        descripcion: m.descripcion ?? '',
        unidad_medida: m.unidad_medida ?? '',
        costo_referencia: m.costo_referencia == null ? '' : String(Math.round(Number(m.costo_referencia))),
        nivel_minimo: String(m.nivel_minimo ?? ''),
      },
      m,
    )
  }

  const reactivar = (m) =>
    ejecutar(() => materialesApi.reactivar(m.id), {
      exito: () => `Se reactivó ${m.codigo} · ${m.descripcion}.`,
      error: 'No se pudo reactivar el material.',
    })

  return (
    <div className="space-y-6">
      <PageHeader
        accion={<BotonActualizar onClick={recargar} />}
        title="Materiales"
        subtitle="Catálogo de materiales con su código, unidad, costo de referencia y nivel mínimo"
      >
        {puedeCrear && (
          <button className="btn-primary" onClick={() => formulario.abrir()}>
            <PlusIcon className="h-5 w-5" /> Nuevo material
          </button>
        )}
      </PageHeader>

      {pestanas}

      {error && <AlertaFormulario mensaje={error} />}
      {aviso && <AlertaFormulario tipo="aviso" mensaje={aviso} />}

      <FiltrosDesplegable
        pie={
          <Interruptor checked={incluirInactivos} onChange={setIncluirInactivos}>
            Dados de baja
          </Interruptor>
        }
        titulo="Buscar materiales" ariaLabel="Filtros de materiales" activos={filtrosActivos}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="xl:col-span-2">
            <label htmlFor="mat-buscar" className="label">
              Búsqueda
            </label>
            <input
              id="mat-buscar"
              type="search"
              className="input"
              placeholder="Código o descripción"
              value={filtros.buscar}
              onChange={(e) => cambiarFiltro('buscar', e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="mat-categoria" className="label">
              Categoría
            </label>
            <SelectBuscable
              id="mat-categoria"
              className="input"
              value={filtros.categoria_id}
              onChange={(e) => cambiarFiltro('categoria_id', e.target.value)}
            >
              <option value="">Todas</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </SelectBuscable>
          </div>
          <div>
            <label htmlFor="mat-almacen" className="label">
              Almacén
            </label>
            <SelectBuscable
              id="mat-almacen"
              className="input"
              value={filtros.almacen_id}
              onChange={(e) => cambiarFiltro('almacen_id', e.target.value)}
            >
              <option value="">Todos</option>
              {almacenes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </SelectBuscable>
          </div>
          <div>
            <label htmlFor="mat-stock" className="label">
              Existencia
            </label>
            <select
              id="mat-stock"
              className="input"
              value={filtros.bajo_minimo}
              onChange={(e) => cambiarFiltro('bajo_minimo', e.target.value)}
            >
              <option value="">Todas</option>
              <option value="1">En o bajo el nivel mínimo</option>
            </select>
          </div>
        </div>
        {materiales !== null && (
          <p className="text-xs text-slate-500">
            {materiales.length} {materiales.length === 1 ? 'material' : 'materiales'}{' '}
            {hayFiltros ? 'con los filtros aplicados' : 'en la lista'}
          </p>
        )}
      </FiltrosDesplegable>

      {(puedeCrear || puedeEditar) && (
        <ModalFormulario
          {...formulario.propsModal}
          titulo={editando ? 'Actualizar material' : 'Registrar material'}
          subtitulo={
            editando
              ? 'El cambio queda registrado en la bitácora de trazabilidad'
              : 'La existencia inicia en cero y se mueve con las entradas de inventario'
          }
          ancho="max-w-3xl"
          textoGuardar={editando ? 'Guardar cambios' : 'Registrar material'}
          acciones={
            editando &&
            puedeBaja && (
              <BotonDarDeBaja onClick={() => baja.abrir(null, editando)} />
            )
          }
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="m-codigo" className="label">
                Código
              </label>
              <input
                id="m-codigo"
                maxLength={30}
                autoComplete="off"
                className={campo('codigo')}
                value={form.codigo}
                onChange={(e) => formulario.cambiar('codigo', e.target.value)}
                required
              />
              <p className="mt-1 text-xs text-slate-500">Solo letras y números; único por material.</p>
            </div>
            <div>
              <label htmlFor="m-categoria" className="label">
                Categoría
              </label>
              <SelectBuscable
                id="m-categoria"
                className={campo('categoria_id')}
                value={form.categoria_id}
                onChange={(e) => formulario.cambiar('categoria_id', e.target.value)}
                required
              >
                <option value="">Seleccione una categoría…</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </SelectBuscable>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="m-descripcion" className="label">
                Descripción
              </label>
              <input
                id="m-descripcion"
                maxLength={255}
                className={campo('descripcion')}
                value={form.descripcion}
                onChange={(e) => formulario.cambiar('descripcion', e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="m-unidad" className="label">
                Unidad de medida
              </label>
              <SelectBuscable
                id="m-unidad"
                className={campo('unidad_medida')}
                value={form.unidad_medida}
                onChange={(e) => formulario.cambiar('unidad_medida', e.target.value)}
                required
              >
                <option value="">Seleccione una unidad…</option>
                {unidades.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </SelectBuscable>
            </div>
            <div>
              <label htmlFor="m-costo" className="label">
                Costo de referencia (COP)
              </label>
              <CampoMoneda
                id="m-costo"
                placeholder="0"
                value={form.costo_referencia}
                onChange={(v) => formulario.cambiar('costo_referencia', v)}
              />
            </div>
            <div>
              <label htmlFor="m-minimo" className="label">
                Nivel mínimo
              </label>
              <input
                id="m-minimo"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className={campo('nivel_minimo')}
                value={form.nivel_minimo}
                onChange={(e) => formulario.cambiar('nivel_minimo', e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">
                Con esta existencia o menos se genera la alerta de stock (0 = sin alerta).
              </p>
            </div>
            {editando && (
              <div>
                <span className="label">Existencia actual</span>
                <p className="input cursor-not-allowed bg-slate-50 tabular-nums text-slate-600">
                  {cantidad(editando.existencia_total)} {editando.unidad_medida}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Solo cambia con entradas, salidas, traslados y devoluciones.
                </p>
                {porAlmacen.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {porAlmacen.map((e) => (
                      <li key={e.almacen_id} className="flex justify-between gap-3">
                        <span>{e.almacen}</span>
                        <span className="tabular-nums">
                          {cantidad(e.cantidad)} {editando.unidad_medida}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </ModalFormulario>
      )}

      {/* Confirmación de «Dar de baja» (HU-18), encima del formulario de edición. */}
      <Modal
        abierto={baja.abierto}
        titulo={porDarDeBaja ? `¿Dar de baja ${porDarDeBaja.codigo} · ${porDarDeBaja.descripcion}?` : ''}
        onCerrar={() => !baja.guardando && baja.cerrar()}
        ancho="max-w-md"
      >
        <p className="text-sm text-slate-600">Al dar de baja este material:</p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
          <li>Deja de aparecer en el catálogo y no se puede usar en nuevos movimientos.</li>
          <li>No se borra nada: se conserva su historial y se puede reactivar desde «Incluir dados de baja».</li>
        </ul>
        <p className="mt-3 rounded-xl bg-accent-50 px-4 py-3 text-xs text-brand-800 ring-1 ring-accent-200">
          Si todavía hay existencia en bodega, primero hay que registrar su salida o traslado.
        </p>
        {baja.error && (
          <div className="mt-3">
            <AlertaFormulario mensaje={baja.error} />
          </div>
        )}
        <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            className="btn-primary disabled:opacity-60"
            disabled={baja.guardando}
            onClick={baja.guardar}
          >
            {baja.guardando ? 'Dando de baja…' : 'Dar de baja'}
          </button>
          <button type="button" className="btn-ghost" disabled={baja.guardando} onClick={baja.cerrar}>
            Cancelar
          </button>
        </div>
      </Modal>

      {materiales === null && !error && (
        <div className="card flex items-center gap-3 px-6 py-12 text-sm text-slate-500">
          <IconoCargando /> Cargando materiales…
        </div>
      )}

      {materiales !== null && materiales.length === 0 && !error && (
        <div className="card flex flex-col items-center gap-2 px-6 py-16 text-center">
          <CubeIcon className="h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">
            {hayFiltros ? 'Ningún material coincide con la búsqueda' : 'Aún no hay materiales registrados'}
          </p>
          {hayFiltros && <p className="text-xs text-slate-500">Ajuste o limpie los filtros para ver más.</p>}
        </div>
      )}

      {materiales !== null && materiales.length > 0 && (
        <div className="card overflow-hidden">
          <TablaFicha
            paginar
            clavePagina={`${JSON.stringify(filtros)}|${incluirInactivos}`}
            filas={materiales}
            minWidth="md:min-w-[900px]"
            filaClase={() => 'transition hover:bg-slate-50/70'}
            ficha={{
              titulo: (m) => m.descripcion,
              subtitulo: (m) => m.codigo,
            }}
            columnas={[
              {
                titulo: 'Código',
                tdClase: 'font-medium tabular-nums text-slate-800',
                celda: (m) => m.codigo,
              },
              {
                titulo: 'Material',
                movil: true,
                tdClase: 'text-slate-700',
                celda: (m) => (
                  <>
                    {m.descripcion}
                    <span className="block text-xs tabular-nums text-slate-400 md:hidden">{m.codigo}</span>
                    {!m.activo && (
                      <span className="badge ml-2 bg-slate-100 text-slate-500 ring-1 ring-slate-200">
                        Dado de baja
                      </span>
                    )}
                    {!m.activo && m.fecha_baja && (
                      <p className="text-xs text-slate-400">Desde {fmtFecha(m.fecha_baja)}</p>
                    )}
                  </>
                ),
              },
              { titulo: 'Categoría', tdClase: 'text-slate-600', celda: (m) => m.categoria },
              {
                titulo: 'Existencia',
                movil: true,
                tdClase: 'tabular-nums text-slate-700',
                celda: (m) => (
                  <>
                    {cantidad(m.existencia_total)}
                    {m.bajo_minimo && (
                      <span className="badge ml-2 bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                        Bajo mínimo
                      </span>
                    )}
                  </>
                ),
              },
              // Con un almacén elegido, «Existencia» sigue siendo el total y esta es la de ese almacén.
              ...(filtros.almacen_id
                ? [
                    {
                      titulo: 'En el almacén',
                      movil: true,
                      tdClase: 'tabular-nums font-medium text-slate-800',
                      celda: (m) => cantidad(m.existencia_almacen),
                    },
                  ]
                : []),
              { titulo: 'Unidad', tdClase: 'text-slate-600', celda: (m) => m.unidad_medida },
              {
                titulo: 'Nivel mínimo',
                tdClase: 'tabular-nums text-slate-600',
                celda: (m) => cantidad(m.nivel_minimo),
              },
              {
                titulo: 'Costo ref.',
                tdClase: 'tabular-nums text-slate-600',
                celda: (m) => (
                  <>
                    {fmtCOP(m.costo_referencia)}
                    <span className="text-xs text-slate-400"> / {m.unidad_medida}</span>
                  </>
                ),
              },
              {
                titulo: 'Acciones',
                acciones: true,
                // Un material dado de baja es historial: no se edita, solo se reactiva.
                celda: (m, enFicha) => {
                  if (m.activo ? !puedeEditar : !puedeBaja) return null
                  const botones = m.activo ? (
                    <button
                      className="btn-accion btn-accion-editar"
                      onClick={() => abrirEditar(m)}
                      aria-label={`Actualizar ${m.codigo}`}
                    >
                      <PencilSquareIcon className="h-4 w-4" /> Editar
                    </button>
                  ) : (
                    <button
                      className="btn-accion btn-accion-ok"
                      onClick={() => reactivar(m)}
                      aria-label={`Reactivar ${m.codigo}`}
                    >
                      <ArrowUturnLeftIcon className="h-4 w-4" /> Reactivar
                    </button>
                  )
                  return enFicha ? botones : <div className="-my-1 flex flex-col items-stretch gap-1.5">{botones}</div>
                },
              },
            ]}
          />
        </div>
      )}
    </div>
  )
}
