/** Página de resultados (`PageDto` del backend). `page` empieza en 0. */
export type Page<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

/** Parámetros de paginación y orden de las consultas (`sort=campo,asc|desc`). */
export type PageRequest = {
  page: number;
  size: number;
  sort?: `${string},${'asc' | 'desc'}`;
};
