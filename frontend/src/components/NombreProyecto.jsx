/**
 * Nombre y código de un proyecto en una celda de ancho fijo: el nombre largo se
 * corta en dos líneas y se ve completo al pasar el mouse, como en las tarjetas.
 */
export default function NombreProyecto({ nombre, codigo }) {
  return (
    <div className="w-56">
      <p className="line-clamp-2 font-medium text-slate-800 [overflow-wrap:anywhere]" title={nombre}>{nombre}</p>
      <p className="text-xs text-slate-500">{codigo}</p>
    </div>
  )
}
