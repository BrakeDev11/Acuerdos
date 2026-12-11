import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import {
  AutoRefreshTokenService,
  createInterceptorCondition,
  INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
  includeBearerTokenInterceptor,
  IncludeBearerTokenCondition,
  provideKeycloak,
  UserActivityService,
  withAutoRefreshToken,
} from 'keycloak-angular';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { apiErrorInterceptor } from '@/app/core/http/api-error.interceptor';
import { buildApiUrlPattern } from '@/app/core/http/api-url-pattern.util';
import { provideFechaPe } from '@/app/core/i18n/fecha-pe.adapter';
import { PaginatorIntlEs } from '@/app/core/i18n/paginator-intl.service';
import { provideIcons } from '@/app/core/icons/provider';
import { provideTheming } from '@/app/core/theming';
import { routes } from './app.routes';
import { AppConfig } from './core/config/app-config.model';

/**
 * Construye la configuración de Angular a partir de la configuración de ejecución.
 * @param config Configuración leída de `config/app-config.json`.
 * @returns Providers de la aplicación.
 */
export function createAppConfig(config: AppConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      { provide: APP_CONFIG, useValue: config },

      // Keycloak: Authorization Code + PKCE, login obligatorio y renovación silenciosa
      provideKeycloak({
        config: config.keycloak,
        initOptions: {
          onLoad: 'login-required',
          pkceMethod: config.pkce ? 'S256' : false,
          checkLoginIframe: false,
        },
        features: [
          withAutoRefreshToken({
            onInactivityTimeout: 'logout',
            sessionTimeout: config.sessionTimeoutMinutes * 60_000,
          }),
        ],
        providers: [AutoRefreshTokenService, UserActivityService],
      }),

      // El Bearer solo viaja a la API propia del módulo
      {
        provide: INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
        useValue: [
          createInterceptorCondition<IncludeBearerTokenCondition>({
            urlPattern: buildApiUrlPattern(config.apiUrl),
          }),
        ],
      },
      provideHttpClient(
        withFetch(),
        withInterceptors([includeBearerTokenInterceptor, apiErrorInterceptor])
      ),

      provideRouter(
        routes,
        withComponentInputBinding(),
        withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })
      ),

      // Material
      {
        provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
        useValue: { subscriptSizing: 'dynamic' },
      },
      provideNativeDateAdapter(),
      provideFechaPe(),
      { provide: MatPaginatorIntl, useClass: PaginatorIntlEs },

      // Fuse: iconos y tema con la paleta de la guía de estilos JNJ
      provideIcons(),
      provideTheming({
        scheme: 'light',
        primary: '#1d64a8',
        error: '#b42318',
      }),
    ],
  };
}
