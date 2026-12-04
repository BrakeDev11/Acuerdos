/** Color del semáforo; lo decide el backend para cada `estadoDetalle`. */
export type Semaforo = 'VERDE' | 'AMBAR' | 'ROJO' | 'GRIS';

/** Elemento genérico de un catálogo de códigos. */
export type ItemCatalogo = {
  codigo: string;
  etiqueta: string;
};

/** Campos de los catálogos administrables (materias y rutas). */
type Administrable = {
  /** Posición en los selectores. */
  orden: number;
  /** Los inactivos no se ofrecen en formularios nuevos, pero siguen en los registros antiguos. */
  activo: boolean;
};

/** Materia de un punto (catálogo administrable `cat_materia`). */
export type Materia = Administrable & {
  id: number;
  nombre: string;
};

/** Ruta o destino de un acuerdo CPSN; define si pasa al Pleno y si requiere ejecución. */
export type RutaCpsn = ItemCatalogo &
  Administrable & {
    etiquetaCorta: string;
    requierePleno: boolean;
    requiereEjecucion: boolean;
    requiereRemision: boolean;
  };

/** Estado detallado de un punto con su color de semáforo. */
export type EstadoDetalle = ItemCatalogo & {
  semaforo: Semaforo;
};

/** Respuesta de `GET /catalogos` (se pide una sola vez al iniciar). */
export type Catalogos = {
  materias: Materia[];
  rutas: RutaCpsn[];
  tiposDocumento: ItemCatalogo[];
  tiposSesion: ItemCatalogo[];
  sentidosCpsn: ItemCatalogo[];
  votaciones: ItemCatalogo[];
  sentidosPleno: ItemCatalogo[];
  votacionesPleno: ItemCatalogo[];
  estadosEjecucion: ItemCatalogo[];
  estadosEtapa: ItemCatalogo[];
  estadosDetalle: EstadoDetalle[];
};

/** Nombre de los catálogos que se consultan por código (todos menos `materias`). */
export type CatalogoPorCodigo = {
  [K in keyof Catalogos]: Catalogos[K] extends readonly ItemCatalogo[] ? K : never;
}[keyof Catalogos];
