import { PlenaryAgreement, PointSummary } from '@/app/core/models/acuerdo.model';
import {
  armarSolicitudAcuerdoPleno,
  crearAcuerdoPlenoForm,
  puntosSeleccionablesPleno,
  textosAdvertencia,
  vincularAcuerdoPleno,
} from './acuerdo-pleno.form';

function punto(n: number): PointSummary {
  return {
    pointId: `p${n}`,
    documentId: 'd1',
    documentNumber: 'INFORME N° 004-2026-DSN/JNJ',
    pointLabel: `Punto ${n} de 3`,
    topic: 'Cronograma',
    description: '…',
    stage: 'PENDING_PLENARY',
    statusDetail: 'PENDING_PLENARY',
  };
}

const ACUERDO = {
  id: 'a4',
  sessionId: 'ps2',
  order: 3,
  outcome: 'APPROVED',
  vote: 'MAJORITY',
  text: 'Aprobar.',
  points: [punto(1)],
  updatedAt: '2026-12-04T10:00:00-05:00',
} as PlenaryAgreement;

describe('formulario de acuerdo del Pleno', () => {
  it('nuevo: sugiere el siguiente orden de la sesión y marca el punto indicado', () => {
    const form = crearAcuerdoPlenoForm(null, { id: 'ps2', agreements: [ACUERDO] }, 'p6');

    expect(form.controls.sessionId.value).toBe('ps2');
    expect(form.controls.order.value).toBe(4);
    expect(form.controls.pointIds.value).toEqual(['p6']);
  });

  it('"Toma conocimiento" propone "Solo conocimiento"', () => {
    const form = crearAcuerdoPlenoForm(null, null);
    const sub = vincularAcuerdoPleno(form).subscribe();

    form.controls.outcome.setValue('ACKNOWLEDGED');
    expect(form.controls.vote.value).toBe('ACKNOWLEDGEMENT_ONLY');
    sub.unsubscribe();
  });

  it('arma un solo acuerdo para todos los puntos marcados', () => {
    const form = crearAcuerdoPlenoForm(ACUERDO, null);
    form.controls.pointIds.setValue(['p1', 'p6', 'p7']);
    form.controls.text.setValue('  Aprobar la propuesta.  ');

    expect(armarSolicitudAcuerdoPleno(form, ACUERDO)).toEqual({
      order: 3,
      orderText: 'Acuerdo Tercero',
      outcome: 'APPROVED',
      vote: 'MAJORITY',
      text: 'Aprobar la propuesta.',
      pointIds: ['p1', 'p6', 'p7'],
      updatedAt: '2026-12-04T10:00:00-05:00',
    });
  });

  it('al editar ofrece los puntos propios y los pendientes sin repetir', () => {
    const lista = puntosSeleccionablesPleno([punto(1), punto(2)], ACUERDO);

    expect(lista.map((p) => p.pointId)).toEqual(['p1', 'p2']);
  });

  it('lee las advertencias del backend', () => {
    expect(textosAdvertencia(['Sin remisión a SG.', { message: 'Otra' }, 3, null])).toEqual([
      'Sin remisión a SG.',
      'Otra',
    ]);
    expect(textosAdvertencia(undefined)).toEqual([]);
  });
});
