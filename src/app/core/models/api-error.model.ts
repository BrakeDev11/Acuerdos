/** Error de un campo del formulario devuelto por la API (`errors[]`). */
export type ApiFieldError = {
  /** Ruta del campo igual que en el JSON enviado, p. ej. `points[0].topicId`. */
  field: string;
  message: string;
};

/** Códigos funcionales de error del backend (`ErrorResponseDto.code`, documento v1.3 §4.6). */
export type ApiErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'DUPLICATE'
  | 'HAS_DEPENDENCIES'
  | 'CONCURRENCY_CONFLICT'
  | 'FILE_TOO_LARGE'
  | 'INVALID_FILE'
  | 'BUSINESS_RULE'
  | 'INTERNAL_ERROR'
  | 'EXTERNAL_SERVICE'
  /** Generados en el frontend: sin respuesta del servidor o formato desconocido. */
  | 'NO_CONNECTION'
  | 'UNKNOWN';

/** Error normalizado que reciben los componentes. */
export type ApiError = {
  status: number;
  code: ApiErrorCode | string;
  /** Mensaje para el usuario, en español (`userMessage`). */
  userMessage: string;
  traceId: string | null;
  errors: ApiFieldError[];
};
