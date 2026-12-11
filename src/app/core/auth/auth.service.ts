import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import Keycloak from 'keycloak-js';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { esApiError } from '@/app/core/http/api-error.util';
import { CurrentUser, Permission } from '@/app/core/models/usuario-sesion.model';

/** Resultado de cargar la sesión del módulo. */
export type EstadoSesion = 'activa' | 'sin-acceso' | 'error';

/**
 * Sesión del usuario en el módulo.
 *
 * Keycloak autentica; los permisos de interfaz se toman de `GET /me` y no del JWT
 * (documento de configuración §3.1). Ocultar botones no es seguridad: el backend vuelve a
 * validar cada operación.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly keycloak = inject(Keycloak);
  private readonly config = inject(APP_CONFIG);

  private readonly usuarioState = signal<CurrentUser | null>(null);
  private carga: Promise<EstadoSesion> | null = null;

  /** Usuario autenticado con acceso al módulo, o `null` si aún no se cargó. */
  readonly usuario = this.usuarioState.asReadonly();

  /** Iniciales para el avatar de la cabecera (p. ej. "HT" para "HUANCA TORRES, EDY"). */
  readonly iniciales = computed(() => {
    const nombre = this.usuarioState()?.name ?? '';
    return nombre
      .replace(',', ' ')
      .split(/\s+/)
      .filter((parte) => parte !== '')
      .slice(0, 2)
      .map((parte) => parte.charAt(0).toUpperCase())
      .join('');
  });

  /** Enlace a la consola de cuenta de Keycloak para cambiar la contraseña. */
  readonly urlCambiarContrasena = `${this.config.keycloak.url}/realms/${encodeURIComponent(
    this.config.keycloak.realm
  )}/account/#/security/signingin`;

  /**
   * Carga el perfil desde `GET /me` una sola vez por sesión.
   *
   * Si falla por un error de red o del servidor, la siguiente llamada vuelve a intentarlo.
   * @returns `activa` si el usuario tiene un rol del módulo, `sin-acceso` si la API responde
   * 403, o `error` si no se pudo consultar.
   */
  cargarSesion(): Promise<EstadoSesion> {
    this.carga ??= this.consultarPerfil().then((estado) => {
      if (estado === 'error') {
        this.carga = null;
      }
      return estado;
    });
    return this.carga;
  }

  /**
   * Indica si el usuario tiene un permiso de interfaz.
   * @param permiso Permiso a evaluar.
   * @returns `true` si el permiso está concedido.
   */
  tienePermiso(permiso: Permission): boolean {
    return this.usuarioState()?.permissions[permiso] === true;
  }

  /** Cierra la sesión en Keycloak y vuelve al inicio del módulo. */
  async cerrarSesion(): Promise<void> {
    this.usuarioState.set(null);
    this.carga = null;
    await this.keycloak.logout({ redirectUri: document.baseURI });
  }

  private async consultarPerfil(): Promise<EstadoSesion> {
    try {
      const perfil = await firstValueFrom(this.http.get<CurrentUser>(`${this.config.apiUrl}/me`));
      this.usuarioState.set(perfil);
      return 'activa';
    } catch (error: unknown) {
      this.usuarioState.set(null);
      // `apiErrorInterceptor` ya convirtió el error HTTP en un `ApiError`.
      if (esApiError(error) && error.status === 403) {
        return 'sin-acceso';
      }
      return 'error';
    }
  }
}
