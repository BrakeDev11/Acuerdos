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
};

/** Sección del menú lateral, con su título e ícono (p. ej. "Acuerdos CPSN"). */
export type NavigationGroup = {
  id: string;
  label: string;
  /** Ícono de lucide junto al título. */
  icon: string;
  /** Permiso necesario para ver la sección; sin él se muestra a todos los roles. */
  permiso?: Permission;
  items: readonly NavigationItem[];
};

/**
 * Menú del módulo. "Acuerdos CPSN" sigue el orden y los textos del prototipo aprobado;
 * "Mantenimiento" (solo ADMIN) separa la configuración del sistema del flujo de los acuerdos.
 */
export const NAVIGATION: readonly NavigationGroup[] = [
  {
    id: 'acuerdos',
    label: 'Acuerdos CPSN',
    icon: 'scale',
    items: [
      { id: 'seguimiento', label: 'SEGUIMIENTO ACUERDOS', route: '/seguimiento' },
      {
        id: 'documentos',
        label: 'DOCUMENTOS DSN',
        route: '/documentos',
        contador: 'pendientesDocumentos',
      },
      { id: 'sesiones-cpsn', label: 'SESIONES CPSN', route: '/sesiones-cpsn' },
      { id: 'sesiones-pleno', label: 'SESIONES PLENO', route: '/sesiones-pleno' },
      { id: 'repositorio', label: 'REPOSITORIO DSN', route: '/repositorio' },
    ],
  },
  {
    id: 'mantenimiento',
    label: 'Mantenimiento',
    icon: 'wrench',
    permiso: 'canAdminister',
    items: [
      { id: 'administracion', label: 'ADMINISTRACIÓN', route: '/mantenimiento/administracion' },
      { id: 'accesos', label: 'GESTIÓN DE ACCESOS', route: '/mantenimiento/accesos' },
    ],
  },
];
