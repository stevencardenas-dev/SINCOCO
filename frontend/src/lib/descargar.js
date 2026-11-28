/**
 * Descarga un blob con el nombre indicado. La URL se revoca después del clic:
 * revocarla en el mismo instante puede cortar la descarga en algunos navegadores.
 */
export function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
