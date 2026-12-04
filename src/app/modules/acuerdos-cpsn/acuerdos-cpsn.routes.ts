import { Routes } from '@angular/router';

/** Pantallas del módulo (especificación frontend §6.2). Todas se cargan bajo demanda. */
const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'seguimiento' },
  {
    path: 'seguimiento',
    title: 'Matriz de seguimiento | Acuerdos CPSN',
    loadComponent: () => import('./seguimiento/seguimiento.component'),
  },
  {
    path: 'documentos',
    title: 'Documentos DSN | Acuerdos CPSN',
    loadComponent: () => import('./documentos/documentos.component'),
  },
  {
    path: 'sesiones-cpsn',
    title: 'Sesiones CPSN | Acuerdos CPSN',
    loadComponent: () => import('./sesiones-cpsn/sesiones-cpsn.component'),
  },
  {
    path: 'sesiones-pleno',
    title: 'Sesiones Pleno | Acuerdos CPSN',
    loadComponent: () => import('./sesiones-pleno/sesiones-pleno.component'),
  },
  {
    path: 'repositorio',
    title: 'Repositorio DSN | Acuerdos CPSN',
    loadComponent: () => import('./repositorio/repositorio.component'),
  },
];

export default routes;
