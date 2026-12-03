import { useEffect } from 'react'

/**
 * Atajo de teclado que lleva el foco a un buscador: `K` en la barra superior y
 * `B` en la búsqueda del módulo abierto. Sigue la regla de los demás atajos de
 * la interfaz (`F` de filtros): no actúa al escribir en un campo, con
 * Ctrl/Alt/Cmd, al mantener la tecla ni con una ventana abierta.
 *
 * Con `ref` enfoca ese campo (la barra superior). Sin `ref` busca el primer
 * `input[type="search"]` visible de la página fuera de la cabecera, que es el
 * buscador del módulo: la barra superior no se lleva ese atajo.
 */
export function useAtajoBusqueda(tecla, { ref = null } = {}) {
  useEffect(() => {
    const alTeclear = (e) => {
      if (e.key.toLowerCase() !== tecla || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const t = e.target
      if (t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName ?? '')) return
      if (document.querySelector('[role="dialog"]')) return
      const campo = ref?.current
        ?? [...document.querySelectorAll('input[type="search"]')]
          .find((el) => el.offsetParent !== null && !el.closest('header'))
      // Un buscador oculto (pantalla angosta, rol sin acceso) no se enfoca.
      if (!campo || campo.offsetParent === null) return
      e.preventDefault()
      campo.focus()
      campo.select?.()
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [tecla, ref])
}
