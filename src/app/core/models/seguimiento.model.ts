/** Etapa del punto; es el valor del filtro "Estado" y de los KPIs. */
export type EstadoEtapa =
  | 'PENDIENTE_CPSN'
  | 'PENDIENTE_PLENO'
  | 'PENDIENTE_EJECUCION'
  | 'IMPLEMENTADO'
  | 'CIERRE_CONOCIMIENTO';

/** Fila de la matriz: un punto con su traza (`v_traza_punto`, documento de configuración §4.3). */
export type TrazaPuntoFila = {
  puntoId: number;
  documentoId: number;
  documentoNumero: string;
  /** Fecha de negocio `yyyy-MM-dd`. */
  documentoFecha: string;
  periodo: number;
  convocatoria: string | null;
  /** "Punto Único" o "Punto i de n". */
  etiquetaPunto: string;
  materia: string;
  descripcion: string;
  observaciones: string | null;
  cpsnSesionNumero: string | null;
  cpsnSesionFecha: string | null;
  cpsnAcuerdoOrden: string | null;
  cpsnSentido: string | null;
  cpsnVotacion: string | null;
  rutaCodigo: string | null;
  rutaEtiqueta: string | null;
  remisionSgNumero: string | null;
  remisionSgFecha: string | null;
  plenoSesionNumero: string | null;
  plenoSentido: string | null;
  memorandoNumero: string | null;
  ejecucionesTotal: number;
  ultimaAccion: string | null;
  estadoEtapa: EstadoEtapa;
  /** Código para el texto y color del badge (ver `estadosDetalle` en catálogos). */
  estadoDetalle: string;
};

/** Filtros de la matriz. `null` o vacío significa "Todos". */
export type SeguimientoFiltros = {
  periodo: number | null;
  estado: EstadoEtapa | null;
  ruta: string | null;
  q: string;
};

/** Respuesta de `GET /seguimiento/kpis`. */
export type SeguimientoKpisDto = {
  periodo: number | null;
  totalDocumentos: number;
  totalPuntos: number;
  pendientesCpsn: number;
  pendientesPleno: number;
  enEjecucion: number;
  implementados: number;
  cierres: number;
};

/** Totales para las tarjetas KPI y los contadores del menú, indexados por etapa. */
export type SeguimientoKpis = {
  totalDocumentos: number;
  totalPuntos: number;
  porEstado: Record<EstadoEtapa, number>;
};

/** Formato de exportación de la matriz. */
export type FormatoExportacion = 'xlsx' | 'csv';
