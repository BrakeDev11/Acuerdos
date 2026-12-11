import { Injectable, Provider } from '@angular/core';
import { DateAdapter, MAT_DATE_LOCALE, NativeDateAdapter } from '@angular/material/core';
import { MatDatepickerIntl } from '@angular/material/datepicker';

const FECHA_PE = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/;

/**
 * Adaptador de fechas de Material para Perú: muestra y lee `dd/MM/yyyy` y la semana empieza
 * el lunes. El adaptador nativo interpreta el texto escrito con `Date.parse`, que trata
 * `05/03/2026` como 3 de mayo.
 */
@Injectable()
export class FechaPeDateAdapter extends NativeDateAdapter {
  /**
   * Lee una fecha escrita como dd/MM/yyyy. Devuelve `null` si el texto está vacío y una fecha
   * inválida si no existe (p. ej. 31/02); otros valores los resuelve el adaptador nativo.
   * @param valor Texto escrito en el campo o valor elegido en el calendario.
   * @param formato Formato de lectura configurado en Material.
   */
  override parse(valor: unknown, formato: object): Date | null {
    if (typeof valor === 'string') {
      const partes = FECHA_PE.exec(valor);
      if (partes) {
        const [, dia, mes, anio] = partes.map(Number);
        const fecha = new Date(anio, mes - 1, dia);
        // Descarta fechas que no existen (31/02 pasaría a marzo).
        const existe = fecha.getDate() === dia && fecha.getMonth() === mes - 1;
        return existe ? fecha : this.invalid();
      }
      if (valor.trim() === '') {
        return null;
      }
      return this.invalid();
    }
    return super.parse(valor, formato);
  }

  /**
   * Muestra la fecha del campo de texto como dd/MM/yyyy; los demás formatos (calendario,
   * encabezados) los resuelve el adaptador nativo.
   * @param fecha Fecha a mostrar.
   * @param formato Formato de visualización configurado en Material.
   */
  override format(fecha: Date, formato: object): string {
    // El campo de texto usa `dateInput` ({year, month, day} numéricos): se fuerza dd/MM/yyyy.
    const opciones = formato as Intl.DateTimeFormatOptions;
    if (opciones.year === 'numeric' && opciones.month === 'numeric' && opciones.day === 'numeric') {
      const dia = String(fecha.getDate()).padStart(2, '0');
      const mes = String(fecha.getMonth() + 1).padStart(2, '0');
      return `${dia}/${mes}/${fecha.getFullYear()}`;
    }
    return super.format(fecha, formato);
  }

  /** El calendario empieza la semana el lunes, como es habitual en Perú. */
  override getFirstDayOfWeek(): number {
    return 1;
  }
}

/** Textos del calendario de Material en español. */
@Injectable()
export class DatepickerIntlEs extends MatDatepickerIntl {
  override calendarLabel = 'Calendario';
  override openCalendarLabel = 'Abrir calendario';
  override closeCalendarLabel = 'Cerrar calendario';
  override prevMonthLabel = 'Mes anterior';
  override nextMonthLabel = 'Mes siguiente';
  override prevYearLabel = 'Año anterior';
  override nextYearLabel = 'Año siguiente';
  override prevMultiYearLabel = '24 años anteriores';
  override nextMultiYearLabel = '24 años siguientes';
  override switchToMonthViewLabel = 'Elegir fecha';
  override switchToMultiYearViewLabel = 'Elegir mes y año';
}

/** Proveedores de fecha de la aplicación (van después de `provideNativeDateAdapter()`). */
export function provideFechaPe(): Provider[] {
  return [
    { provide: MAT_DATE_LOCALE, useValue: 'es-PE' },
    { provide: DateAdapter, useClass: FechaPeDateAdapter },
    { provide: MatDatepickerIntl, useClass: DatepickerIntlEs },
  ];
}
