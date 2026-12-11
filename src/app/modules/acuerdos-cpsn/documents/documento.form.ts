import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { FileInfo } from '@/app/core/models/archivo.model';
import {
  DocumentDetail,
  DocumentRequest,
  DocumentType,
  Point,
} from '@/app/core/models/documento.model';
import { desdeFechaIso, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';

/** Límites de texto del formulario (el backend vuelve a validarlos). */
export const LIMITES = {
  numero: 60,
  convocatoria: 200,
  referencia: 300,
  asunto: 1000,
  descripcion: 2000,
} as const;

/** Estado de punto que todavía no pasó por la CPSN: solo esos se pueden retirar. */
const SIN_ACUERDO = 'PENDING_CPSN';

/** Grupo de un punto; los controles se llaman como los campos de `PointRequestDto`. */
export type PuntoForm = FormGroup<{
  /** `null` en los puntos nuevos. */
  id: FormControl<string | null>;
  topicId: FormControl<string | null>;
  description: FormControl<string>;
  /** Se conserva al editar; el formulario no la muestra. */
  observations: FormControl<string | null>;
  updatedAt: FormControl<string | null>;
}>;

/** Formulario del documento; los controles se llaman como los campos de `DocumentRequestDto`. */
export type DocumentoForm = FormGroup<{
  documentType: FormControl<DocumentType>;
  number: FormControl<string>;
  issueDate: FormControl<Date | null>;
  call: FormControl<string>;
  reference: FormControl<string>;
  subject: FormControl<string>;
  file: FormControl<FileInfo | null>;
  points: FormArray<PuntoForm>;
}>;

/**
 * Crea el grupo de un punto.
 * @param punto Punto existente, o nada para uno nuevo.
 * @returns Grupo del punto.
 */
export function crearPuntoForm(
  punto?: Pick<Point, 'id' | 'topicId' | 'description' | 'observations' | 'updatedAt'>
): PuntoForm {
  return new FormGroup({
    id: new FormControl<string | null>(punto?.id ?? null),
    topicId: new FormControl<string | null>(punto?.topicId ?? null, Validators.required),
    description: new FormControl(punto?.description ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITES.descripcion), sinSoloEspacios],
    }),
    observations: new FormControl<string | null>(punto?.observations ?? null),
    updatedAt: new FormControl<string | null>(punto?.updatedAt ?? null),
  });
}

/**
 * Crea el formulario del documento, vacío (fecha de hoy y un punto) o con un documento existente.
 * @param documento Documento a editar, o `null` para registrar uno nuevo.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearDocumentoForm(
  documento: DocumentDetail | null,
  hoy: Date = new Date()
): DocumentoForm {
  const texto = (valor: string | null | undefined, max: number, requerido = false) =>
    new FormControl(valor ?? '', {
      nonNullable: true,
      validators: requerido
        ? [Validators.required, Validators.maxLength(max), sinSoloEspacios]
        : [Validators.maxLength(max)],
    });

  const puntos = documento?.points.length
    ? [...documento.points].sort((a, b) => a.order - b.order).map((p) => crearPuntoForm(p))
    : [crearPuntoForm()];

  return new FormGroup({
    documentType: new FormControl<DocumentType>(documento?.documentType ?? 'REPORT', {
      nonNullable: true,
      validators: Validators.required,
    }),
    number: texto(documento?.number, LIMITES.numero, true),
    issueDate: new FormControl<Date | null>(
      documento ? desdeFechaIso(documento.issueDate) : soloFecha(hoy),
      Validators.required
    ),
    call: texto(documento?.call, LIMITES.convocatoria),
    reference: texto(documento?.reference, LIMITES.referencia),
    subject: texto(documento?.subject, LIMITES.asunto, true),
    file: new FormControl<FileInfo | null>(documento?.file ?? null),
    points: new FormArray(puntos, Validators.minLength(1)),
  });
}

/**
 * Arma el cuerpo de `POST` o `PUT /documents` a partir del formulario.
 * @param form Formulario válido.
 * @param original Documento editado (aporta `updatedAt`), o `null` al crear.
 * @returns Solicitud sin espacios sobrantes; los opcionales vacíos van en `null`.
 */
export function armarSolicitud(
  form: DocumentoForm,
  original: DocumentDetail | null
): DocumentRequest {
  const valor = form.getRawValue();
  if (!valor.issueDate) {
    throw new Error('El formulario no es válido: falta la fecha de emisión.');
  }
  const opcional = (texto: string) => texto.trim() || null;

  return {
    documentType: valor.documentType,
    number: valor.number.trim(),
    issueDate: fechaIso(valor.issueDate),
    call: opcional(valor.call),
    reference: opcional(valor.reference),
    subject: valor.subject.trim(),
    fileId: valor.file?.id ?? null,
    points: valor.points.map((punto) => ({
      id: punto.id,
      topicId: punto.topicId ?? '',
      description: punto.description.trim(),
      observations: punto.observations,
      updatedAt: punto.updatedAt,
    })),
    updatedAt: original?.updatedAt ?? null,
  };
}

/** Prefijo visible de cada tipo de documento. */
const PREFIJOS: Readonly<Record<DocumentType, string>> = {
  REPORT: 'INFORME N°',
  OFFICIAL_LETTER: 'OFICIO N°',
  OTHER: '',
};

/**
 * Prefijo que el backend antepone al número ("INFORME N° 015-2026-DSN/JNJ").
 * @param tipo Tipo de documento.
 * @returns Prefijo visible, vacío para "Otros".
 */
export function prefijoNumero(tipo: DocumentType): string {
  return PREFIJOS[tipo] ?? '';
}

/**
 * Etiqueta de un punto según su posición.
 * @param indice Posición desde 0.
 * @param total Cantidad de puntos del documento.
 * @returns "Punto Único" o "Punto i de n".
 */
export function etiquetaPunto(indice: number, total: number): string {
  return total === 1 ? 'Punto Único' : `Punto ${indice + 1} de ${total}`;
}

/**
 * Indica si un punto existente se puede retirar del documento.
 * @param punto Punto guardado, o `undefined` si es nuevo.
 * @returns `true` si es nuevo o aún no tiene acuerdos de la CPSN.
 */
export function puntoRetirable(punto: Point | undefined): boolean {
  return !punto || punto.statusDetail === SIN_ACUERDO;
}

/** Rechaza textos formados solo por espacios (`Validators.required` los acepta). */
function sinSoloEspacios(control: AbstractControl): ValidationErrors | null {
  const valor: unknown = control.value;
  return typeof valor === 'string' && valor !== '' && valor.trim() === ''
    ? { required: true }
    : null;
}

function soloFecha(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}
