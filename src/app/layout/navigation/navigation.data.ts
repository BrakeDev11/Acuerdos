/** Opción del menú lateral. */
export type NavigationItem = {
  id: string;
  label: string;
  route: string;
  /** Nombre del icono Lucide registrado por Fuse. */
  icon: string;
};

/** Menú del módulo (especificación §6.2). Los contadores se agregan con los KPIs. */
export const NAVIGATION: readonly NavigationItem[] = [
  {
    id: 'seguimiento',
    label: 'Matriz de seguimiento',
    route: '/seguimiento',
    icon: 'table-2',
  },
  {
    id: 'documentos',
    label: 'Documentos DSN',
    route: '/documentos',
    icon: 'file-text',
  },
  {
    id: 'sesiones-cpsn',
    label: 'Sesiones CPSN',
    route: '/sesiones-cpsn',
    icon: 'users-round',
  },
  {
    id: 'sesiones-pleno',
    label: 'Sesiones Pleno',
    route: '/sesiones-pleno',
    icon: 'landmark',
  },
  {
    id: 'repositorio',
    label: 'Repositorio DSN',
    route: '/repositorio',
    icon: 'folder-archive',
  },
];
