/**
 * Construye la expresión regular de las URL que deben llevar el token Bearer.
 *
 * El token se envía solo a la API propia del módulo (documento de configuración §3.1), nunca a
 * otros servidores.
 * @param apiUrl Base de la API, p. ej. `/acuerdos-cpsn-api/api/v1`.
 * @returns Patrón que coincide con la base y cualquier ruta debajo de ella.
 */
export function buildApiUrlPattern(apiUrl: string): RegExp {
  const base = apiUrl.replace(/\/+$/, '');
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}(?:[/?#]|$)`, 'i');
}
