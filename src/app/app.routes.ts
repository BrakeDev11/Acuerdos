import { Route } from '@angular/router';
import { moduleAccessGuard } from './core/auth/module-access.guard';
import { AppLayoutComponent } from './layout/app-layout.component';

/**
 * Rutas raíz. `sin-acceso` queda fuera del guard; el resto carga el módulo dentro del layout
 * solo si `moduleAccessGuard` lo permite. Una ruta desconocida vuelve al inicio.
 */
export const routes: Route[] = [
  {
    path: 'sin-acceso',
    title: 'Sin acceso | Acuerdos CPSN',
    loadComponent: () => import('./modules/acuerdos-cpsn/no-access/sin-acceso.component'),
  },
  {
    path: '',
    component: AppLayoutComponent,
    canActivate: [moduleAccessGuard],
    loadChildren: () => import('./modules/acuerdos-cpsn/acuerdos-cpsn.routes'),
  },
  { path: '**', redirectTo: '' },
];
