import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Permission } from '@/app/core/models/usuario-sesion.model';
import { AuthService } from './auth.service';

/**
 * Deja entrar a una pantalla solo si el usuario tiene el permiso de interfaz indicado; si no,
 * vuelve a la matriz. Es una comodidad: la API vuelve a validar cada operación.
 * @param permiso Permiso requerido (p. ej. `canAdminister`).
 * @returns Guard de ruta.
 */
export function permisoGuard(permiso: Permission): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.cargarSesion();
    return auth.tienePermiso(permiso) ? true : router.createUrlTree(['/seguimiento']);
  };
}
