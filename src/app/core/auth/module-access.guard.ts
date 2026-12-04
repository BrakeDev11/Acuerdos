import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Permite entrar al módulo solo si `GET /me` confirma un rol ACUERDOS_*.
 *
 * Keycloak ya garantizó el login (`onLoad: 'login-required'`); un usuario autenticado sin rol
 * del módulo va a la pantalla "Sin acceso".
 * @returns `true` o la redirección a `/sin-acceso`.
 */
export const moduleAccessGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const estado = await inject(AuthService).cargarSesion();

  if (estado === 'activa') {
    return true;
  }
  return router.createUrlTree(['/sin-acceso'], {
    queryParams: { motivo: estado === 'sin-acceso' ? 'rol' : 'servicio' },
  });
};
