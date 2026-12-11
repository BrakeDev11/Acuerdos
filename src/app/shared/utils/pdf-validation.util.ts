/** Firma con la que empieza todo archivo PDF. */
const FIRMA_PDF = '%PDF-';

/**
 * Valida un PDF antes de subirlo: extensión, tipo MIME, tamaño y firma del contenido.
 *
 * La firma evita que un archivo renombrado a `.pdf` llegue al servidor (el backend vuelve a
 * validar; esto solo ahorra la subida y da un mensaje claro).
 * @param archivo Archivo elegido por el usuario.
 * @param maxBytes Tamaño máximo permitido.
 * @returns Mensaje de error en español, o `null` si el archivo es válido.
 */
export async function validarPdf(archivo: File, maxBytes: number): Promise<string | null> {
  const esPdfPorNombre = archivo.name.toLowerCase().endsWith('.pdf');
  const esPdfPorTipo = archivo.type === '' || archivo.type === 'application/pdf';
  if (!esPdfPorNombre || !esPdfPorTipo) {
    return 'Solo se permiten archivos PDF.';
  }
  if (archivo.size === 0) {
    return 'El archivo está vacío.';
  }
  if (archivo.size > maxBytes) {
    return `El archivo supera el tamaño máximo permitido (${formatearTamano(maxBytes)}).`;
  }
  const inicio = await leerBytes(archivo.slice(0, FIRMA_PDF.length));
  const firma = String.fromCharCode(...inicio);
  if (firma !== FIRMA_PDF) {
    return 'El archivo no es un PDF válido.';
  }
  return null;
}

/** Lee un fragmento binario con `FileReader` (compatible con todos los navegadores soportados). */
function leerBytes(fragmento: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(new Uint8Array(lector.result as ArrayBuffer));
    lector.onerror = () => reject(lector.error ?? new Error('No se pudo leer el archivo.'));
    lector.readAsArrayBuffer(fragmento);
  });
}

/**
 * Tamaño legible de un archivo.
 * @param bytes Tamaño en bytes.
 * @returns Texto como "850 KB" o "1,5 MB".
 */
export function formatearTamano(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  const megas = bytes / (1024 * 1024);
  return `${megas.toLocaleString('es-PE', { maximumFractionDigits: 1 })} MB`;
}
