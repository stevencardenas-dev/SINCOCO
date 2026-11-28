import { ArrowPathIcon } from '@heroicons/react/24/outline'

/** Indicador de carga único de las pantallas; va junto al texto «Cargando…». */
export default function IconoCargando() {
  return <ArrowPathIcon className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
}
