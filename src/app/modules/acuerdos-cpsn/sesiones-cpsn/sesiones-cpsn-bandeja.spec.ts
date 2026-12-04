import { AcuerdoCpsn } from '@/app/core/models/acuerdo.model';
import { SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { acuerdosPorRemitir, estadoRemision, tonoSentido } from './sesiones-cpsn-bandeja';

function acuerdo(id: number, requiereRemision: boolean, remitido: boolean): AcuerdoCpsn {
  return {
    id,
    requiereRemision,
    remision: remitido
      ? { id: 1, numeroCompleto: 'OFICIO N° 008-2026-CPSN/JNJ', fecha: '2026-03-05' }
      : null,
  } as AcuerdoCpsn;
}

function sesion(acuerdos: AcuerdoCpsn[]): SesionCpsn {
  return { acuerdos } as SesionCpsn;
}

describe('bandeja de sesiones CPSN', () => {
  it('caso sesión 002: el Acuerdo Segundo queda por remitir (botón rojo)', () => {
    const s = sesion([acuerdo(4, true, true), acuerdo(5, true, false), acuerdo(6, false, false)]);

    expect(acuerdosPorRemitir(s).map((a) => a.id)).toEqual([5]);
    expect(estadoRemision(s)).toMatchObject({ tono: 'ROJO', texto: '1 acuerdo por remitir' });
  });

  it('verde cuando todos los que lo requieren están remitidos', () => {
    const s = sesion([acuerdo(1, true, true), acuerdo(3, false, false)]);

    expect(estadoRemision(s)).toMatchObject({ tono: 'VERDE', texto: 'Remitido a SG' });
  });

  it('gris si ningún acuerdo requiere remisión o no hay acuerdos', () => {
    expect(estadoRemision(sesion([acuerdo(9, false, false)])).tono).toBe('GRIS');
    expect(estadoRemision(sesion([])).tono).toBe('GRIS');
  });

  it('cuenta en plural', () => {
    expect(estadoRemision(sesion([acuerdo(1, true, false), acuerdo(2, true, false)])).texto).toBe(
      '2 acuerdos por remitir'
    );
  });

  it('colorea el sentido del acuerdo', () => {
    expect(tonoSentido('APROBADO')).toBe('VERDE');
    expect(tonoSentido('OBSERVADO')).toBe('AMBAR');
    expect(tonoSentido('DIFERIDO')).toBe('AMBAR');
    expect(tonoSentido('DESAPROBADO')).toBe('GRIS');
  });
});
