import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { AccessUser, UserRolesRequest } from '@/app/core/models/acceso.model';
import { Page } from '@/app/core/models/page.model';
import { ModuleRole } from '@/app/core/models/usuario-sesion.model';

/**
 * Gestión de accesos (`/admin/users`, solo rol ADMIN). Los usuarios no se crean aquí: ya existen
 * en Keycloak y solo se les asignan o quitan los roles del módulo.
 */
@Injectable({ providedIn: 'root' })
export class AccesosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(APP_CONFIG).apiUrl}/admin/users`;

  /**
   * Usuarios con acceso al módulo o, con texto de búsqueda, cualquier usuario de Keycloak.
   * @param q Usuario, nombre, apellido o correo; `null` para listar solo a quienes tienen acceso.
   * @param page Página (desde 0).
   * @param size Usuarios por página (1 a 50).
   * @returns Página de usuarios.
   */
  listar(q: string | null, page: number, size: number): Observable<Page<AccessUser>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q) {
      params = params.set('q', q);
    }
    return this.http
      .get<Page<AccessUser>>(this.url, { params })
      .pipe(map((pagina) => ({ ...pagina, content: pagina.content.map(normalizar) })));
  }

  /**
   * Deja al usuario con exactamente los roles indicados.
   * @param id Identificador del usuario en Keycloak.
   * @param roles Roles finales; vacío le quita el acceso al sistema.
   * @returns Usuario actualizado.
   */
  asignarRoles(id: string, roles: ModuleRole[]): Observable<AccessUser> {
    const solicitud: UserRolesRequest = { roles };
    return this.http
      .put<AccessUser>(`${this.url}/${encodeURIComponent(id)}/roles`, solicitud)
      .pipe(map(normalizar));
  }
}

/** En Keycloak los roles están en minúsculas: se llevan a mayúsculas para compararlos. */
function normalizar(usuario: AccessUser): AccessUser {
  return {
    ...usuario,
    roles: (usuario.roles ?? []).map((rol) => rol.toUpperCase() as ModuleRole),
  };
}
