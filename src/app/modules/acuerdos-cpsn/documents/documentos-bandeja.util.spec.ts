import { DocumentProgressRow } from '@/app/core/models/documento.model';
import { TracePoint } from '@/app/core/models/seguimiento.model';
import { avanceCpsn, avancePleno, tieneAcuerdos } from './documentos-bandeja.util';

function documento(cambios: Partial<DocumentProgressRow>): DocumentProgressRow {
  return {
    documentId: 'd1',
    documentType: 'REPORT',
    documentNumber: 'INFORME N° 010-2026-DSN/JNJ',
    documentDate: '2026-02-10',
    period: 2026,
    call: null,
    subject: 'Asunto',
    fileId: null,
    closed: false,
    hasPendingPoints: true,
    totalPoints: 3,
    cpsnVotedPoints: 2,
    plenaryRequiredPoints: 2,
    plenaryReviewedPoints: 2,
    points: [],
    ...cambios,
  };
}

describe('bandeja de documentos', () => {
  it('calcula el avance CPSN y del Pleno (caso INFORME 010: CPSN 2/3, Pleno 2/2)', () => {
    const doc = documento({});

    expect(avanceCpsn(doc)).toEqual({ hechos: 2, total: 3, completo: false });
    expect(avancePleno(doc)).toEqual({ hechos: 2, total: 2, completo: true });
  });

  it('no muestra avance del Pleno si ningún punto lo requiere', () => {
    expect(
      avancePleno(documento({ plenaryRequiredPoints: 0, plenaryReviewedPoints: 0 }))
    ).toBeNull();
  });

  it('detecta acuerdos CPSN, incluidos los observados o diferidos', () => {
    const sinAcuerdo = { cpsnAgreementId: null } as TracePoint;
    const observado = { cpsnAgreementId: 'a6' } as TracePoint;

    expect(tieneAcuerdos(documento({ points: [sinAcuerdo] }))).toBe(false);
    expect(tieneAcuerdos(documento({ points: [sinAcuerdo, observado] }))).toBe(true);
  });
});
