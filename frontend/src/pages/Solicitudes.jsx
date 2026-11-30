import { useState } from 'react'
import SolicitudesHerramientas from './SolicitudesHerramientas.jsx'
import SolicitudesMateriales from './SolicitudesMateriales.jsx'
import Pestanas from '../components/Pestanas.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { CubeIcon, WrenchScrewdriverIcon } from '@heroicons/react/24/outline'

/**
 * Solicitudes al inventario, en pestañas como Gestión Administrativa:
 * Herramientas (HU-30) y Materiales (HU-08 · HU-36 · HU-26).
 *
 * Materiales reúne pedir y atender: el maestro de obra solicita y sigue su
 * estado; bodega aprueba, rechaza, despacha y cierra saldos en la misma tabla.
 * Antes bodega tenía además Materiales → Despachos, que era esta misma pantalla.
 */
const ICONOS_TAB = { herramientas: WrenchScrewdriverIcon, materiales: CubeIcon }

const TABS = [
  { id: 'herramientas', label: 'Herramientas', permiso: 'solicitudes_herramientas.listar' },
  { id: 'materiales', label: 'Materiales', permiso: 'solicitudes_materiales.listar' },
]

export default function Solicitudes() {
  const { puede } = useAuth()
  const tabs = TABS.filter((t) => puede(t.permiso))
  const [tab, setTab] = useState(tabs[0]?.id)
  if (tabs.length === 0) return null

  const activa = tabs.some((t) => t.id === tab) ? tab : tabs[0].id
  const pestanas =
    tabs.length > 1 ? (
      <Pestanas tabs={tabs.map((t) => ({ ...t, icono: ICONOS_TAB[t.id] }))} activo={activa} onCambiar={setTab} />
    ) : null

  if (activa === 'materiales') return <SolicitudesMateriales pestanas={pestanas} />

  return <SolicitudesHerramientas pestanas={pestanas} />
}
