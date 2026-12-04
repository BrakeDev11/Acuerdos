import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, ApiFieldError } from '@/app/core/models/api-error.model';

/** Mensajes por estado HTTP cuando la respuesta no trae un detalle utilizable. */
const MENSAJES_POR_ESTADO: Readonly<Record<number, string>> = {
  0: 'No se pudo conectar con el servidor. Verifique su conexión e intente nuevamente.',
  400: 'Revise los datos ingresados.',
  401: 'Su sesión ha expirado. Ingrese nuevamente.',
  403: 'No tiene permiso para realizar esta acción.',
  404: 'El registro no existe o fue eliminado.',
  409: 'El registro fue modificado por otro usuario o tiene dependencias. Recargue e intente de nuevo.',
  413: 'El archivo supera el tamaño máximo permitido (2 MB).',
  415: 'Solo se permiten archivos PDF.',
  422: 'La operación no cumple una regla de negocio.',
};

const MENSAJE_GENERICO = 'Ocurrió un error inesperado. Intente nuevamente.';

/**
 * Convierte un `HttpErrorResponse` en un `ApiError` uniforme.
 *
 * Acepta los dos formatos que puede devolver el backend: `ProblemDetail` (RFC 9457, acordado en
 * el documento de configuración del módulo) y el formato del estándar OTIGD §4
 * (`code`, `userMessage`, `technicalMessage`, `timestamp`, `path`).
 * @param error Error recibido de `HttpClient`.
 * @returns Error normalizado con un mensaje en español para el usuario.
 */
export function parseApiError(error: HttpErrorResponse): ApiError {
  const status = error.status;
  const body = toRecord(error.error);

  const codigo = readString(body, 'codigo') ?? readString(body, 'code') ?? codigoPorEstado(status);
  const detalleServidor = readString(body, 'detail') ?? readString(body, 'userMessage');
  const traceId = readString(body, 'traceId');

  let detalle = detalleServidor ?? MENSAJES_POR_ESTADO[status] ?? MENSAJE_GENERICO;
  if (status >= 500 && traceId) {
    detalle = `${MENSAJE_GENERICO} Código de seguimiento: ${traceId}`;
  }

  return {
    status,
    codigo,
    titulo: readString(body, 'title') ?? 'Error',
    detalle,
    traceId,
    errores: readFieldErrors(body),
  };
}

/**
 * Indica si un valor es un `ApiError` (el que relanza el interceptor).
 * @param error Valor capturado en un `catch` o en `subscribe({ error })`.
 * @returns `true` si tiene la forma de `ApiError`.
 */
export function esApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'detalle' in error &&
    typeof error.detalle === 'string' &&
    'status' in error
  );
}

/**
 * Mensaje para el usuario a partir de cualquier error capturado.
 * @param error Error recibido.
 * @param porDefecto Mensaje si el error no trae uno utilizable.
 * @returns Mensaje en español.
 */
export function mensajeDeError(error: unknown, porDefecto = MENSAJE_GENERICO): string {
  if (esApiError(error)) {
    return error.detalle;
  }
  if (error instanceof HttpErrorResponse) {
    return parseApiError(error).detalle;
  }
  return porDefecto;
}

function codigoPorEstado(status: number): string {
  switch (status) {
    case 0:
      return 'SIN_CONEXION';
    case 403:
      return 'SIN_PERMISO';
    case 404:
      return 'NO_ENCONTRADO';
    case 413:
      return 'ARCHIVO_GRANDE';
    case 415:
      return 'ARCHIVO_INVALIDO';
    default:
      return status >= 500 ? 'ERROR_INTERNO' : 'DESCONOCIDO';
  }
}

function toRecord(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      return toRecord(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(body: Record<string, unknown>, key: string): string | null {
  const value = body[key];
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function readFieldErrors(body: Record<string, unknown>): ApiFieldError[] {
  const errors = body['errors'];
  if (!Array.isArray(errors)) {
    return [];
  }
  return errors
    .map((item) => toRecord(item))
    .map((item) => ({
      campo: readString(item, 'campo') ?? readString(item, 'field') ?? '',
      mensaje: readString(item, 'mensaje') ?? readString(item, 'message') ?? '',
    }))
    .filter((item) => item.campo !== '' && item.mensaje !== '');
}
