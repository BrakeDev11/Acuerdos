import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { Media } from './media';

/** Crea el servicio `Media` al iniciar la aplicación. */
export const provideMedia = (): EnvironmentProviders =>
  makeEnvironmentProviders([
    // Initialize the Media
    provideAppInitializer(() => {
      inject(Media);
    }),
  ]);
