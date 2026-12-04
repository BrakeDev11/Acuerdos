import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Archivo } from '@/app/core/models/archivo.model';
import {
  DocumentoDetalle,
  DocumentoRequest,
  PuntoDetalle,
  TipoDocumento,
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
const SIN_ACUERDO = 'PENDIENTE_CPSN';

export type PuntoForm = FormGroup<{
  /** `null` en los puntos nuevos. */
  id: FormControl<number | null>;
  materiaId: FormControl<number | null>;
  descripcion: FormControl<string>;
}>;

export type DocumentoForm = FormGroup<{
  tipoDocumento: FormControl<TipoDocumento>;
  numero: FormControl<string>;
  fechaEmision: FormControl<Date | null>;
  convocatoria: FormControl<string>;
  referencia: FormControl<string>;
  asunto: FormControl<string>;
  archivo: FormControl<Archivo | null>;
  puntos: FormArray<PuntoForm>;
}>;

/**
 * Crea el grupo de un punto.
 * @param punto Punto existente, o nada para uno nuevo.
 * @returns Grupo del punto.
 */
export function crearPuntoForm(
  punto?: Pick<PuntoDetalle, 'id' | 'materiaId' | 'descripcion'>
): PuntoForm {
  return new FormGroup({
    id: new FormControl<number | null>(punto?.id ?? null),
    materiaId: new FormControl<number | null>(punto?.materiaId ?? null, Validators.required),
    descripcion: new FormControl(punto?.descripcion ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITES.descripcion), sinSoloEspacios],
    }),
  });
}

/**
 * Crea el formulario del documento, vacío (fecha de hoy y un punto) o con un documento existente.
 * @param documento Documento a editar, o `null` para registrar uno nuevo.
 * @param hoy Fecha por defecto (se inyecta en las pruebas).
 * @returns Formulario tipado.
 */
export function crearDocumentoForm(
  documento: DocumentoDetalle | null,
  hoy: Date = new Date()
): DocumentoForm {
  const texto = (valor: string | null | undefined, max: number, requerido = false) =>
    new FormControl(valor ?? '', {
      nonNullable: true,
      validators: requerido
        ? [Validators.required, Validators.maxLength(max), sinSoloEspacios]
        : [Validators.maxLength(max)],
    });

  const puntos = documento?.puntos.length
    ? [...documento.puntos].sort((a, b) => a.nroOrden - b.nroOrden).map((p) => crearPuntoForm(p))
    : [crearPuntoForm()];

  return new FormGroup({
    tipoDocumento: new FormControl<TipoDocumento>(documento?.tipoDocumento ?? 'INFORME', {
      nonNullable: true,
      validators: Validators.required,
    }),
    numero: texto(documento?.numero, LIMITES.numero, true),
    fechaEmision: new FormControl<Date | null>(
      documento ? desdeFechaIso(documento.fechaEmision) : soloFecha(hoy),
      Validators.required
    ),
    convocatoria: texto(documento?.convocatoria, LIMITES.convocatoria),
    referencia: texto(documento?.referencia, LIMITES.referencia),
    asunto: texto(documento?.asunto, LIMITES.asunto, true),
    archivo: new FormControl<Archivo | null>(documento?.archivo ?? null),
    puntos: new FormArray(puntos, Validators.minLength(1)),
  });
}

/**
 * Arma el cuerpo de `POST` o `PUT /documentos` a partir del formulario.
 * @param form Formulario válido.
 * @param original Documento editado (aporta `modificadoEn`), o `null` al crear.
 * @returns Solicitud sin espacios sobrantes ni campos opcionales vacíos.
 */
export function armarSolicitud(
  form: DocumentoForm,
  original: DocumentoDetalle | null
): DocumentoRequest {
  const valor = form.getRawValue();
  if (!valor.fechaEmision) {
    throw new Error('El formulario no es válido: falta la fecha de emisión.');
  }
  const opcional = (texto: string) => texto.trim() || undefined;

  return {
    tipoDocumento: valor.tipoDocumento,
    numero: valor.numero.trim(),
    fechaEmision: fechaIso(valor.fechaEmision),
    convocatoria: opcional(valor.convocatoria),
    referencia: opcional(valor.referencia),
    asunto: valor.asunto.trim(),
    archivoId: valor.archivo?.id,
    puntos: valor.puntos.map((punto) => ({
      id: punto.id ?? undefined,
      materiaId: Number(punto.materiaId),
      descripcion: punto.descripcion.trim(),
    })),
    modificadoEn: original?.modificadoEn ?? undefined,
  };
}

/**
 * Prefijo que el backend antepone al número ("INFORME N° 015-2026-DSN/JNJ").
 * @param tipo Tipo de documento.
 * @returns Prefijo visible, vacío para "Otros".
 */
export function prefijoNumero(tipo: TipoDocumento): string {
  return tipo === 'OTROS' ? '' : `${tipo} N°`;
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
export function puntoRetirable(punto: PuntoDetalle | undefined): boolean {
  return !punto || punto.estadoDetalle === SIN_ACUERDO;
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
