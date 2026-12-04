/**
 * PDF almacenado en el servidor: `ArchivoDto` del backend. Lo devuelve `POST /archivos` y viene
 * dentro de documentos, sesiones, remisiones, memorandos y ejecuciones.
 */
export type Archivo = {
  id: number;
  nombreOriginal: string;
  tamanoBytes: number;
  mimeType?: string;
  creadoEn?: string;
};

/** Avance de una subida de PDF. */
export type SubidaArchivo =
  | { estado: 'subiendo'; progreso: number }
  | { estado: 'completa'; archivo: Archivo };
