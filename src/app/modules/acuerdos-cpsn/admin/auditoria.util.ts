import { AuditChange, AuditEntry, AuditEntryDto } from '@/app/core/models/admin.model';
import { CatalogByCode } from '@/app/core/models/catalogos.model';
import { Page } from '@/app/core/models/page.model';
import { formatearFechaPe } from '@/app/shared/pipes/fecha-pe.pipe';

type Fila = Record<string, unknown>;

function esObjeto(valor: unknown): valor is Fila {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function comoObjeto(valor: unknown): Fila | null {
  if (typeof valor === 'string') {
    try {
      const leido: unknown = JSON.parse(valor);
      return esObjeto(leido) ? leido : null;
    } catch {
      return null;
    }
  }
  return esObjeto(valor) ? valor : null;
}

function vacio(valor: unknown): boolean {
  return valor === null || valor === undefined || valor === '';
}

/** Igualdad por contenido (los valores pueden ser objetos, como los datos de un PDF). */
function iguales(a: unknown, b: unknown): boolean {
  return (vacio(a) && vacio(b)) || JSON.stringify(a) === JSON.stringify(b);
}

/** `minutes_file_id` → `minutesFileId`, para tratar igual columnas y propiedades JSON. */
function aCamel(campo: string): string {
  return campo.replace(/_([a-z0-9])/g, (_, letra: string) => letra.toUpperCase());
}

/**
 * Campos que cambiaron entre los datos anteriores y los nuevos, en el orden en que llegan.
 * @param antes Datos previos (texto JSON u objeto), o `null` en una creación.
 * @param despues Datos nuevos (texto JSON u objeto), o `null` en una eliminación.
 * @returns Un cambio por campo distinto, con los valores tal como vienen del backend.
 */
export function cambiosAuditoria(antes: unknown, despues: unknown): AuditChange[] {
  const previo = comoObjeto(antes) ?? {};
  const nuevo = comoObjeto(despues) ?? {};
  const campos = [...new Set([...Object.keys(previo), ...Object.keys(nuevo)])];
  return campos
    .map((campo) => ({ field: aCamel(campo), before: previo[campo], after: nuevo[campo] }))
    .filter((cambio) => !iguales(cambio.before, cambio.after));
}

/**
 * Prepara un registro de `GET /admin/audit`: interpreta `before` y `after` (texto JSON) y deja
 * solo los campos que cambiaron.
 * @param dto Registro recibido.
 * @returns Registro con los cambios separados por campo.
 */
export function normalizarRegistro(dto: AuditEntryDto): AuditEntry {
  return {
    id: dto.id,
    eventAt: dto.eventAt,
    user: dto.user,
    action: (dto.action ?? '—').toUpperCase(),
    table: dto.table,
    recordId: dto.recordId,
    sourceIp: dto.sourceIp,
    changes: cambiosAuditoria(dto.before, dto.after),
  };
}

/**
 * Normaliza la página de auditoría.
 * @param pagina Respuesta de `GET /admin/audit`.
 * @returns Página con los registros separados por campo.
 */
export function normalizarAuditoria(pagina: Page<AuditEntryDto>): Page<AuditEntry> {
  return { ...pagina, content: (pagina.content ?? []).map(normalizarRegistro) };
}

// ── Presentación para cualquier usuario ──────────────────────────────────────

/**
 * IP de origen tal como la registró el backend (RF-SSA-ADM-003). El backend la toma de la
 * conexión (`getRemoteAddr()` detrás de NGINX), nunca del cliente; aquí solo se presenta.
 * @param ip Valor de `sourceIp`.
 * @returns IP legible (sin el prefijo IPv6 `::ffff:` de las IPv4), o `null` si no hay.
 */
export function ipLegible(ip: string | null | undefined): string | null {
  const valor = ip?.trim() ?? '';
  if (valor === '') {
    return null;
  }
  return valor.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');
}

/** Tipo de operación, en palabras. */
export type Operacion = 'REGISTRO' | 'MODIFICACION' | 'ELIMINACION' | 'OTRA';

/**
 * Clasifica la operación auditada.
 * @param accion `INSERT`, `UPDATE`, `DELETE` u otra.
 * @returns Operación en palabras.
 */
export function tipoOperacion(accion: string): Operacion {
  if (/CREA|INSERT|REGISTR/.test(accion)) {
    return 'REGISTRO';
  }
  if (/EDIT|UPDATE|ACTUALIZ|MODIFIC/.test(accion)) {
    return 'MODIFICACION';
  }
  return /ELIMIN|DELETE|BORR/.test(accion) ? 'ELIMINACION' : 'OTRA';
}

const ETIQUETAS_OPERACION: Readonly<Record<Operacion, string>> = {
  REGISTRO: 'Registro',
  MODIFICACION: 'Modificación',
  ELIMINACION: 'Eliminación',
  OTRA: 'Otra',
};

/**
 * Etiqueta de la operación para la tabla.
 * @param accion Código recibido.
 * @returns "Registro", "Modificación", "Eliminación" o el código si no se reconoce.
 */
export function etiquetaOperacion(accion: string): string {
  const tipo = tipoOperacion(accion);
  return tipo === 'OTRA' ? accion : ETIQUETAS_OPERACION[tipo];
}

/** Color de la operación en la tabla de auditoría. */
export function tonoAccion(accion: string): 'VERDE' | 'AZUL' | 'ROJO' | 'GRIS' {
  switch (tipoOperacion(accion)) {
    case 'REGISTRO':
      return 'VERDE';
    case 'MODIFICACION':
      return 'AZUL';
    case 'ELIMINACION':
      return 'ROJO';
    default:
      return 'GRIS';
  }
}

/** Tablas auditadas, sin su prefijo (`trx_`, `cat_`), con su nombre para el usuario. */
const ETIQUETAS_TABLA: Readonly<Record<string, string>> = {
  documento: 'Documento DSN',
  punto: 'Punto del documento',
  sesion_cpsn: 'Sesión CPSN',
  acuerdo_cpsn: 'Acuerdo CPSN',
  acuerdo_cpsn_punto: 'Puntos de un acuerdo CPSN',
  remision_sg: 'Remisión a SG',
  remision_sg_acuerdo: 'Acuerdos de una remisión a SG',
  sesion_pleno: 'Sesión del Pleno',
  acuerdo_pleno: 'Acuerdo del Pleno',
  acuerdo_pleno_punto: 'Puntos de un acuerdo del Pleno',
  memorando_sg: 'Memorando SG',
  ejecucion: 'Acción de ejecución',
  archivo: 'Archivo PDF',
  materia: 'Materia (catálogo)',
  ruta_cpsn: 'Ruta CPSN (catálogo)',
};

function tablaBase(tabla: string): string {
  return tabla.toLowerCase().replace(/^(trx|cat|tbl|adm)_/, '');
}

/**
 * Nombre de la tabla para el usuario.
 * @param tabla Nombre técnico, p. ej. `trx_ejecucion`.
 * @returns P. ej. "Acción de ejecución"; si no se conoce, el nombre sin prefijo y con espacios.
 */
export function etiquetaTabla(tabla: string): string {
  const base = tablaBase(tabla);
  const conocida = ETIQUETAS_TABLA[base];
  if (conocida) {
    return conocida;
  }
  const texto = base.replace(/_/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Nombre de cada campo para el usuario (claves en camelCase, como el JSON de la API). */
const ETIQUETAS_CAMPO: Readonly<Record<string, string>> = {
  documentType: 'Tipo de documento',
  number: 'Número',
  fullNumber: 'Número',
  issueDate: 'Fecha de emisión',
  call: 'Convocatoria',
  reference: 'Referencia',
  subject: 'Asunto',
  file: 'PDF',
  period: 'Período',
  sequence: 'N.° de sesión',
  sessionDate: 'Fecha de sesión',
  sessionType: 'Tipo de sesión',
  minutesSigned: 'Acta firmada',
  minutesSignedDate: 'Fecha de firma del acta',
  minutesReceived: 'Acta recibida',
  minutesReceivedDate: 'Fecha de recepción del acta',
  minutesFile: 'PDF del acta',
  order: 'N.° de orden',
  orderText: 'Orden del acuerdo',
  outcome: 'Sentido',
  vote: 'Votación',
  voteDetail: 'Detalle de la votación',
  routeCode: 'Ruta / destino',
  text: 'Texto del acuerdo',
  referralDate: 'Fecha de remisión',
  description: 'Descripción',
  memoDate: 'Fecha del memorando',
  executionDate: 'Fecha de la acción',
  issuedDocument: 'Documento emitido',
  actionTaken: 'Acción realizada',
  status: 'Estado',
  issuedFile: 'PDF del documento emitido',
  supportFile: 'PDF de sustento',
  origin: 'Origen',
  originalName: 'Nombre del archivo',
  topicId: 'Materia',
  topic: 'Materia',
  pointLabel: 'Punto',
  observations: 'Observaciones',
  stage: 'Etapa',
  statusDetail: 'Estado detallado',
  pointIds: 'Puntos',
  agreementIds: 'Acuerdos',
  name: 'Nombre',
  code: 'Código',
  label: 'Nombre',
  shortLabel: 'Nombre corto',
  active: 'Activo',
  requiresPlenary: 'Pasa al Pleno',
  requiresExecution: 'Requiere ejecución',
  requiresReferral: 'Requiere remisión a SG',
};

/**
 * Campos técnicos que no se muestran: identificadores internos, datos de control y datos del
 * almacenamiento de archivos.
 */
const CAMPOS_TECNICOS = new Set([
  'id',
  'version',
  'createdAt',
  'createdBy',
  'updatedAt',
  'updatedBy',
  'relativePath',
  'storagePath',
  'path',
  'sha256',
  'hash',
  'checksum',
  'mimeType',
  'sizeBytes',
  'deleted',
]);

function esCampoTecnico(campo: string): boolean {
  // Los `...Id` son identificadores internos; la materia se traduce a su nombre.
  return CAMPOS_TECNICOS.has(campo) || (campo.endsWith('Id') && campo !== 'topicId');
}

/** Catálogo que traduce cada campo de código; el del Pleno depende de la tabla. */
function catalogoDelCampo(campo: string, tabla: string): CatalogByCode | null {
  const pleno = tablaBase(tabla).includes('pleno');
  switch (campo) {
    case 'documentType':
      return 'documentTypes';
    case 'sessionType':
      return 'sessionTypes';
    case 'outcome':
      return pleno ? 'plenaryOutcomes' : 'cpsnOutcomes';
    case 'vote':
      return pleno ? 'plenaryVotes' : 'cpsnVotes';
    case 'status':
      return 'executionStatuses';
    case 'stage':
      return 'stages';
    case 'statusDetail':
      return 'statusDetails';
    default:
      return null;
  }
}

/** Lo que la vista necesita de los catálogos para traducir códigos. */
export type TraductorAuditoria = {
  etiqueta: (catalogo: CatalogByCode, codigo: string) => string;
  /** Nombre de una materia por su `id`, o `null` si no está en el catálogo. */
  materia: (id: string) => string | null;
  /** Nombre de una ruta por su código, o `null` si no está en el catálogo. */
  ruta: (codigo: string) => string | null;
};

const FECHA_O_FECHA_HORA = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/;

function plural(n: number, singular: string, varios: string): string {
  return `${n} ${n === 1 ? singular : varios}`;
}

/**
 * Valor de un campo escrito para el usuario.
 * @param campo Campo en camelCase.
 * @param valor Valor tal como vino del backend.
 * @param tabla Tabla del registro (decide el catálogo del Pleno o de la CPSN).
 * @param t Traductor de códigos.
 * @returns Texto legible, o '' si el valor está vacío.
 */
export function valorLegible(
  campo: string,
  valor: unknown,
  tabla: string,
  t: TraductorAuditoria
): string {
  if (vacio(valor)) {
    return '';
  }
  if (typeof valor === 'boolean') {
    return valor ? 'Sí' : 'No';
  }
  if (Array.isArray(valor)) {
    if (campo === 'pointIds') {
      return plural(valor.length, 'punto', 'puntos');
    }
    if (campo === 'agreementIds') {
      return plural(valor.length, 'acuerdo', 'acuerdos');
    }
    return valor
      .map((item) => valorLegible(campo, item, tabla, t))
      .filter(Boolean)
      .join(', ');
  }
  if (esObjeto(valor)) {
    // Un PDF u otra entidad anidada: se muestra su nombre, no su JSON.
    const nombre =
      valor['originalName'] ?? valor['fullNumber'] ?? valor['name'] ?? valor['label'] ?? null;
    return typeof nombre === 'string' ? nombre : '(dato adjunto)';
  }
  const texto = String(valor);
  if (campo === 'topicId') {
    return t.materia(texto) ?? 'Materia no encontrada en el catálogo';
  }
  if (campo === 'routeCode') {
    return t.ruta(texto) ?? texto;
  }
  const catalogo = catalogoDelCampo(campo, tabla);
  if (catalogo) {
    return t.etiqueta(catalogo, texto);
  }
  if (typeof valor === 'string' && FECHA_O_FECHA_HORA.test(texto)) {
    return formatearFechaPe(texto, texto.includes('T') ? 'hora' : 'fecha');
  }
  return texto;
}

/** Un campo del detalle, ya en palabras. */
export type CambioLegible = {
  campo: string;
  /** Valor anterior ('' si no había). */
  antes: string;
  /** Valor nuevo ('' si se borró). */
  despues: string;
};

/** Detalle de un registro de auditoría para cualquier usuario. */
export type DetalleAuditoria = {
  operacion: Operacion;
  /** Frase de encabezado, p. ej. "Datos registrados". */
  titulo: string;
  cambios: CambioLegible[];
};

const TITULOS: Readonly<Record<Operacion, string>> = {
  REGISTRO: 'Datos registrados',
  MODIFICACION: 'Campos modificados',
  ELIMINACION: 'Datos eliminados',
  OTRA: 'Detalle',
};

/**
 * Detalle legible de un registro: sin campos técnicos, con nombres de campo en español y los
 * códigos, fechas, archivos y valores lógicos traducidos.
 * @param registro Registro normalizado.
 * @param t Traductor de códigos.
 * @returns Operación, título y campos.
 */
export function detalleAuditoria(registro: AuditEntry, t: TraductorAuditoria): DetalleAuditoria {
  const operacion = tipoOperacion(registro.action);
  const cambios = registro.changes
    .filter((cambio) => !esCampoTecnico(cambio.field))
    .map((cambio) => ({
      campo: ETIQUETAS_CAMPO[cambio.field] ?? cambio.field,
      antes: valorLegible(cambio.field, cambio.before, registro.table, t),
      despues: valorLegible(cambio.field, cambio.after, registro.table, t),
    }))
    .filter((cambio) => cambio.antes !== cambio.despues);
  return { operacion, titulo: TITULOS[operacion], cambios };
}
