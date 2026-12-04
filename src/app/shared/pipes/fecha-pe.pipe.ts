import { Pipe, PipeTransform } from '@angular/core';

const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;

/**
 * Muestra una fecha de la API como `dd/MM/yyyy` (o `dd/MM/yyyy HH:mm` con `'hora'`).
 *
 * Trabaja sobre el texto y no con `new Date()`: una fecha "yyyy-MM-dd" se interpreta en UTC y
 * en Perú (UTC-5) se mostraría un día antes (documento de configuración §4.1).
 *
 * Uso: `{{ fila.documentoFecha | jnjFecha }}`.
 */
@Pipe({ name: 'jnjFecha' })
export class FechaPePipe implements PipeTransform {
  /**
   * @param valor Fecha `yyyy-MM-dd` o marca de tiempo ISO-8601.
   * @param formato `'fecha'` (por defecto) u `'hora'` para incluir la hora.
   * @returns Fecha formateada, o "—" si no hay valor.
   */
  transform(valor: string | null | undefined, formato: 'fecha' | 'hora' = 'fecha'): string {
    return formatearFechaPe(valor, formato);
  }
}

/**
 * Formatea una fecha ISO como texto peruano sin conversiones de zona horaria.
 * @param valor Fecha `yyyy-MM-dd` o marca de tiempo ISO-8601.
 * @param formato `'fecha'` u `'hora'`.
 * @returns Fecha formateada, el valor original si no es ISO, o "—" si está vacío.
 */
export function formatearFechaPe(
  valor: string | null | undefined,
  formato: 'fecha' | 'hora' = 'fecha'
): string {
  if (!valor) {
    return '—';
  }
  const partes = FECHA_ISO.exec(valor);
  if (!partes) {
    return valor;
  }
  const [, anio, mes, dia, hora, minuto] = partes;
  const fecha = `${dia}/${mes}/${anio}`;
  return formato === 'hora' && hora && minuto ? `${fecha} ${hora}:${minuto}` : fecha;
}

/**
 * Fecha de hoy como `yyyy-MM-dd` en la hora local, para los valores por defecto de los
 * formularios (observación O4 del maquetado).
 * @param hoy Fecha de referencia (se inyecta en las pruebas).
 * @returns Fecha local en formato ISO.
 */
export function hoyIso(hoy: Date = new Date()): string {
  return fechaIso(hoy);
}

/**
 * Convierte la fecha de un selector de fecha (medianoche local) en `yyyy-MM-dd` para la API.
 * @param fecha Fecha local.
 * @returns Fecha en formato ISO, sin zona horaria.
 */
export function fechaIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/**
 * Convierte una fecha `yyyy-MM-dd` de la API en un `Date` a medianoche local para el selector,
 * evitando que `new Date('yyyy-MM-dd')` (UTC) la muestre un día antes.
 * @param valor Texto `yyyy-MM-dd` recibido de la API.
 * @returns Fecha local, o `null` si el valor no es una fecha ISO.
 */
export function desdeFechaIso(valor: string | null | undefined): Date | null {
  const partes = valor ? FECHA_ISO.exec(valor) : null;
  if (!partes) {
    return null;
  }
  const [, anio, mes, dia] = partes;
  return new Date(Number(anio), Number(mes) - 1, Number(dia));
}
