import { desdeFechaIso, FechaPePipe, fechaIso, formatearFechaPe, hoyIso } from './fecha-pe.pipe';

describe('formatearFechaPe', () => {
  it('convierte yyyy-MM-dd sin correr el día', () => {
    expect(formatearFechaPe('2026-12-01')).toBe('01/12/2026');
    expect(formatearFechaPe('2026-01-01')).toBe('01/01/2026');
  });

  it('muestra la hora de una marca de tiempo tal como viene', () => {
    expect(formatearFechaPe('2026-12-03T15:20:11.482-05:00', 'hora')).toBe('03/12/2026 15:20');
    expect(formatearFechaPe('2026-12-03T15:20:11.482-05:00')).toBe('03/12/2026');
  });

  it('muestra un guion si no hay fecha y deja intacto lo que no es ISO', () => {
    expect(formatearFechaPe(null)).toBe('—');
    expect(formatearFechaPe('')).toBe('—');
    expect(formatearFechaPe('pendiente')).toBe('pendiente');
  });

  it('el pipe delega en la función', () => {
    expect(new FechaPePipe().transform('2026-11-18')).toBe('18/11/2026');
  });
});

describe('hoyIso', () => {
  it('usa la fecha local con ceros a la izquierda', () => {
    expect(hoyIso(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('fechaIso y desdeFechaIso', () => {
  it('convierten entre yyyy-MM-dd y la fecha local sin correrse un día', () => {
    expect(fechaIso(new Date(2026, 0, 9, 23, 59))).toBe('2026-01-09');
    expect(desdeFechaIso('2026-02-25')).toEqual(new Date(2026, 1, 25));
    expect(desdeFechaIso('25/02/2026')).toBeNull();
    expect(desdeFechaIso(null)).toBeNull();
  });
});
