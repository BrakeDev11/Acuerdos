import { Subscription } from 'rxjs';
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';
import {
  armarSolicitudSesion,
  crearSesionCpsnForm,
  numeroSesionCpsn,
  vincularFechasActa,
} from './sesion-cpsn.form';

const HOY = new Date(2026, 11, 4, 15, 30);

describe('formulario de sesión CPSN', () => {
  let sub: Subscription | undefined;
  afterEach(() => sub?.unsubscribe());

  it('arma el número con sufijo en vivo', () => {
    expect(numeroSesionCpsn('3', 2026)).toBe('003-2026-CPSN/JNJ');
    expect(numeroSesionCpsn('', 2026)).toBe('___-2026-CPSN/JNJ');
    expect(numeroSesionCpsn('1024', 2026)).toBe('1024-2026-CPSN/JNJ');
  });

  it('nueva sesión: período y fecha de hoy, ordinaria, acta sin marcar', () => {
    const form = crearSesionCpsnForm(null, HOY);
    sub = vincularFechasActa(form).subscribe();

    expect(form.controls.period.value).toBe(2026);
    expect(form.controls.sessionDate.value).toEqual(new Date(2026, 11, 4));
    expect(form.controls.sessionType.value).toBe('ORDINARY');
    expect(form.controls.minutesSignedDate.disabled).toBe(true);
  });

  it('rechaza correlativos con letras', () => {
    const form = crearSesionCpsnForm(null, HOY);
    form.controls.sequence.setValue('3a');

    expect(form.controls.sequence.valid).toBe(false);
  });

  it('exige la fecha de firma solo si el acta está firmada', () => {
    const form = crearSesionCpsnForm(null, HOY);
    sub = vincularFechasActa(form).subscribe();
    form.controls.sequence.setValue('3');

    expect(form.valid).toBe(true);
    form.controls.minutesSigned.setValue(true);
    expect(form.valid).toBe(false);
    form.controls.minutesSignedDate.setValue(new Date(2026, 11, 3));
    expect(form.valid).toBe(true);
  });

  it('arma la solicitud con ceros a la izquierda y sin fechas de acta desmarcadas', () => {
    const original = {
      period: 2026,
      sequence: '002',
      sessionDate: '2026-03-04',
      sessionType: 'EXTRAORDINARY',
      minutesSigned: true,
      minutesSignedDate: '2026-03-05',
      minutesReceived: false,
      minutesReceivedDate: null,
      minutesFile: { id: 'f6', originalName: 'acta.pdf', sizeBytes: 33456 },
      updatedAt: '2026-12-03T17:23:42-05:00',
    } as CpsnSession;
    const form = crearSesionCpsnForm(original, HOY);
    sub = vincularFechasActa(form).subscribe();
    form.controls.sequence.setValue('2');

    expect(armarSolicitudSesion(form, original)).toEqual({
      period: 2026,
      sequence: '002',
      sessionDate: '2026-03-04',
      sessionType: 'EXTRAORDINARY',
      minutesSigned: true,
      minutesSignedDate: '2026-03-05',
      minutesReceived: false,
      minutesReceivedDate: null,
      minutesFileId: 'f6',
      updatedAt: '2026-12-03T17:23:42-05:00',
    });
  });
});
