import { CpsnAgreement } from '@/app/core/models/acuerdo.model';
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';
import {
  acuerdosPendientesPleno,
  acuerdosPorRemitir,
  estadoRemision,
  tonoSentido,
} from './sesiones-cpsn-bandeja.util';

function acuerdo(id: string, requiresReferral: boolean, remitido: boolean): CpsnAgreement {
  return {
    id,
    requiresReferral,
    sgReferral: remitido
      ? { id: 'r1', fullNumber: 'OFICIO N° 008-2026-CPSN/JNJ', referralDate: '2026-03-05' }
      : null,
  } as CpsnAgreement;
}

function sesion(agreements: CpsnAgreement[]): CpsnSession {
  return { agreements } as CpsnSession;
}

describe('bandeja de sesiones CPSN', () => {
  it('caso sesión 002: el Acuerdo Segundo queda por remitir (botón rojo)', () => {
    const s = sesion([
      acuerdo('a4', true, true),
      acuerdo('a5', true, false),
      acuerdo('a6', false, false),
    ]);

    expect(acuerdosPorRemitir(s).map((a) => a.id)).toEqual(['a5']);
    expect(estadoRemision(s)).toMatchObject({ tono: 'ROJO', texto: '1 acuerdo por remitir' });
  });

  it('verde cuando todos los que lo requieren están remitidos', () => {
    const s = sesion([acuerdo('a1', true, true), acuerdo('a3', false, false)]);

    expect(estadoRemision(s)).toMatchObject({ tono: 'VERDE', texto: 'Remitido a SG' });
  });

  it('gris si ningún acuerdo requiere remisión o no hay acuerdos', () => {
    expect(estadoRemision(sesion([acuerdo('a9', false, false)])).tono).toBe('GRIS');
    expect(estadoRemision(sesion([])).tono).toBe('GRIS');
  });

  it('cuenta en plural', () => {
    expect(
      estadoRemision(sesion([acuerdo('a1', true, false), acuerdo('a2', true, false)])).texto
    ).toBe('2 acuerdos por remitir');
  });

  it('lista los acuerdos con puntos pendientes del Pleno', () => {
    const conPuntos = (id: string, etapas: string[]): CpsnAgreement =>
      ({ id, points: etapas.map((stage) => ({ stage })) }) as CpsnAgreement;
    const s1 = sesion([
      conPuntos('a1', ['PENDING_EXECUTION']),
      conPuntos('a2', ['PENDING_PLENARY']),
    ]);
    const s2 = sesion([conPuntos('a3', ['IMPLEMENTED', 'PENDING_PLENARY']), conPuntos('a4', [])]);

    expect(acuerdosPendientesPleno([s1, s2]).map((p) => p.acuerdo.id)).toEqual(['a2', 'a3']);
    expect(acuerdosPendientesPleno([]).length).toBe(0);
  });

  it('colorea el sentido del acuerdo', () => {
    expect(tonoSentido('APPROVED')).toBe('VERDE');
    expect(tonoSentido('OBSERVED')).toBe('AMBAR');
    expect(tonoSentido('DEFERRED')).toBe('AMBAR');
    expect(tonoSentido('REJECTED')).toBe('GRIS');
  });
});
