import { FormControl, FormGroup, Validators } from '@angular/forms';
import { CpsnAgreement } from '@/app/core/models/acuerdo.model';
import { FileInfo } from '@/app/core/models/archivo.model';
import { DocumentType } from '@/app/core/models/documento.model';
import { CpsnSession, SgReferral, SgReferralRequest } from '@/app/core/models/sesion-cpsn.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { alMenosUno, sinSoloEspacios } from './acuerdo-cpsn.form';

/** Límites de texto del formulario (el backend vuelve a validarlos). */
export const LIMITES_REMISION = { numero: 60, descripcion: 500 } as const;

/** Formulario de remisión; los controles se llaman como en `SgReferralRequestDto`. */
export type RemisionSgForm = FormGroup<{
  documentType: FormControl<DocumentType>;
  number: FormControl<string>;
  referralDate: FormControl<Date | null>;
  description: FormControl<string>;
  file: FormControl<FileInfo | null>;
  agreementIds: FormControl<string[]>;
}>;

/**
 * Acuerdos de la sesión que se pueden incluir en el oficio: los que exigen remisión y aún no
 * están en otro oficio (al editar, también los del propio oficio).
 * @param sesion Sesión de la remisión.
 * @param remision Remisión editada, o `null` al registrar.
 * @returns Acuerdos en el orden de la sesión.
 */
export function acuerdosRemitibles(
  sesion: CpsnSession,
  remision: SgReferral | null
): CpsnAgreement[] {
  return sesion.agreements.filter(
    (acuerdo) =>
      acuerdo.requiresReferral && (!acuerdo.sgReferral || acuerdo.sgReferral.id === remision?.id)
  );
}

/**
 * Crea el formulario de remisión. Al registrar, la fecha es hoy, la descripción se propone y se
 * incluyen todos los acuerdos pendientes de remitir.
 * @param sesion Sesión de la remisión.
 * @param remision Remisión a editar, o `null` para registrar una nueva.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearRemisionSgForm(
  sesion: CpsnSession,
  remision: SgReferral | null,
  hoy: Date = new Date()
): RemisionSgForm {
  const marcados =
    remision?.agreementIds ?? acuerdosRemitibles(sesion, null).map((acuerdo) => acuerdo.id);

  return new FormGroup({
    documentType: new FormControl<DocumentType>(remision?.documentType ?? 'OFFICIAL_LETTER', {
      nonNullable: true,
      validators: Validators.required,
    }),
    number: new FormControl(remision?.number ?? '', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(LIMITES_REMISION.numero),
        sinSoloEspacios,
      ],
    }),
    referralDate: new FormControl<Date | null>(
      remision
        ? desdeFechaIso(remision.referralDate)
        : new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
      Validators.required
    ),
    description: new FormControl(
      remision ? (remision.description ?? '') : `Remite acuerdos de la sesión ${sesion.fullNumber}`,
      {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.maxLength(LIMITES_REMISION.descripcion),
          sinSoloEspacios,
        ],
      }
    ),
    file: new FormControl<FileInfo | null>(remision?.file ?? null),
    agreementIds: new FormControl([...marcados], { nonNullable: true, validators: alMenosUno }),
  });
}

/**
 * Arma el cuerpo de `POST /cpsn-sessions/{id}/sg-referrals` o `PUT /sg-referrals/{id}`.
 * @param form Formulario válido.
 * @param original Remisión editada (aporta `updatedAt`), o `null` al registrar.
 * @returns Solicitud sin espacios sobrantes.
 */
export function armarSolicitudRemision(
  form: RemisionSgForm,
  original: SgReferral | null
): SgReferralRequest {
  const v = form.getRawValue();
  if (!v.referralDate) {
    throw new Error('El formulario no es válido: falta la fecha de la remisión.');
  }
  return {
    documentType: v.documentType,
    number: v.number.trim(),
    referralDate: fechaIso(v.referralDate),
    description: v.description.trim(),
    fileId: v.file?.id ?? null,
    agreementIds: [...v.agreementIds],
    updatedAt: original?.updatedAt ?? null,
  };
}
