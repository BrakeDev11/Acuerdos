/** Tipos de archivo del repositorio, en el orden del flujo (`GET /document-archive`). */
export const ARCHIVE_TYPES = [
  'DSN_DOCUMENT',
  'CPSN_MINUTES',
  'SG_REFERRAL',
  'PLENARY_MINUTES',
  'SG_MEMO',
  'EXECUTION',
] as const;

/** Tipo de archivo del repositorio: uno de `ARCHIVE_TYPES`. */
export type ArchiveType = (typeof ARCHIVE_TYPES)[number];

/** Un PDF del expediente de un documento DSN (`ArchiveItemDto`). */
export type ArchiveItem = {
  documentId: string;
  documentNumber: string;
  /** Posición de la etapa en el flujo (1 a 6). */
  typeOrder: number;
  type: ArchiveType;
  /** Número del documento que contiene el PDF, p. ej. "OFICIO N° 008-2026-CPSN/JNJ". */
  reference: string | null;
  date: string | null;
  fileId: string;
  originalName: string;
  sizeBytes: number | null;
};

/** Expediente de un documento DSN con todos los PDF de su trazabilidad (`ArchiveDocumentDto`). */
export type ArchiveDocument = {
  documentId: string;
  documentNumber: string;
  files: ArchiveItem[];
};

/** Filtros de `GET /document-archive`. */
export type ArchiveFilters = {
  type: ArchiveType | null;
  q: string;
  documentId?: string | null;
};
