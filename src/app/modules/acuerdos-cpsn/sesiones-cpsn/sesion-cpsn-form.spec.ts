import { Subscription } from 'rxjs';
import { SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import {
  armarSolicitudSesion,
  crearSesionCpsnForm,
  numeroSesionCpsn,
  vincularFechasActa,
} from './sesion-cpsn-form';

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

    expect(form.controls.periodo.value).toBe(2026);
    expect(form.controls.fecha.value).toEqual(new Date(2026, 11, 4));
    expect(form.controls.tipo.value).toBe('ORDINARIA');
    expect(form.controls.fechaFirmaActa.disabled).toBe(true);
  });

  it('rechaza correlativos con letras', () => {
    const form = crearSesionCpsnForm(null, HOY);
    form.controls.correlativo.setValue('3a');

    expect(form.controls.correlativo.valid).toBe(false);
  });

  it('exige la fecha de firma solo si el acta está firmada', () => {
    const form = crearSesionCpsnForm(null, HOY);
    sub = vincularFechasActa(form).subscribe();
    form.controls.correlativo.setValue('3');

    expect(form.valid).toBe(true);
    form.controls.actaFirmada.setValue(true);
    expect(form.valid).toBe(false);
    form.controls.fechaFirmaActa.setValue(new Date(2026, 11, 3));
    expect(form.valid).toBe(true);
  });

  it('arma la solicitud con ceros a la izquierda y sin fechas de acta desmarcadas', () => {
    const original = {
      periodo: 2026,
      correlativo: '002',
      fecha: '2026-03-04',
      tipo: 'EXTRAORDINARIA',
      actaFirmada: true,
      fechaFirmaActa: '2026-03-05',
      actaRecibida: false,
      fechaRecepcionActa: null,
      actaArchivo: null,
      modificadoEn: '2026-12-03T17:23:42-05:00',
    } as SesionCpsn;
    const form = crearSesionCpsnForm(original, HOY);
    sub = vincularFechasActa(form).subscribe();
    form.controls.correlativo.setValue('2');

    expect(armarSolicitudSesion(form, original)).toEqual({
      periodo: 2026,
      correlativo: '002',
      fecha: '2026-03-04',
      tipo: 'EXTRAORDINARIA',
      actaFirmada: true,
      fechaFirmaActa: '2026-03-05',
      actaRecibida: false,
      fechaRecepcionActa: undefined,
      actaArchivo: null,
      modificadoEn: '2026-12-03T17:23:42-05:00',
    });
  });
});
