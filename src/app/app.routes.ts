import { Route } from '@angular/router';
import { moduleAccessGuard } from './core/auth/module-access.guard';
import { AppLayoutComponent } from './layout/app-layout.component';

export const routes: Route[] = [
  {
    path: 'sin-acceso',
    title: 'Sin acceso | Acuerdos CPSN',
    loadComponent: () => import('./modules/acuerdos-cpsn/sin-acceso/sin-acceso.component'),
  },
  {
    path: '',
    component: AppLayoutComponent,
    canActivate: [moduleAccessGuard],
    loadChildren: () => import('./modules/acuerdos-cpsn/acuerdos-cpsn.routes'),
  },
  { path: '**', redirectTo: '' },
];
