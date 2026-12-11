import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import Keycloak from 'keycloak-js';
import { catchError, throwError } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { parseApiError } from './api-error.util';

/**
 * Traduce los errores de la API a avisos para el usuario.
 *
 * - 401: el token venció o es de otro emisor; vuelve a iniciar sesión en Keycloak.
 * - `GET /me`: no muestra aviso, el guard lleva a la pantalla "Sin acceso".
 * - Resto: muestra el `detail`/`userMessage` del backend.
 *
 * Siempre relanza el error normalizado (`ApiError`) para que el formulario marque sus campos.
 * @param req Solicitud saliente.
 * @param next Siguiente manejador de la cadena.
 * @returns Respuesta o error normalizado.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const keycloak = inject(Keycloak);
  const notifications = inject(NotificationService);
  const { apiUrl } = inject(APP_CONFIG);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || !req.url.startsWith(apiUrl)) {
        return throwError(() => error);
      }

      const apiError = parseApiError(error);

      if (error.status === 401) {
        void keycloak.login();
      } else if (req.url !== `${apiUrl}/me`) {
        notifications.error(apiError.userMessage);
      }

      return throwError(() => apiError);
    })
  );
};
