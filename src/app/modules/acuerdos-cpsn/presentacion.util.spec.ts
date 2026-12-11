import { TracePoint } from '@/app/core/models/seguimiento.model';
import {
  accionesTraza,
  celdaPleno,
  chipSentidoCpsn,
  chipSentidoPleno,
  esSinVoto,
  puntoCorto,
  tonoRuta,
} from './presentacion.util';

function fila(cambios: Partial<TracePoint> = {}): TracePoint {
  return {
    pointId: 'p1',
    documentId: 'd1',
    documentNumber: 'INFORME N° 004-2026-DSN/JNJ',
    documentDate: '2026-11-13',
    period: 2026,
    pointOrder: 3,
    call: null,
    documentSubject: null,
    pointLabel: 'Punto 3 de 3',
    topic: 'Inscripción y Fichas',
    description: 'Pagos no procesados.',
    observations: null,
    cpsnSessionId: 's6',
    cpsnSessionNumber: '006-2026-CPSN/JNJ',
    cpsnSessionDate: '2026-11-15',
    cpsnAgreementId: 'a5',
    cpsnAgreementOrder: 'Acuerdo Quinto',
    cpsnOutcome: 'APPROVED',
    cpsnVote: 'MAJORITY',
    routeCode: 'PLENARY_VOTE',
    routeLabel: 'Al Pleno (Evaluación y votación)',
    sgReferralNumber: null,
    sgReferralDate: null,
    plenarySessionId: null,
    plenarySessionNumber: null,
    plenarySessionDate: null,
    plenaryAgreementId: null,
    plenaryAgreementOrder: null,
    plenaryOutcome: null,
    plenaryVote: null,
    memoNumber: null,
    executionCount: 0,
    lastAction: null,
    stage: 'PENDING_PLENARY',
    statusDetail: 'PENDING_SG_REFERRAL',
    ...cambios,
  };
}

describe('presentación del módulo', () => {
  it('pinta el sentido de la CPSN como el prototipo', () => {
    expect(chipSentidoCpsn('APPROVED')).toEqual({ tono: 'VERDE', icono: 'check' });
    expect(chipSentidoCpsn('DEFERRED')).toEqual({ tono: 'AMBAR', icono: 'rotate-ccw' });
    expect(chipSentidoCpsn('REJECTED')).toEqual({ tono: 'GRIS', icono: 'minus' });
    expect(esSinVoto('OBSERVED')).toBe(true);
    expect(esSinVoto(null)).toBe(false);
  });

  it('pinta el sentido del Pleno', () => {
    expect(chipSentidoPleno('APPROVED').tono).toBe('VERDE');
    expect(chipSentidoPleno('ACKNOWLEDGED')).toEqual({ tono: 'GRIS', icono: null });
    expect(chipSentidoPleno('POSTPONED').tono).toBe('ROJO');
  });

  it('colorea la ruta según las banderas del catálogo', () => {
    expect(tonoRuta({ requiresPlenary: true, requiresExecution: true })).toBe('AZUL');
    expect(tonoRuta({ requiresPlenary: false, requiresExecution: true })).toBe('TEAL');
    expect(tonoRuta({ requiresPlenary: true, requiresExecution: false })).toBe('GRIS');
    expect(tonoRuta({ requiresPlenary: false, requiresExecution: false })).toBe('GRIS');
    expect(tonoRuta(undefined)).toBe('GRIS');
  });

  it('acorta la etiqueta del punto para los avisos', () => {
    expect(puntoCorto('Punto 3 de 3')).toBe('Punto 3');
    expect(puntoCorto('Punto Único')).toBe('Punto Único');
  });

  it('ofrece registrar solo la etapa pendiente del punto', () => {
    const ninguna = {
      registrarCpsn: false,
      registrarRemision: false,
      registrarPleno: false,
      registrarEjecucion: false,
    };
    expect(accionesTraza({ stage: 'PENDING_CPSN', statusDetail: 'DEFERRED_CPSN' })).toEqual({
      ...ninguna,
      registrarCpsn: true,
    });
    expect(
      accionesTraza({ stage: 'PENDING_PLENARY', statusDetail: 'PENDING_SG_REFERRAL' })
    ).toEqual({ ...ninguna, registrarRemision: true });
    expect(accionesTraza({ stage: 'PENDING_PLENARY', statusDetail: 'PENDING_PLENARY' })).toEqual({
      ...ninguna,
      registrarPleno: true,
    });
    expect(
      accionesTraza({ stage: 'PENDING_EXECUTION', statusDetail: 'IN_PROGRESS' }).registrarEjecucion
    ).toBe(true);
    expect(
      accionesTraza({ stage: 'CLOSED_ACKNOWLEDGED', statusDetail: 'MINUTES_CLOSURE' })
    ).toEqual(ninguna);
  });

  it('resuelve la columna Pleno en cada caso', () => {
    expect(celdaPleno(fila({ cpsnSessionNumber: null }))).toEqual({ tipo: 'ESPERA_CPSN' });
    expect(celdaPleno(fila({ cpsnOutcome: 'DEFERRED' }))).toEqual({ tipo: 'ESPERA_CPSN' });
    expect(
      celdaPleno(fila({ routeCode: 'MINUTES_CLOSURE', stage: 'CLOSED_ACKNOWLEDGED' }))
    ).toEqual({ tipo: 'NO_PASA' });
    expect(celdaPleno(fila())).toEqual({ tipo: 'PENDIENTE', remitido: false });
    expect(celdaPleno(fila({ sgReferralNumber: 'OFICIO N° 001-2026-DSN/JNJ' }))).toEqual({
      tipo: 'PENDIENTE',
      remitido: true,
    });
    expect(
      celdaPleno(fila({ plenarySessionNumber: '010-2026-P/JNJ', plenaryOutcome: 'APPROVED' }))
    ).toEqual({ tipo: 'DECIDIDO', chip: { tono: 'VERDE', icono: 'check' } });
  });
});
