import Modal from './Modal.jsx'

/** Confirmación antes de quitar un archivo; reemplaza al diálogo nativo del navegador. */
export default function ConfirmarEliminar({ nombre, onConfirmar, onCancelar }) {
  return (
    <Modal abierto={Boolean(nombre)} titulo="Eliminar archivo" onCerrar={onCancelar}>
      <p className="text-sm text-slate-600 [overflow-wrap:anywhere]">¿Eliminar «{nombre}»?</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onCancelar}>
          Cancelar
        </button>
        <button type="button" className="btn-peligro" onClick={onConfirmar}>
          Eliminar
        </button>
      </div>
    </Modal>
  )
}
