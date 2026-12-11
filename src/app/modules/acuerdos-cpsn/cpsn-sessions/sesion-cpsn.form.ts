import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable, startWith } from 'rxjs';
import { FileInfo } from '@/app/core/models/archivo.model';
import { CpsnSession, CpsnSessionRequest } from '@/app/core/models/sesion-cpsn.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';

/** Correlativo de la sesión: solo dígitos, hasta 4. */
export const PATRON_CORRELATIVO = /^\d{1,4}$/;

/** Formulario de sesión CPSN; los controles se llaman como en `CpsnSessionRequestDto`. */
export type SesionCpsnForm = FormGroup<{
  period: FormControl<number>;
  sequence: FormControl<string>;
  sessionDate: FormControl<Date | null>;
  sessionType: FormControl<string>;
  minutesSigned: FormControl<boolean>;
  minutesSignedDate: FormControl<Date | null>;
  minutesReceived: FormControl<boolean>;
  minutesReceivedDate: FormControl<Date | null>;
  minutesFile: FormControl<FileInfo | null>;
}>;

/**
 * Crea el formulario de sesión, vacío (período y fecha de hoy) o con una sesión existente.
 * @param sesion Sesión a editar, o `null` para registrar una nueva.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado; usar `vincularFechasActa` para habilitar las fechas del acta.
 */
export function crearSesionCpsnForm(
  sesion: CpsnSession | null,
  hoy: Date = new Date()
): SesionCpsnForm {
  const fechaActa = (valor: string | null | undefined) =>
    new FormControl<Date | null>(valor ? desdeFechaIso(valor) : null, Validators.required);

  return new FormGroup({
    period: new FormControl(sesion?.period ?? hoy.getFullYear(), {
      nonNullable: true,
      validators: [Validators.required, Validators.min(2000), Validators.max(2100)],
    }),
    sequence: new FormControl(sesion?.sequence ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_CORRELATIVO)],
    }),
    sessionDate: new FormControl<Date | null>(
      sesion
        ? desdeFechaIso(sesion.sessionDate)
        : new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
      Validators.required
    ),
    sessionType: new FormControl(sesion?.sessionType ?? 'ORDINARY', {
      nonNullable: true,
      validators: Validators.required,
    }),
    minutesSigned: new FormControl(sesion?.minutesSigned ?? false, { nonNullable: true }),
    minutesSignedDate: fechaActa(sesion?.minutesSignedDate),
    minutesReceived: new FormControl(sesion?.minutesReceived ?? false, { nonNullable: true }),
    minutesReceivedDate: fechaActa(sesion?.minutesReceivedDate),
    minutesFile: new FormControl<FileInfo | null>(sesion?.minutesFile ?? null),
  });
}

/**
 * Habilita cada fecha del acta solo mientras su casilla está marcada (deshabilitada no se valida).
 * @param form Formulario de sesión.
 * @returns Flujo que aplica el cambio; hay que suscribirse y cerrarlo con el componente.
 */
export function vincularFechasActa(form: SesionCpsnForm): Observable<unknown> {
  const c = form.controls;
  const pares = [
    [c.minutesSigned, c.minutesSignedDate],
    [c.minutesReceived, c.minutesReceivedDate],
  ] as const;
  return new Observable<unknown>((suscriptor) => {
    const subs = pares.map(([casilla, fecha]) =>
      casilla.valueChanges.pipe(startWith(casilla.value)).subscribe((marcada) => {
        if (marcada) {
          fecha.enable({ emitEvent: false });
        } else {
          fecha.disable({ emitEvent: false });
        }
        suscriptor.next(marcada);
      })
    );
    return () => subs.forEach((s) => s.unsubscribe());
  });
}

/**
 * Número completo que mostrará la sesión, para el sufijo en vivo del formulario.
 * @param correlativo Dígitos ingresados.
 * @param periodo Año de la sesión.
 * @returns P. ej. "003-2026-CPSN/JNJ" (rellena con ceros a 3 dígitos).
 */
export function numeroSesionCpsn(correlativo: string, periodo: number): string {
  const digitos = correlativo.trim();
  return `${digitos ? digitos.padStart(3, '0') : '___'}-${periodo}-CPSN/JNJ`;
}

/**
 * Arma el cuerpo de `POST` o `PUT /cpsn-sessions`.
 * @param form Formulario válido.
 * @param original Sesión editada (aporta `updatedAt`), o `null` al crear.
 * @returns Solicitud; las fechas del acta solo van si la casilla está marcada.
 */
export function armarSolicitudSesion(
  form: SesionCpsnForm,
  original: CpsnSession | null
): CpsnSessionRequest {
  const valor = form.getRawValue();
  if (!valor.sessionDate) {
    throw new Error('El formulario no es válido: falta la fecha de la sesión.');
  }
  const fechaSi = (marcada: boolean, fecha: Date | null) =>
    marcada && fecha ? fechaIso(fecha) : null;

  return {
    period: valor.period,
    sequence: valor.sequence.trim().padStart(3, '0'),
    sessionDate: fechaIso(valor.sessionDate),
    sessionType: valor.sessionType,
    minutesSigned: valor.minutesSigned,
    minutesSignedDate: fechaSi(valor.minutesSigned, valor.minutesSignedDate),
    minutesReceived: valor.minutesReceived,
    minutesReceivedDate: fechaSi(valor.minutesReceived, valor.minutesReceivedDate),
    minutesFileId: valor.minutesFile?.id ?? null,
    updatedAt: original?.updatedAt ?? null,
  };
}
