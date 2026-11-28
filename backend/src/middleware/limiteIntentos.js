/**
 * Límite de intentos en memoria para las rutas públicas de autenticación
 * (login y restablecimiento): frena la fuerza bruta y el envío masivo de
 * correos. Cuenta por IP y, si viene, por usuario/correo del cuerpo.
 */
export function limiteIntentos({ maximo, ventanaMs, campo }) {
  const registros = new Map()

  setInterval(() => {
    const ahora = Date.now()
    for (const [clave, r] of registros) if (r.vence <= ahora) registros.delete(clave)
  }, ventanaMs).unref()

  return (req, res, next) => {
    const ahora = Date.now()
    const cuenta = campo ? String(req.body?.[campo] ?? '').trim().toLowerCase() : ''
    const clave = `${req.ip}|${cuenta}`
    const r = registros.get(clave)
    if (!r || r.vence <= ahora) {
      registros.set(clave, { intentos: 1, vence: ahora + ventanaMs })
      return next()
    }
    r.intentos += 1
    if (r.intentos > maximo) {
      const minutos = Math.ceil((r.vence - ahora) / 60000)
      res.set('Retry-After', String(Math.ceil((r.vence - ahora) / 1000)))
      return res.status(429).json({ error: `Demasiados intentos. Intente de nuevo en ${minutos} min.` })
    }
    return next()
  }
}
