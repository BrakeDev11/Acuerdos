import type { TrazaResumen } from './traza.model';
import { Archivo } from './archivo.model';
import { EstadoEtapa } from './seguimiento.model';

/** Filtro de avance de la bandeja de documentos. */
export type AvanceDocumento = 'TODOS' | 'PENDIENTES' | 'CERRADOS';

/** Parámetros de `GET /documentos`; los vacíos no se envían. */
export type DocumentosFiltros = {
  periodo: number | null;
  avance: AvanceDocumento;
  q: string;
};

/** Fila de la bandeja `GET /documentos` (vista `v_documento_avance`) con sus puntos. */
export type DocumentoBandeja = {
  documentoId: number;
  tipoDocumento: TipoDocumento;
  /** Número con prefijo, p. ej. "INFORME N° 026-2026-DSN/JNJ". */
  documentoNumero: string;
  documentoFecha: string;
  periodo: number;
  convocatoria: string | null;
  asunto: string;
  archivoId: number | null;
  /** Todos los puntos llegaron a su etapa final. */
  cerrado: boolean;
  conPuntosPendientes: boolean;
  totalPuntos: number;
  puntosVotadosCpsn: number;
  puntosRequierenPleno: number;
  puntosVistosPleno: number;
  /** Mismo formato que el `resumen` de la traza de cada punto. */
  puntos: TrazaResumen[];
};

/** Tipo de documento DSN. */
export type TipoDocumento = 'INFORME' | 'OFICIO' | 'OTROS';

/** Punto de un documento, tal como lo devuelve el detalle del documento. */
export type PuntoDetalle = {
  id: number;
  documentoId: number;
  nroOrden: number;
  /** "Punto Único" o "Punto i de n". */
  etiquetaPunto: string;
  materiaId: number;
  materia: string;
  descripcion: string;
  observaciones: string | null;
  estadoEtapa: EstadoEtapa;
  estadoDetalle: string;
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
};

/** Punto enviado al crear o editar un documento; sin `id` es un punto nuevo. */
export type PuntoRequest = {
  id?: number;
  materiaId: number;
  descripcion: string;
};

/**
 * Cuerpo de `POST /documentos` y `PUT /documentos/{id}` (especificación §6.6).
 *
 * En el PUT los puntos que no se envían se retiran y el backend renumera `nro_orden` según el
 * orden de la lista.
 */
export type DocumentoRequest = {
  tipoDocumento: TipoDocumento;
  /** Sin prefijo, p. ej. "015-2026-DSN/JNJ". */
  numero: string;
  fechaEmision: string;
  convocatoria?: string;
  referencia?: string;
  asunto: string;
  archivoId?: number;
  puntos: PuntoRequest[];
  /** Solo en el PUT: el `modificadoEn` leído, para detectar ediciones simultáneas. */
  modificadoEn?: string;
};

/** Documento DSN con sus puntos (`GET /documentos/{id}` y `traza.documento`). */
export type DocumentoDetalle = {
  id: number;
  tipoDocumento: TipoDocumento;
  /** Número sin prefijo, p. ej. "015-2026-DSN/JNJ". */
  numero: string;
  /** Número con prefijo, p. ej. "INFORME N° 015-2026-DSN/JNJ". */
  numeroCompleto: string;
  fechaEmision: string;
  periodo: number;
  convocatoria: string | null;
  referencia: string | null;
  asunto: string;
  archivo: Archivo | null;
  puntos: PuntoDetalle[];
  creadoPor: string;
  creadoEn: string;
  modificadoPor: string | null;
  /** Se reenvía en los PUT para el control de concurrencia. */
  modificadoEn: string | null;
};
