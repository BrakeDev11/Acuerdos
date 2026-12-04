import { Archivo } from './archivo.model';

/** Acción de ejecución registrada por la DSN sobre un punto. */
export type Ejecucion = {
  id: number;
  puntoId: number;
  /** Texto de origen, p. ej. "Gestión DSN (002-2026-CPSN/JNJ - Acuerdo Quinto)". */
  origen: string;
  fecha: string;
  /** Número del documento emitido en la ejecución, si lo hubo. */
  documentoEmitido: string | null;
  descripcion: string | null;
  accionRealizada: string;
  /** Código del catálogo `estadosEjecucion`. */
  estado: string;
  archivoEmitido: Archivo | null;
  archivoSustento: Archivo | null;
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
};
