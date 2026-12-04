/** Error de un campo del formulario devuelto por la API. */
export type ApiFieldError = {
  /** Ruta del campo igual que en el JSON enviado, p. ej. `puntos[0].materiaId`. */
  campo: string;
  mensaje: string;
};

/** Códigos funcionales de error acordados con el backend. */
export type ApiErrorCodigo =
  | 'VALIDACION'
  | 'NO_ENCONTRADO'
  | 'DUPLICADO'
  | 'TIENE_DEPENDENCIAS'
  | 'CONFLICTO_CONCURRENCIA'
  | 'REGLA_NEGOCIO'
  | 'ARCHIVO_INVALIDO'
  | 'ARCHIVO_GRANDE'
  | 'SIN_PERMISO'
  | 'ERROR_INTERNO'
  | 'SIN_CONEXION'
  | 'DESCONOCIDO';

/** Error normalizado que reciben los componentes, sin importar el formato de origen. */
export type ApiError = {
  status: number;
  codigo: ApiErrorCodigo | string;
  titulo: string;
  /** Mensaje para el usuario, en español. */
  detalle: string;
  traceId: string | null;
  errores: ApiFieldError[];
};
