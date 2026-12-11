import { CpsnAgreement } from '@/app/core/models/acuerdo.model';
import { CpsnSession, SgReferral } from '@/app/core/models/sesion-cpsn.model';
import {
  acuerdosRemitibles,
  armarSolicitudRemision,
  crearRemisionSgForm,
} from './remision-sg.form';

const HOY = new Date(2026, 11, 4, 9, 0);

function acuerdo(
  id: string,
  requiresReferral: boolean,
  remisionId: string | null = null
): CpsnAgreement {
  return {
    id,
    requiresReferral,
    sgReferral: remisionId ? { id: remisionId, fullNumber: 'x', referralDate: '2026-12-01' } : null,
  } as CpsnAgreement;
}

const SESION = {
  id: 's7',
  fullNumber: '007-2026-CPSN/JNJ',
  agreements: [
    acuerdo('a1', true),
    acuerdo('a2', false),
    acuerdo('a3', true, 'r50'),
    acuerdo('a4', true),
  ],
} as CpsnSession;

describe('formulario de remisión a SG', () => {
  it('ofrece solo los acuerdos que requieren remisión y no están en otro oficio', () => {
    expect(acuerdosRemitibles(SESION, null).map((a) => a.id)).toEqual(['a1', 'a4']);
    expect(acuerdosRemitibles(SESION, { id: 'r50' } as SgReferral).map((a) => a.id)).toEqual([
      'a1',
      'a3',
      'a4',
    ]);
  });

  it('nueva remisión: oficio de hoy con todos los pendientes marcados', () => {
    const form = crearRemisionSgForm(SESION, null, HOY);

    expect(form.controls.documentType.value).toBe('OFFICIAL_LETTER');
    expect(form.controls.referralDate.value).toEqual(new Date(2026, 11, 4));
    expect(form.controls.description.value).toBe('Remite acuerdos de la sesión 007-2026-CPSN/JNJ');
    expect(form.controls.agreementIds.value).toEqual(['a1', 'a4']);
  });

  it('exige número, descripción y al menos un acuerdo', () => {
    const form = crearRemisionSgForm(SESION, null, HOY);
    expect(form.valid).toBe(false);
    form.controls.number.setValue('003-2026-CPSN/JNJ');
    expect(form.valid).toBe(true);
    form.controls.description.setValue('   ');
    expect(form.valid).toBe(false);
    form.controls.description.setValue('Remite');
    form.controls.agreementIds.setValue([]);
    expect(form.valid).toBe(false);
  });

  it('arma la solicitud con el id del PDF y updatedAt al editar', () => {
    const remision = {
      id: 'r50',
      documentType: 'OFFICIAL_LETTER',
      number: '003-2026-CPSN/JNJ',
      referralDate: '2026-12-03',
      description: 'Remite acuerdos',
      file: { id: 'f40', originalName: 'oficio.pdf', sizeBytes: 100 },
      agreementIds: ['a3'],
      updatedAt: '2026-12-03T12:00:00-05:00',
    } as SgReferral;
    const form = crearRemisionSgForm(SESION, remision, HOY);
    form.controls.agreementIds.setValue(['a3', 'a1']);

    expect(armarSolicitudRemision(form, remision)).toEqual({
      documentType: 'OFFICIAL_LETTER',
      number: '003-2026-CPSN/JNJ',
      referralDate: '2026-12-03',
      description: 'Remite acuerdos',
      fileId: 'f40',
      agreementIds: ['a3', 'a1'],
      updatedAt: '2026-12-03T12:00:00-05:00',
    });
  });
});
