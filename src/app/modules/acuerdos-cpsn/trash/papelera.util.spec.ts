import { confirmacionPapelera, motivoConVinculos } from './papelera.util';

describe('papelera.util', () => {
  it('explica qué registros impiden eliminar la sesión', () => {
    expect(
      motivoConVinculos([
        { cantidad: 2, texto: 'acuerdo(s)' },
        { cantidad: 1, texto: 'remisión(es) a SG' },
      ])
    ).toBe(
      'Tiene 2 acuerdo(s) y 1 remisión(es) a SG: elimínelos primero para poder enviarla a la papelera'
    );
    expect(
      motivoConVinculos([
        { cantidad: 0, texto: 'acuerdo(s)' },
        { cantidad: 1, texto: 'memorando(s) SG' },
      ])
    ).toContain('Tiene 1 memorando(s) SG:');
  });

  it('no hay motivo si la sesión no tiene registros vinculados', () => {
    expect(motivoConVinculos([{ cantidad: 0, texto: 'acuerdo(s)' }])).toBe('');
  });

  it('la confirmación indica la sesión', () => {
    expect(confirmacionPapelera('006-2026-CPSN/JNJ').mensaje).toContain('006-2026-CPSN/JNJ');
  });
});
