/**
 * Límite de intentos en memoria para las rutas públicas de autenticación
 * (login y restablecimiento): frena la fuerza bruta y el envío masivo de
 * correos. Cuenta por IP y, si viene, por usuario/correo del cuerpo.
 * Con `soloFallidos`, una petición que no responda 401 no consume intento.
 */
export function limiteIntentos({ maximo, ventanaMs, campo, soloFallidos = false }) {
  const registros = new Map()

  setInterval(() => {
    const ahora = Date.now()
    for (const [clave, r] of registros) if (r.vence <= ahora) registros.delete(clave)
  }, ventanaMs).unref()

  return (req, res, next) => {
    const ahora = Date.now()
    const cuenta = campo ? String(req.body?.[campo] ?? '').trim().toLowerCase() : ''
    const clave = `${req.ip}|${cuenta}`
    let r = registros.get(clave)
    if (!r || r.vence <= ahora) {
      r = { intentos: 0, vence: ahora + ventanaMs }
      registros.set(clave, r)
    }
    if (r.intentos >= maximo) {
      const minutos = Math.ceil((r.vence - ahora) / 60000)
      res.set('Retry-After', String(Math.ceil((r.vence - ahora) / 1000)))
      return res.status(429).json({ error: `Demasiados intentos. Intente de nuevo en ${minutos} min.` })
    }
    // Se cuenta al entrar (así las peticiones en paralelo no esquivan el límite)
    // y se devuelve el intento si al final no fue un fallo.
    r.intentos += 1
    if (soloFallidos) {
      res.on('finish', () => {
        if (res.statusCode !== 401) r.intentos -= 1
      })
    }
    return next()
  }
}
