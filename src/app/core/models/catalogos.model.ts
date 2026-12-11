/** Color del semáforo; lo decide el backend para cada `statusDetail`. */
export type TrafficLight = 'GREEN' | 'AMBER' | 'RED' | 'GREY';

/** Elemento genérico de un catálogo de códigos (`OptionDto`). */
export type CatalogOption = {
  code: string;
  label: string;
};

/** Campos de los catálogos administrables (materias y rutas). */
type Administrable = {
  /** Posición en los selectores. */
  order: number;
  /** Los inactivos no se ofrecen en formularios nuevos, pero siguen en los registros antiguos. */
  active: boolean;
};

/** Materia de un punto (`TopicDto`, catálogo administrable). */
export type Topic = Administrable & {
  id: string;
  name: string;
};

/** Ruta o destino de un acuerdo CPSN (`RouteDto`); define si pasa al Pleno y si requiere ejecución. */
export type Route = CatalogOption &
  Administrable & {
    id: string;
    shortLabel: string;
    requiresPlenary: boolean;
    requiresExecution: boolean;
    requiresReferral: boolean;
  };

/** Estado detallado de un punto con su color de semáforo (`StatusDetailOptionDto`). */
export type StatusDetailOption = CatalogOption & {
  trafficLight: TrafficLight;
};

/** Respuesta de `GET /catalogs` (se pide una sola vez al iniciar). */
export type Catalogs = {
  topics: Topic[];
  routes: Route[];
  documentTypes: CatalogOption[];
  sessionTypes: CatalogOption[];
  cpsnOutcomes: CatalogOption[];
  cpsnVotes: CatalogOption[];
  plenaryOutcomes: CatalogOption[];
  plenaryVotes: CatalogOption[];
  executionStatuses: CatalogOption[];
  stages: CatalogOption[];
  statusDetails: StatusDetailOption[];
};

/** Nombre de los catálogos que se consultan por código (todos menos `topics`). */
export type CatalogByCode = {
  [K in keyof Catalogs]: Catalogs[K] extends readonly CatalogOption[] ? K : never;
}[keyof Catalogs];
