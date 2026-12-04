import { FormControl, FormGroup, Validators } from '@angular/forms';
import { AcuerdoCpsn } from '@/app/core/models/acuerdo.model';
import { Archivo } from '@/app/core/models/archivo.model';
import { RemisionSg, RemisionSgRequest, SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { alMenosUno, sinSoloEspacios } from './acuerdo-cpsn-form';

/** Límites de texto del formulario (el backend vuelve a validarlos). */
export const LIMITES_REMISION = { numero: 60, descripcion: 500 } as const;

export type RemisionSgForm = FormGroup<{
  tipoDocumento: FormControl<string>;
  numero: FormControl<string>;
  fecha: FormControl<Date | null>;
  descripcion: FormControl<string>;
  archivo: FormControl<Archivo | null>;
  acuerdoIds: FormControl<number[]>;
}>;

/**
 * Acuerdos de la sesión que se pueden incluir en el oficio: los que exigen remisión y aún no
 * están en otro oficio (al editar, también los del propio oficio).
 * @param sesion Sesión de la remisión.
 * @param remision Remisión editada, o `null` al registrar.
 * @returns Acuerdos en el orden de la sesión.
 */
export function acuerdosRemitibles(
  sesion: SesionCpsn,
  remision: RemisionSg | null
): AcuerdoCpsn[] {
  return sesion.acuerdos.filter(
    (acuerdo) =>
      acuerdo.requiereRemision && (!acuerdo.remision || acuerdo.remision.id === remision?.id)
  );
}

/**
 * Crea el formulario de remisión. Al registrar, la fecha es hoy, la descripción se propone y se
 * marcan todos los acuerdos pendientes de remitir.
 * @param sesion Sesión de la remisión.
 * @param remision Remisión a editar, o `null` para registrar una nueva.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearRemisionSgForm(
  sesion: SesionCpsn,
  remision: RemisionSg | null,
  hoy: Date = new Date()
): RemisionSgForm {
  const marcados =
    remision?.acuerdoIds ??
    acuerdosRemitibles(sesion, null).map((acuerdo) => acuerdo.id);

  return new FormGroup({
    tipoDocumento: new FormControl(remision?.tipoDocumento ?? 'OFICIO', {
      nonNullable: true,
      validators: Validators.required,
    }),
    numero: new FormControl(remision?.numero ?? '', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(LIMITES_REMISION.numero),
        sinSoloEspacios,
      ],
    }),
    fecha: new FormControl<Date | null>(
      remision
        ? desdeFechaIso(remision.fecha)
        : new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
      Validators.required
    ),
    descripcion: new FormControl(
      remision ? (remision.descripcion ?? '') : `Remite acuerdos de la sesión ${sesion.numeroCompleto}`,
      { nonNullable: true, validators: Validators.maxLength(LIMITES_REMISION.descripcion) }
    ),
    archivo: new FormControl<Archivo | null>(remision?.archivo ?? null),
    acuerdoIds: new FormControl([...marcados], { nonNullable: true, validators: alMenosUno }),
  });
}

/**
 * Arma el cuerpo de `POST /sesiones-cpsn/{id}/remisiones` o `PUT /remisiones-sg/{id}`.
 * @param form Formulario válido.
 * @param original Remisión editada (aporta `modificadoEn`), o `null` al registrar.
 * @returns Solicitud sin espacios sobrantes.
 */
export function armarSolicitudRemision(
  form: RemisionSgForm,
  original: RemisionSg | null
): RemisionSgRequest {
  const v = form.getRawValue();
  if (!v.fecha) {
    throw new Error('El formulario no es válido: falta la fecha de la remisión.');
  }
  return {
    tipoDocumento: v.tipoDocumento,
    numero: v.numero.trim(),
    fecha: fechaIso(v.fecha),
    descripcion: v.descripcion.trim() || null,
    archivoId: v.archivo?.id ?? null,
    acuerdoIds: [...v.acuerdoIds],
    modificadoEn: original?.modificadoEn ?? undefined,
  };
}
