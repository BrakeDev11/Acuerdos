import { Permission } from '@/app/core/models/usuario-sesion.model';

/**
 * Contador que muestra una opción del menú. Solo queda el de puntos pendientes de votación en
 * "Documentos DSN"; los demás se retiraron a pedido de la DSN.
 */
export type ContadorMenu = 'pendientesDocumentos';

/** Opción del menú lateral. */
export type NavigationItem = {
  id: string;
  /** Texto en mayúsculas, como el prototipo. */
  label: string;
  route: string;
  /** Contador a la derecha; sin él no se muestra cifra. */
  contador?: ContadorMenu;
  /** Permiso necesario para ver la opción; sin él se muestra a todos los roles. */
  permiso?: Permission;
};

/** Menú del módulo, en el orden y con los textos del prototipo aprobado. */
export const NAVIGATION: readonly NavigationItem[] = [
  {
    id: 'seguimiento',
    label: 'SEGUIMIENTO ACUERDOS',
    route: '/seguimiento',
  },
  {
    id: 'documentos',
    label: 'DOCUMENTOS DSN',
    route: '/documentos',
    contador: 'pendientesDocumentos',
  },
  {
    id: 'sesiones-cpsn',
    label: 'SESIONES CPSN',
    route: '/sesiones-cpsn',
  },
  {
    id: 'sesiones-pleno',
    label: 'SESIONES PLENO',
    route: '/sesiones-pleno',
  },
  {
    id: 'repositorio',
    label: 'REPOSITORIO DSN',
    route: '/repositorio',
  },
  {
    id: 'administracion',
    label: 'ADMINISTRACIÓN',
    route: '/administracion',
    permiso: 'canAdminister',
  },
  {
    id: 'accesos',
    label: 'GESTIÓN DE ACCESOS',
    route: '/accesos',
    permiso: 'canAdminister',
  },
];
