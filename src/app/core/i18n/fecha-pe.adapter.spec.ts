import { TestBed } from '@angular/core/testing';
import { DateAdapter, MAT_DATE_FORMATS, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerIntl } from '@angular/material/datepicker';
import { provideFechaPe } from './fecha-pe.adapter';
import { PaginatorIntlEs } from './paginator-intl.service';

describe('FechaPeDateAdapter', () => {
  function crear(): { adapter: DateAdapter<Date>; formatoEntrada: object } {
    TestBed.configureTestingModule({ providers: [provideNativeDateAdapter(), provideFechaPe()] });
    return {
      adapter: TestBed.inject<DateAdapter<Date>>(DateAdapter),
      formatoEntrada: TestBed.inject(MAT_DATE_FORMATS).parse.dateInput as object,
    };
  }

  it('lee dd/MM/yyyy como día/mes/año', () => {
    const { adapter, formatoEntrada } = crear();

    expect(adapter.parse('05/03/2026', formatoEntrada)).toEqual(new Date(2026, 2, 5));
  });

  it('marca como inválidas las fechas inexistentes o con otro formato', () => {
    const { adapter, formatoEntrada } = crear();

    expect(adapter.isValid(adapter.parse('31/02/2026', formatoEntrada) as Date)).toBe(false);
    expect(adapter.isValid(adapter.parse('2026-03-05x', formatoEntrada) as Date)).toBe(false);
    expect(adapter.parse('  ', formatoEntrada)).toBeNull();
  });

  it('muestra el campo como dd/MM/yyyy y empieza la semana el lunes', () => {
    const { adapter } = crear();
    const formatos = TestBed.inject(MAT_DATE_FORMATS);

    expect(adapter.format(new Date(2026, 2, 5), formatos.display.dateInput as object)).toBe(
      '05/03/2026'
    );
    expect(adapter.getFirstDayOfWeek()).toBe(1);
  });

  it('delega en el adaptador nativo los valores que no son texto y otros formatos', () => {
    const { adapter, formatoEntrada } = crear();
    const formatos = TestBed.inject(MAT_DATE_FORMATS);
    const fecha = new Date(2026, 2, 5);

    expect(adapter.parse(fecha.getTime(), formatoEntrada)).toEqual(fecha);
    expect(adapter.format(fecha, formatos.display.monthYearLabel as object)).toMatch(/2026/);
  });

  it('traduce el calendario y el paginador al español', () => {
    crear();
    const intl = TestBed.inject(MatDatepickerIntl);
    const paginador = new PaginatorIntlEs();

    expect(intl.openCalendarLabel).toBe('Abrir calendario');
    expect(paginador.getRangeLabel(0, 20, 0)).toBe('0 de 0');
    expect(paginador.getRangeLabel(1, 20, 41)).toBe('21 – 40 de 41');
    expect(paginador.getRangeLabel(2, 20, 41)).toBe('41 – 41 de 41');
  });
});
