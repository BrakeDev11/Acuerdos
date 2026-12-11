import { Subscription } from 'rxjs';
import { CpsnAgreement, PointSummary } from '@/app/core/models/acuerdo.model';
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';
import {
  agruparPorDocumento,
  armarSolicitudAcuerdo,
  armarSolicitudConSesionNueva,
  crearAcuerdoCpsnForm,
  ordenSugerido,
  ordenTexto,
  puntosSeleccionables,
  vincularAcuerdoCpsn,
} from './acuerdo-cpsn.form';

const HOY = new Date(2026, 11, 4, 15, 30);

function punto(n: number, documento: number): PointSummary {
  return {
    pointId: `p${n}`,
    documentId: `d${documento}`,
    documentNumber: `INFORME N° 00${documento}-2026-DSN/JNJ`,
    pointLabel: 'Punto Único',
    topic: 'Bases y Cronogramas',
    description: '…',
    stage: 'PENDING_CPSN',
    statusDetail: 'PENDING_CPSN',
  };
}

const SESION = {
  id: 's7',
  fullNumber: '007-2026-CPSN/JNJ',
  agreements: [{ order: 1 }, { order: 3 }],
} as CpsnSession;

describe('formulario de acuerdo CPSN', () => {
  let sub: Subscription | undefined;
  afterEach(() => sub?.unsubscribe());

  it('escribe el orden como en las actas', () => {
    expect(ordenTexto(1)).toBe('Acuerdo Primero');
    expect(ordenTexto(4)).toBe('Acuerdo Cuarto');
    expect(ordenTexto(10)).toBe('Acuerdo Décimo');
    expect(ordenTexto(11)).toBe('Acuerdo Undécimo');
    expect(ordenTexto(12)).toBe('Acuerdo Duodécimo');
    expect(ordenTexto(13)).toBe('Acuerdo Decimotercero');
    expect(ordenTexto(15)).toBe('Acuerdo Decimoquinto');
    expect(ordenTexto(16)).toBe('Acuerdo N° 16');
    expect(ordenTexto(22)).toBe('Acuerdo N° 22');
    expect(ordenTexto(120)).toBe('Acuerdo N° 120');
  });

  it('sugiere el siguiente orden de la sesión', () => {
    expect(ordenSugerido(SESION)).toBe(4);
    expect(ordenSugerido({ agreements: [] })).toBe(1);
    expect(ordenSugerido(null)).toBe(1);
  });

  it('nuevo acuerdo: sesión preseleccionada y orden sugerido', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);

    expect(form.controls.sessionId.value).toBe('s7');
    expect(form.controls.order.value).toBe(4);
  });

  it('diferido u observado deshabilita y limpia votación, detalle y ruta', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.outcome.setValue('APPROVED');
    c.vote.setValue('UNANIMOUS');
    c.routeCode.setValue('PLENARY_VOTE');

    c.outcome.setValue('DEFERRED');

    expect(c.vote.disabled).toBe(true);
    expect(c.routeCode.disabled).toBe(true);
    expect(c.vote.value).toBeNull();
    c.outcome.setValue('APPROVED');
    expect(c.vote.enabled).toBe(true);
  });

  it('exige votación y ruta solo si el sentido las lleva, y al menos un punto', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.outcome.setValue('APPROVED');
    c.text.setValue('Aprobar el informe');
    c.pointIds.setValue(['p9']);

    expect(form.valid).toBe(false);
    c.outcome.setValue('OBSERVED');
    expect(form.valid).toBe(true);
    c.pointIds.setValue([]);
    expect(form.valid).toBe(false);
  });

  it('"Registrar nueva sesión CPSN" cambia el selector por los datos de la sesión', () => {
    const form = crearAcuerdoCpsnForm(null, null, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;

    expect(c.session.disabled).toBe(true);
    c.nuevaSesion.setValue(true);
    expect(c.sessionId.disabled).toBe(true);
    expect(c.session.enabled).toBe(true);
    expect(c.order.value).toBe(1);
  });

  it('arma la solicitud con votación y ruta nulas para un diferido', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.outcome.setValue('DEFERRED');
    c.text.setValue('  Diferir el punto  ');
    c.pointIds.setValue(['p9']);

    expect(armarSolicitudAcuerdo(form, null)).toEqual({
      order: 4,
      orderText: 'Acuerdo Cuarto',
      outcome: 'DEFERRED',
      vote: null,
      voteDetail: null,
      routeCode: null,
      text: 'Diferir el punto',
      pointIds: ['p9'],
      updatedAt: null,
    });
  });

  it('al editar conserva los datos y envía updatedAt', () => {
    const acuerdo = {
      id: 'a11',
      sessionId: 's7',
      order: 2,
      outcome: 'REJECTED',
      vote: 'MAJORITY',
      voteDetail: '2 votos a favor, 1 en contra',
      routeCode: 'MINUTES_CLOSURE',
      text: 'Desaprobar los informes 002 y 003',
      points: [punto(2, 2), punto(3, 3)],
      updatedAt: '2026-12-03T10:00:00-05:00',
    } as CpsnAgreement;
    const form = crearAcuerdoCpsnForm(acuerdo, null, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();

    expect(armarSolicitudAcuerdo(form, acuerdo)).toEqual({
      order: 2,
      orderText: 'Acuerdo Segundo',
      outcome: 'REJECTED',
      vote: 'MAJORITY',
      voteDetail: '2 votos a favor, 1 en contra',
      routeCode: 'MINUTES_CLOSURE',
      text: 'Desaprobar los informes 002 y 003',
      pointIds: ['p2', 'p3'],
      updatedAt: '2026-12-03T10:00:00-05:00',
    });
  });

  it('arma la solicitud con sesión nueva (correlativo con ceros)', () => {
    const form = crearAcuerdoCpsnForm(null, null, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.nuevaSesion.setValue(true);
    c.session.controls.sequence.setValue('7');
    c.outcome.setValue('OBSERVED');
    c.text.setValue('Observar');
    c.pointIds.setValue(['p9']);

    const solicitud = armarSolicitudConSesionNueva(form);

    expect(solicitud.session).toEqual({
      period: 2026,
      sequence: '007',
      sessionDate: '2026-12-04',
      sessionType: 'ORDINARY',
      minutesSigned: false,
      minutesSignedDate: null,
      minutesReceived: false,
      minutesReceivedDate: null,
      minutesFileId: null,
      updatedAt: null,
    });
    expect(solicitud.agreement.orderText).toBe('Acuerdo Primero');
  });

  it('agrupa los puntos por documento y, al editar, suma los del acuerdo', () => {
    const pendientes = [punto(1, 1), punto(5, 2), punto(2, 1)];
    const acuerdo = { points: [punto(9, 3)] };

    const grupos = agruparPorDocumento(puntosSeleccionables(pendientes, acuerdo));

    expect(grupos.map((g) => g.documentId)).toEqual(['d3', 'd1', 'd2']);
    expect(grupos[1]?.puntos.map((p) => p.pointId)).toEqual(['p1', 'p2']);
    expect(puntosSeleccionables([punto(9, 3)], acuerdo)).toHaveLength(1);
  });
});
