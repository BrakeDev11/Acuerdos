import {
  EnvironmentProviders,
  inject,
  InjectionToken,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { ThemeConfig } from './models/theming';
import { Theming } from './theming';

/** Configuración del tema que recibe `provideTheming`. */
export const THEME_CONFIG = new InjectionToken<ThemeConfig>('THEME_CONFIG');

/**
 * Registra la configuración del tema y crea el servicio `Theming` al iniciar la aplicación.
 * @param config Colores base y esquema por defecto.
 */
export const provideTheming = (config: ThemeConfig): EnvironmentProviders =>
  makeEnvironmentProviders([
    {
      provide: THEME_CONFIG,
      useValue: config,
    },

    // Initialize the Theming
    provideAppInitializer(() => {
      inject(Theming);
    }),
  ]);
