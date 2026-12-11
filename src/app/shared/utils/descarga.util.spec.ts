import { nombreDesdeContentDisposition } from './descarga.util';

describe('nombreDesdeContentDisposition', () => {
  it('prefiere filename* con tildes', () => {
    expect(
      nombreDesdeContentDisposition(
        `attachment; filename="matriz.xlsx"; filename*=UTF-8''matriz-sesi%C3%B3n.xlsx`,
        'x'
      )
    ).toBe('matriz-sesión.xlsx');
  });

  it('usa filename simple', () => {
    expect(nombreDesdeContentDisposition('attachment; filename=matriz.csv', 'x')).toBe(
      'matriz.csv'
    );
  });

  it('descarta rutas y usa el nombre por defecto si no hay cabecera', () => {
    expect(nombreDesdeContentDisposition('attachment; filename="../../etc/m.csv"', 'x')).toBe(
      'm.csv'
    );
    expect(nombreDesdeContentDisposition(null, 'matriz.xlsx')).toBe('matriz.xlsx');
  });
});
