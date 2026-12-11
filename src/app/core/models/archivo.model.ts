/**
 * PDF almacenado en el servidor (`FileDto`). Lo devuelve `POST /files` y viene dentro de
 * documentos, sesiones, remisiones, memorandos y ejecuciones.
 */
export type FileInfo = {
  id: string;
  originalName: string;
  sizeBytes: number;
  mimeType?: string | null;
  createdAt?: string | null;
};

/** Avance de una subida de PDF. */
export type FileUpload =
  | { state: 'uploading'; progress: number }
  | { state: 'done'; file: FileInfo };
