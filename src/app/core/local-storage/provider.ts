import {
  EnvironmentProviders,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
} from '@angular/core';
import { LocalStorage } from './local-storage';

/** Crea el servicio `LocalStorage` al iniciar la aplicación. */
export const provideLocalStorage = (): EnvironmentProviders =>
  makeEnvironmentProviders([
    // Initialize the LocalStorage
    provideAppInitializer(() => {
      inject(LocalStorage);
    }),
  ]);
