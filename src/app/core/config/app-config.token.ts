import { InjectionToken } from '@angular/core';
import { AppConfig } from './app-config.model';

/** Configuración de ejecución cargada antes del arranque de Angular. */
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');
