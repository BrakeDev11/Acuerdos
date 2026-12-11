import { FormControl, FormGroup, Validators } from '@angular/forms';
import { FileInfo } from '@/app/core/models/archivo.model';
import { Execution, ExecutionRequest } from '@/app/core/models/ejecucion.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { sinSoloEspacios } from '../cpsn-sessions/acuerdo-cpsn.form';

/** Límites de texto del formulario (el backend vuelve a validarlos). */
export const LIMITES_EJECUCION = {
  documentoEmitido: 120,
  descripcion: 1000,
  accionRealizada: 2000,
} as const;

/** Estado con el que se abre el formulario de una ejecución nueva. */
export const ESTADO_EJECUCION_INICIAL = 'IMPLEMENTED';

/** Formulario de ejecución; los controles se llaman como en `ExecutionRequestDto`. */
export type EjecucionForm = FormGroup<{
  executionDate: FormControl<Date | null>;
  status: FormControl<string>;
  issuedDocument: FormControl<string>;
  description: FormControl<string>;
  actionTaken: FormControl<string>;
  issuedFile: FormControl<FileInfo | null>;
  supportFile: FormControl<FileInfo | null>;
}>;

/**
 * Crea el formulario de ejecución (especificación §6.3): fecha de hoy, estado, documento
 * emitido opcional (vacío = acción directa), descripción, acción realizada y dos PDF.
 * @param ejecucion Ejecución a editar, o `null` para registrar una nueva.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearEjecucionForm(
  ejecucion: Execution | null,
  hoy: Date = new Date()
): EjecucionForm {
  return new FormGroup({
    executionDate: new FormControl<Date | null>(
      ejecucion
        ? desdeFechaIso(ejecucion.executionDate)
        : new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()),
      Validators.required
    ),
    status: new FormControl(ejecucion?.status ?? ESTADO_EJECUCION_INICIAL, {
      nonNullable: true,
      validators: Validators.required,
    }),
    issuedDocument: new FormControl(ejecucion?.issuedDocument ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(LIMITES_EJECUCION.documentoEmitido),
    }),
    description: new FormControl(ejecucion?.description ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(LIMITES_EJECUCION.descripcion),
    }),
    actionTaken: new FormControl(ejecucion?.actionTaken ?? '', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(LIMITES_EJECUCION.accionRealizada),
        sinSoloEspacios,
      ],
    }),
    issuedFile: new FormControl<FileInfo | null>(ejecucion?.issuedFile ?? null),
    supportFile: new FormControl<FileInfo | null>(ejecucion?.supportFile ?? null),
  });
}

/**
 * Arma el cuerpo de `POST /points/{id}/executions` o `PUT /executions/{id}`.
 * @param form Formulario válido.
 * @param original Ejecución editada (aporta `updatedAt`), o `null` al registrar.
 * @returns Solicitud; textos opcionales vacíos van en `null`.
 */
export function armarSolicitudEjecucion(
  form: EjecucionForm,
  original: Execution | null
): ExecutionRequest {
  const v = form.getRawValue();
  if (!v.executionDate) {
    throw new Error('El formulario no es válido: falta la fecha de la acción.');
  }
  return {
    executionDate: fechaIso(v.executionDate),
    issuedDocument: v.issuedDocument.trim() || null,
    description: v.description.trim() || null,
    actionTaken: v.actionTaken.trim(),
    status: v.status,
    issuedFileId: v.issuedFile?.id ?? null,
    supportFileId: v.supportFile?.id ?? null,
    updatedAt: original?.updatedAt ?? null,
  };
}
