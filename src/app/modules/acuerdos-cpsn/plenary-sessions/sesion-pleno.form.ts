import { FormControl, FormGroup, Validators } from '@angular/forms';
import { SgMemo } from '@/app/core/models/acuerdo.model';
import { FileInfo } from '@/app/core/models/archivo.model';
import {
  PlenarySession,
  PlenarySessionRequest,
  SgMemoRequest,
} from '@/app/core/models/sesion-pleno.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { sinSoloEspacios } from '../cpsn-sessions/acuerdo-cpsn.form';
import { PATRON_CORRELATIVO } from '../cpsn-sessions/sesion-cpsn.form';

/** Límites de texto del memorando (el backend vuelve a validarlos). */
export const LIMITES_MEMORANDO = { numero: 80, descripcion: 500 } as const;

/** Formulario del memorando; los controles se llaman como en `SgMemoRequestDto`. */
export type MemorandoSgForm = FormGroup<{
  number: FormControl<string>;
  memoDate: FormControl<Date | null>;
  description: FormControl<string>;
  file: FormControl<FileInfo | null>;
}>;

/** Formulario de la sesión del Pleno; los controles se llaman como en `PlenarySessionRequestDto`. */
export type SesionPlenoForm = FormGroup<{
  period: FormControl<number>;
  sequence: FormControl<string>;
  sessionDate: FormControl<Date | null>;
  sessionType: FormControl<string>;
  minutesFile: FormControl<FileInfo | null>;
}>;

function soloFecha(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/**
 * Crea el formulario de sesión del Pleno, vacío (período y fecha de hoy) o con una sesión.
 * @param sesion Sesión a editar, o `null` para registrar una nueva.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearSesionPlenoForm(
  sesion: PlenarySession | null,
  hoy: Date = new Date()
): SesionPlenoForm {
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
      sesion ? desdeFechaIso(sesion.sessionDate) : soloFecha(hoy),
      Validators.required
    ),
    sessionType: new FormControl(sesion?.sessionType ?? 'ORDINARY', {
      nonNullable: true,
      validators: Validators.required,
    }),
    minutesFile: new FormControl<FileInfo | null>(sesion?.minutesFile ?? null),
  });
}

/**
 * Número completo que mostrará la sesión del Pleno, para el sufijo en vivo.
 * @param correlativo Dígitos ingresados.
 * @param periodo Año de la sesión.
 * @returns P. ej. "004-2026-P/JNJ" (rellena con ceros a 3 dígitos).
 */
export function numeroSesionPleno(correlativo: string, periodo: number): string {
  const digitos = correlativo.trim();
  return `${digitos ? digitos.padStart(3, '0') : '___'}-${periodo}-P/JNJ`;
}

/**
 * Arma el cuerpo de `POST` o `PUT /plenary-sessions`.
 * @param form Formulario válido.
 * @param original Sesión editada (aporta `updatedAt`), o `null` al crear.
 * @param memo Memorando a registrar junto con la sesión nueva, o `null`.
 * @returns Solicitud con el correlativo en 3 dígitos.
 */
export function armarSolicitudSesionPleno(
  form: SesionPlenoForm,
  original: PlenarySession | null,
  memo: SgMemoRequest | null = null
): PlenarySessionRequest {
  const v = form.getRawValue();
  if (!v.sessionDate) {
    throw new Error('El formulario no es válido: falta la fecha de la sesión.');
  }
  return {
    period: v.period,
    sequence: v.sequence.trim().padStart(3, '0'),
    sessionDate: fechaIso(v.sessionDate),
    sessionType: v.sessionType,
    minutesFileId: v.minutesFile?.id ?? null,
    memo,
    updatedAt: original?.updatedAt ?? null,
  };
}

/**
 * Crea el formulario del memorando SG.
 * @param memorando Memorando a editar, o `null` para uno nuevo (fecha de hoy).
 * @param opcional `true` en el formulario de sesión nueva: el número no es obligatorio y, si
 * queda vacío, no se registra memorando.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearMemorandoSgForm(
  memorando: SgMemo | null,
  opcional = false,
  hoy: Date = new Date()
): MemorandoSgForm {
  const numeroValidadores = [Validators.maxLength(LIMITES_MEMORANDO.numero), sinSoloEspacios];
  return new FormGroup({
    number: new FormControl(memorando?.number ?? '', {
      nonNullable: true,
      validators: opcional ? numeroValidadores : [Validators.required, ...numeroValidadores],
    }),
    memoDate: new FormControl<Date | null>(
      memorando ? desdeFechaIso(memorando.memoDate) : soloFecha(hoy),
      Validators.required
    ),
    description: new FormControl(memorando?.description ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(LIMITES_MEMORANDO.descripcion),
    }),
    file: new FormControl<FileInfo | null>(memorando?.file ?? null),
  });
}

/**
 * Indica si el bloque opcional de memorando tiene datos que registrar.
 * @param form Formulario del memorando.
 * @returns `true` si se escribió el número.
 */
export function memorandoIngresado(form: MemorandoSgForm): boolean {
  return form.controls.number.value.trim() !== '';
}

/**
 * Arma el cuerpo de `POST` o `PUT /plenary-sessions/{id}/memos`.
 * @param form Formulario válido.
 * @param original Memorando editado (aporta `updatedAt`), o `null` al crear.
 * @param numeroSesion Número de la sesión, para la descripción por defecto.
 * @returns Solicitud sin espacios sobrantes.
 */
export function armarSolicitudMemorando(
  form: MemorandoSgForm,
  original: SgMemo | null,
  numeroSesion: string
): SgMemoRequest {
  const v = form.getRawValue();
  if (!v.memoDate) {
    throw new Error('El formulario no es válido: falta la fecha del memorando.');
  }
  return {
    number: v.number.trim(),
    memoDate: fechaIso(v.memoDate),
    description:
      v.description.trim() ||
      `Secretaría General comunica los acuerdos adoptados en la Sesión Plenaria ${numeroSesion}.`,
    fileId: v.file?.id ?? null,
    updatedAt: original?.updatedAt ?? null,
  };
}
