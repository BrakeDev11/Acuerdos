import { Routes } from '@angular/router';
import { permisoGuard } from '@/app/core/auth/permission.guard';

/**
 * Pantallas del módulo (especificación frontend §6.2). Todas se cargan bajo demanda dentro del
 * contenedor con la banda, los indicadores y las pestañas del prototipo.
 */
const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./acuerdos-cpsn-shell.component'),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'seguimiento' },
      {
        path: 'seguimiento',
        title: 'Matriz de seguimiento | Acuerdos CPSN',
        loadComponent: () => import('./tracking/seguimiento.component'),
      },
      {
        path: 'documentos',
        title: 'Documentos DSN | Acuerdos CPSN',
        loadComponent: () => import('./documents/documentos.component'),
      },
      {
        path: 'sesiones-cpsn',
        title: 'Sesiones CPSN | Acuerdos CPSN',
        loadComponent: () => import('./cpsn-sessions/sesiones-cpsn.component'),
      },
      {
        path: 'sesiones-pleno',
        title: 'Sesiones Pleno | Acuerdos CPSN',
        loadComponent: () => import('./plenary-sessions/sesiones-pleno.component'),
      },
      {
        path: 'repositorio',
        title: 'Repositorio DSN | Acuerdos CPSN',
        loadComponent: () => import('./repository/repositorio.component'),
      },
      // Mantenimiento del sistema (solo ADMIN): fuera del flujo de los acuerdos.
      {
        path: 'mantenimiento',
        canActivate: [permisoGuard('canAdminister')],
        loadComponent: () => import('./maintenance/mantenimiento.component'),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'administracion' },
          {
            path: 'administracion',
            title: 'Administración | Acuerdos CPSN',
            loadComponent: () => import('./admin/administracion.component'),
          },
          {
            path: 'accesos',
            title: 'Gestión de accesos | Acuerdos CPSN',
            loadComponent: () => import('./access/accesos.component'),
          },
        ],
      },
      // Direcciones anteriores (enlaces guardados).
      { path: 'administracion', redirectTo: 'mantenimiento/administracion' },
      { path: 'accesos', redirectTo: 'mantenimiento/accesos' },
    ],
  },
];

export default routes;
