/** Archivo binario recibido de la API, listo para guardar. */
export type ArchivoDescargado = {
  contenido: Blob;
  nombre: string;
};

/**
 * Obtiene el nombre de archivo de la cabecera `Content-Disposition`.
 *
 * Prefiere `filename*` (RFC 5987, admite tildes) y luego `filename`.
 * @param cabecera Valor de la cabecera, o `null` si no vino.
 * @param porDefecto Nombre a usar si la cabecera no lo trae.
 * @returns Nombre de archivo sin rutas.
 */
export function nombreDesdeContentDisposition(cabecera: string | null, porDefecto: string): string {
  if (!cabecera) {
    return porDefecto;
  }
  const extendido = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(cabecera);
  const simple = /filename\s*=\s*"?([^";]+)"?/.exec(cabecera);

  let nombre: string | undefined;
  if (extendido?.[1]) {
    try {
      nombre = decodeURIComponent(extendido[1].trim());
    } catch {
      nombre = undefined;
    }
  }
  nombre ??= simple?.[1]?.trim();

  // Se descarta cualquier ruta que venga en el nombre.
  const limpio = nombre?.split(/[\\/]/).pop()?.trim();
  return limpio ? limpio : porDefecto;
}

/**
 * Guarda un archivo en el equipo del usuario.
 * @param archivo Contenido y nombre del archivo.
 */
export function guardarArchivo(archivo: ArchivoDescargado): void {
  const url = URL.createObjectURL(archivo.contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.nombre;
  enlace.rel = 'noopener';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  // Se libera después de que el navegador inicie la descarga.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
