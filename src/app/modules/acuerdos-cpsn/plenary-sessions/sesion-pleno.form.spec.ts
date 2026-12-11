import { SgMemo } from '@/app/core/models/acuerdo.model';
import { PlenarySession } from '@/app/core/models/sesion-pleno.model';
import {
  armarSolicitudMemorando,
  armarSolicitudSesionPleno,
  crearMemorandoSgForm,
  crearSesionPlenoForm,
  memorandoIngresado,
  numeroSesionPleno,
} from './sesion-pleno.form';

const HOY = new Date(2026, 11, 7);

const SESION: PlenarySession = {
  id: 'ps1',
  period: 2026,
  sequence: '004',
  fullNumber: '004-2026-P/JNJ',
  sessionDate: '2026-03-12',
  sessionType: 'ORDINARY',
  minutesFile: { id: 'f9', originalName: 'acta.pdf', sizeBytes: 100 },
  agreements: [],
  memos: [],
  createdBy: 'seed',
  createdAt: '2026-12-03T17:23:42-05:00',
  updatedAt: '2026-12-04T10:00:00-05:00',
};

describe('formulario de sesión del Pleno', () => {
  it('arma el número con el sufijo -AAAA-P/JNJ', () => {
    expect(numeroSesionPleno('4', 2026)).toBe('004-2026-P/JNJ');
    expect(numeroSesionPleno('', 2027)).toBe('___-2027-P/JNJ');
  });

  it('nueva sesión: período y fecha de hoy, requiere correlativo', () => {
    const form = crearSesionPlenoForm(null, HOY);

    expect(form.controls.period.value).toBe(2026);
    expect(form.controls.sessionDate.value).toEqual(new Date(2026, 11, 7));
    expect(form.valid).toBe(false);
    form.controls.sequence.setValue('11');
    expect(armarSolicitudSesionPleno(form, null)).toEqual({
      period: 2026,
      sequence: '011',
      sessionDate: '2026-12-07',
      sessionType: 'ORDINARY',
      minutesFileId: null,
      memo: null,
      updatedAt: null,
    });
  });

  it('al registrar envía el memorando en la misma petición', () => {
    const form = crearSesionPlenoForm(null, HOY);
    form.controls.sequence.setValue('5');
    const memo = {
      number: 'MEMORANDO N° 015-2026-SG/JNJ',
      memoDate: '2026-12-07',
      description: 'Comunica acuerdos.',
      fileId: null,
      updatedAt: null,
    };

    expect(armarSolicitudSesionPleno(form, null, memo).memo).toEqual(memo);
  });

  it('edición: envía el PDF del acta como minutesFileId y el updatedAt', () => {
    const solicitud = armarSolicitudSesionPleno(crearSesionPlenoForm(SESION, HOY), SESION);

    expect(solicitud.minutesFileId).toBe('f9');
    expect(solicitud.sessionDate).toBe('2026-03-12');
    expect(solicitud.updatedAt).toBe('2026-12-04T10:00:00-05:00');
  });
});

describe('formulario de memorando SG', () => {
  it('opcional en la sesión nueva: vacío es válido y no se registra', () => {
    const form = crearMemorandoSgForm(null, true, HOY);

    expect(form.valid).toBe(true);
    expect(memorandoIngresado(form)).toBe(false);
  });

  it('propone la descripción y envía el PDF como fileId', () => {
    const form = crearMemorandoSgForm(null, false, HOY);
    expect(form.valid).toBe(false);
    form.controls.number.setValue('  MEMORANDO N° 015-2026-SG/JNJ ');
    form.controls.file.setValue({ id: 'f41', originalName: 'memo.pdf', sizeBytes: 900 });

    expect(armarSolicitudMemorando(form, null, '004-2026-P/JNJ')).toEqual({
      number: 'MEMORANDO N° 015-2026-SG/JNJ',
      memoDate: '2026-12-07',
      description:
        'Secretaría General comunica los acuerdos adoptados en la Sesión Plenaria 004-2026-P/JNJ.',
      fileId: 'f41',
      updatedAt: null,
    });
  });

  it('edición conserva los datos del memorando', () => {
    const memo: SgMemo = {
      id: 'm1',
      sessionId: 'ps1',
      number: 'MEMORANDO N° 015-2026-SG/JNJ',
      memoDate: '2026-03-13',
      description: 'Comunica acuerdos.',
      file: null,
      createdBy: 'seed',
      createdAt: '2026-12-03T17:23:42-05:00',
      updatedAt: null,
    };
    const solicitud = armarSolicitudMemorando(crearMemorandoSgForm(memo), memo, 'x');

    expect(solicitud).toMatchObject({ memoDate: '2026-03-13', description: 'Comunica acuerdos.' });
  });
});
