import { AcuerdoCpsn } from '@/app/core/models/acuerdo.model';
import { RemisionSg, SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { acuerdosRemitibles, armarSolicitudRemision, crearRemisionSgForm } from './remision-sg-form';

const HOY = new Date(2026, 11, 4, 9, 0);

function acuerdo(
  id: number,
  requiereRemision: boolean,
  remisionId: number | null = null
): AcuerdoCpsn {
  return {
    id,
    requiereRemision,
    remision: remisionId ? { id: remisionId, numeroCompleto: 'x', fecha: '2026-12-01' } : null,
  } as AcuerdoCpsn;
}

const SESION = {
  id: 7,
  numeroCompleto: '007-2026-CPSN/JNJ',
  acuerdos: [acuerdo(1, true), acuerdo(2, false), acuerdo(3, true, 50), acuerdo(4, true)],
} as SesionCpsn;

describe('formulario de remisión a SG', () => {
  it('ofrece solo los acuerdos que requieren remisión y no están en otro oficio', () => {
    expect(acuerdosRemitibles(SESION, null).map((a) => a.id)).toEqual([1, 4]);
    expect(acuerdosRemitibles(SESION, { id: 50 } as RemisionSg).map((a) => a.id)).toEqual([
      1, 3, 4,
    ]);
  });

  it('nueva remisión: oficio de hoy con todos los pendientes marcados', () => {
    const form = crearRemisionSgForm(SESION, null, HOY);

    expect(form.controls.tipoDocumento.value).toBe('OFICIO');
    expect(form.controls.fecha.value).toEqual(new Date(2026, 11, 4));
    expect(form.controls.descripcion.value).toBe(
      'Remite acuerdos de la sesión 007-2026-CPSN/JNJ'
    );
    expect(form.controls.acuerdoIds.value).toEqual([1, 4]);
  });

  it('exige número y al menos un acuerdo', () => {
    const form = crearRemisionSgForm(SESION, null, HOY);
    expect(form.valid).toBe(false);
    form.controls.numero.setValue('003-2026-CPSN/JNJ');
    expect(form.valid).toBe(true);
    form.controls.acuerdoIds.setValue([]);
    expect(form.valid).toBe(false);
  });

  it('arma la solicitud con el id del PDF y modificadoEn al editar', () => {
    const remision = {
      id: 50,
      tipoDocumento: 'OFICIO',
      numero: '003-2026-CPSN/JNJ',
      fecha: '2026-12-03',
      descripcion: null,
      archivo: { id: 40, nombreOriginal: 'oficio.pdf', tamanoBytes: 100 },
      acuerdoIds: [3],
      modificadoEn: '2026-12-03T12:00:00-05:00',
    } as RemisionSg;
    const form = crearRemisionSgForm(SESION, remision, HOY);
    form.controls.acuerdoIds.setValue([3, 1]);

    expect(armarSolicitudRemision(form, remision)).toEqual({
      tipoDocumento: 'OFICIO',
      numero: '003-2026-CPSN/JNJ',
      fecha: '2026-12-03',
      descripcion: null,
      archivoId: 40,
      acuerdoIds: [3, 1],
      modificadoEn: '2026-12-03T12:00:00-05:00',
    });
  });
});
