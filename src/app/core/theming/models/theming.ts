import { TonalPalette } from '@/app/core/theming/palette';

/** Esquema de color: claro, oscuro o el del sistema operativo. */
export type Scheme = 'light' | 'dark' | 'system';
/** Colores base de los que se generan las paletas primaria y de error. */
export type Colors = {
  primary: string;
  error: string;
};
/** Configuración inicial del tema: colores base y esquema por defecto. */
export type ThemeConfig = Colors & Record<'scheme', Scheme>;

/** Paletas tonales generadas para el tema activo. */
export type Theme = {
  primary: TonalPalette;
  error: TonalPalette;
};
