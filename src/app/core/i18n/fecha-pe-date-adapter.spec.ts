import { TestBed } from '@angular/core/testing';
import { DateAdapter, MAT_DATE_FORMATS, provideNativeDateAdapter } from '@angular/material/core';
import { provideFechaPe } from './fecha-pe-date-adapter';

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
});
