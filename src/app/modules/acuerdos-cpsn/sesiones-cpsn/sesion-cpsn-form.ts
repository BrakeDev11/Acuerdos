import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable, startWith } from 'rxjs';
import { Archivo } from '@/app/core/models/archivo.model';
import { SesionCpsn, SesionCpsnRequest } from '@/app/core/models/sesion-cpsn.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';

/** Correlativo de la sesión: solo dígitos, hasta 4. */
export const PATRON_CORRELATIVO = /^\d{1,4}$/;

export type SesionCpsnForm = FormGroup<{
  periodo: FormControl<number>;
  correlativo: FormControl<string>;
  fecha: FormControl<Date | null>;
  tipo: FormControl<string>;
  actaFirmada: FormControl<boolean>;
  fechaFirmaActa: FormControl<Date | null>;
  actaRecibida: FormControl<boolean>;
  fechaRecepcionActa: FormControl<Date | null>;
  actaArchivo: FormControl<Archivo | null>;
}>;

/**
 * Crea el formulario de sesión, vacío (período y fecha de hoy) o con una sesión existente.
 * @param sesion Sesión a editar, o `null` para registrar una nueva.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado; usar `vincularFechasActa` para habilitar las fechas del acta.
 */
export function crearSesionCpsnForm(
  sesion: SesionCpsn | null,
  hoy: Date = new Date()
): SesionCpsnForm {
  const fechaActa = (valor: string | null | undefined) =>
    new FormControl<Date | null>(valor ? desdeFechaIso(valor) : null, Validators.required);

  return new FormGroup({
    periodo: new FormControl(sesion?.periodo ?? hoy.getFullYear(), {
      nonNullable: true,
      validators: [Validators.required, Validators.min(2000), Validators.max(2100)],
    }),
    correlativo: new FormControl(sesion?.correlativo ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_CORRELATIVO)],
    }),
    fecha: new FormControl<Date | null>(
      sesion
        ? desdeFechaIso(sesion.fecha)
        : new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
      Validators.required
    ),
    tipo: new FormControl(sesion?.tipo ?? 'ORDINARIA', {
      nonNullable: true,
      validators: Validators.required,
    }),
    actaFirmada: new FormControl(sesion?.actaFirmada ?? false, { nonNullable: true }),
    fechaFirmaActa: fechaActa(sesion?.fechaFirmaActa),
    actaRecibida: new FormControl(sesion?.actaRecibida ?? false, { nonNullable: true }),
    fechaRecepcionActa: fechaActa(sesion?.fechaRecepcionActa),
    actaArchivo: new FormControl<Archivo | null>(sesion?.actaArchivo ?? null),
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
    [c.actaFirmada, c.fechaFirmaActa],
    [c.actaRecibida, c.fechaRecepcionActa],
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
 * Arma el cuerpo de `POST` o `PUT /sesiones-cpsn`.
 * @param form Formulario válido.
 * @param original Sesión editada (aporta `modificadoEn`), o `null` al crear.
 * @returns Solicitud; las fechas del acta solo van si la casilla está marcada.
 */
export function armarSolicitudSesion(
  form: SesionCpsnForm,
  original: SesionCpsn | null
): SesionCpsnRequest {
  const valor = form.getRawValue();
  if (!valor.fecha) {
    throw new Error('El formulario no es válido: falta la fecha de la sesión.');
  }
  const fechaSi = (marcada: boolean, fecha: Date | null) =>
    marcada && fecha ? fechaIso(fecha) : undefined;

  return {
    periodo: valor.periodo,
    correlativo: valor.correlativo.trim().padStart(3, '0'),
    fecha: fechaIso(valor.fecha),
    tipo: valor.tipo,
    actaFirmada: valor.actaFirmada,
    fechaFirmaActa: fechaSi(valor.actaFirmada, valor.fechaFirmaActa),
    actaRecibida: valor.actaRecibida,
    fechaRecepcionActa: fechaSi(valor.actaRecibida, valor.fechaRecepcionActa),
    actaArchivo: valor.actaArchivo ? { id: valor.actaArchivo.id } : null,
    modificadoEn: original?.modificadoEn ?? undefined,
  };
}
