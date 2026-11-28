/**
 * Comprueba que los primeros bytes de un archivo correspondan a su tipo MIME
 * declarado: el cliente escribe el tipo, así que un .exe renombrado a .pdf no pasa.
 */
const FIRMAS = {
  'application/pdf': (b) => b.subarray(0, 5).toString('latin1') === '%PDF-',
  'image/png': (b) => b.subarray(0, 4).toString('latin1') === '\x89PNG',
  'image/jpeg': (b) => b.subarray(0, 3).toString('latin1') === '\xff\xd8\xff',
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
}

export function coincideFirma(buffer, mime) {
  const comprobar = FIRMAS[mime]
  return Boolean(comprobar && Buffer.isBuffer(buffer) && comprobar(buffer))
}
