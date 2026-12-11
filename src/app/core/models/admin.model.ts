/**
 * Administración del módulo (rol ACUERDOS_ADMIN): catálogos de materias y rutas, y consulta de la
 * bitácora de auditoría.
 */

/** Cuerpo de `POST /admin/topics` y `PUT /admin/topics/{id}` (`TopicRequestDto`). */
export type TopicRequest = {
  name: string;
  order: number;
  active: boolean;
};

/**
 * Cuerpo de `POST /admin/routes` y `PUT /admin/routes/{code}` (`RouteRequestDto`). El `code` solo
 * se fija al crear la ruta; después es su identificador en la URL.
 */
export type RouteRequest = {
  code: string;
  label: string;
  shortLabel: string;
  requiresPlenary: boolean;
  requiresExecution: boolean;
  requiresReferral: boolean;
  order: number;
  active: boolean;
};

/** Registro de `GET /admin/audit` (`AuditEntryDto`). */
export type AuditEntryDto = {
  id: string;
  table: string;
  recordId: string | null;
  action: string;
  user: string;
  sourceIp: string | null;
  eventAt: string;
  /** Datos anteriores, en JSON (texto). */
  before: string | null;
  /** Datos posteriores, en JSON (texto). */
  after: string | null;
};

/** Un campo que cambió en una operación auditada, con los valores tal como vienen del backend. */
export type AuditChange = {
  /** Nombre del campo en camelCase. */
  field: string;
  before: unknown;
  after: unknown;
};

/** Registro de auditoría ya preparado para la vista. */
export type AuditEntry = {
  id: string;
  eventAt: string;
  user: string;
  action: string;
  table: string;
  recordId: string | null;
  sourceIp: string | null;
  /** Campos que cambiaron (vacío si el backend no envía los datos). */
  changes: AuditChange[];
};

/** Filtros de `GET /admin/audit` (fechas `yyyy-MM-dd`; `to` es inclusivo). */
export type AuditFilters = {
  table: string | null;
  recordId: string | null;
  user: string | null;
  from: string | null;
  to: string | null;
};
