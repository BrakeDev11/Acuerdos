import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Observable, startWith } from 'rxjs';
import {
  AcuerdoConSesionNuevaRequest,
  AcuerdoCpsn,
  AcuerdoCpsnRequest,
  PuntoPendiente,
} from '@/app/core/models/acuerdo.model';
import { SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { PATRON_CORRELATIVO } from './sesion-cpsn-form';

/** Sentidos que no llevan votación ni ruta: el punto sigue pendiente de la CPSN. */
export const SENTIDOS_SIN_VOTO: readonly string[] = ['DIFERIDO', 'OBSERVADO'];

/** Límites de texto del formulario (el backend vuelve a validarlos). */
export const LIMITES_ACUERDO = { detalleVoto: 300, texto: 4000 } as const;

export type SesionNuevaForm = FormGroup<{
  periodo: FormControl<number>;
  correlativo: FormControl<string>;
  fecha: FormControl<Date | null>;
  tipo: FormControl<string>;
}>;

export type AcuerdoCpsnForm = FormGroup<{
  /** `true` para crear la sesión junto con el acuerdo. */
  nuevaSesion: FormControl<boolean>;
  sesionId: FormControl<number | null>;
  sesion: SesionNuevaForm;
  nroOrden: FormControl<number>;
  sentido: FormControl<string>;
  votacion: FormControl<string | null>;
  detalleVoto: FormControl<string>;
  rutaCodigo: FormControl<string | null>;
  texto: FormControl<string>;
  puntoIds: FormControl<number[]>;
}>;

/** Puntos pendientes de un mismo documento DSN, para el selector agrupado. */
export type GrupoPuntos = {
  documentoId: number;
  documentoNumero: string;
  puntos: PuntoPendiente[];
};

/**
 * Crea el formulario de acuerdo, vacío o con un acuerdo existente.
 * @param acuerdo Acuerdo a editar, o `null` para registrar uno nuevo.
 * @param sesion Sesión preseleccionada (aporta el orden sugerido), o `null`.
 * @param hoy Fecha por defecto de una sesión nueva (se inyecta en las pruebas).
 * @returns Formulario tipado; usar `vincularAcuerdoCpsn` para habilitar y deshabilitar campos.
 */
export function crearAcuerdoCpsnForm(
  acuerdo: AcuerdoCpsn | null,
  sesion: SesionCpsn | null,
  hoy: Date = new Date()
): AcuerdoCpsnForm {
  const requerido = <T>(valor: T) => new FormControl<T>(valor, Validators.required);

  return new FormGroup({
    nuevaSesion: new FormControl(false, { nonNullable: true }),
    sesionId: requerido<number | null>(acuerdo?.sesionCpsnId ?? sesion?.id ?? null),
    sesion: new FormGroup({
      periodo: new FormControl(hoy.getFullYear(), {
        nonNullable: true,
        validators: [Validators.required, Validators.min(2000), Validators.max(2100)],
      }),
      correlativo: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(PATRON_CORRELATIVO)],
      }),
      fecha: requerido<Date | null>(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())),
      tipo: new FormControl('ORDINARIA', { nonNullable: true, validators: Validators.required }),
    }),
    nroOrden: new FormControl(acuerdo?.nroOrden ?? ordenSugerido(sesion), {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(99)],
    }),
    sentido: new FormControl(acuerdo?.sentido ?? '', {
      nonNullable: true,
      validators: Validators.required,
    }),
    votacion: requerido<string | null>(acuerdo?.votacion ?? null),
    detalleVoto: new FormControl(acuerdo?.detalleVoto ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(LIMITES_ACUERDO.detalleVoto),
    }),
    rutaCodigo: requerido<string | null>(acuerdo?.rutaCodigo ?? null),
    texto: new FormControl(acuerdo?.texto ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITES_ACUERDO.texto), sinSoloEspacios],
    }),
    puntoIds: new FormControl(acuerdo?.puntos.map((p) => p.puntoId) ?? [], {
      nonNullable: true,
      validators: alMenosUno,
    }),
  });
}

/**
 * Mantiene coherentes los campos que dependen de otros (deshabilitado no se valida):
 * - Diferido u Observado deshabilitan y limpian votación, detalle y ruta.
 * - "Crear nueva sesión" cambia el selector de sesión por los datos de la sesión nueva.
 * @param form Formulario de acuerdo.
 * @returns Flujo que aplica los cambios; hay que suscribirse y cerrarlo con el componente.
 */
export function vincularAcuerdoCpsn(form: AcuerdoCpsnForm): Observable<unknown> {
  const c = form.controls;
  return new Observable<unknown>((suscriptor) => {
    const porSentido = c.sentido.valueChanges
      .pipe(startWith(c.sentido.value))
      .subscribe((sentido) => {
        const sinVoto = SENTIDOS_SIN_VOTO.includes(sentido);
        for (const control of [c.votacion, c.detalleVoto, c.rutaCodigo]) {
          if (sinVoto) {
            control.reset(control === c.detalleVoto ? '' : null, { emitEvent: false });
            control.disable({ emitEvent: false });
          } else {
            control.enable({ emitEvent: false });
          }
        }
        suscriptor.next(sentido);
      });

    const porSesion = c.nuevaSesion.valueChanges
      .pipe(startWith(c.nuevaSesion.value))
      .subscribe((nueva) => {
        if (nueva) {
          c.sesionId.disable({ emitEvent: false });
          c.sesion.enable({ emitEvent: false });
          c.nroOrden.setValue(1);
        } else {
          c.sesionId.enable({ emitEvent: false });
          c.sesion.disable({ emitEvent: false });
        }
        suscriptor.next(nueva);
      });

    return () => {
      porSentido.unsubscribe();
      porSesion.unsubscribe();
    };
  });
}

/**
 * Número de orden que se sugiere para el próximo acuerdo de una sesión.
 * @param sesion Sesión elegida, o `null` si es nueva.
 * @returns El mayor `nroOrden` de la sesión más uno; 1 si no tiene acuerdos.
 */
export function ordenSugerido(sesion: Pick<SesionCpsn, 'acuerdos'> | null): number {
  return Math.max(0, ...(sesion?.acuerdos.map((a) => a.nroOrden) ?? [])) + 1;
}

const UNIDADES = [
  '',
  'Primero',
  'Segundo',
  'Tercero',
  'Cuarto',
  'Quinto',
  'Sexto',
  'Séptimo',
  'Octavo',
  'Noveno',
];
const DECENAS = [
  '',
  'Décimo',
  'Vigésimo',
  'Trigésimo',
  'Cuadragésimo',
  'Quincuagésimo',
  'Sexagésimo',
  'Septuagésimo',
  'Octogésimo',
  'Nonagésimo',
];

/**
 * Texto del orden de un acuerdo, como en las actas.
 * @param nroOrden Número de orden (1 a 99).
 * @returns P. ej. "Acuerdo Cuarto" o "Acuerdo Décimo Primero"; fuera de rango, "Acuerdo N° 120".
 */
export function ordenTexto(nroOrden: number): string {
  if (!Number.isInteger(nroOrden) || nroOrden < 1 || nroOrden > 99) {
    return `Acuerdo N° ${nroOrden}`;
  }
  const palabras = [DECENAS[Math.floor(nroOrden / 10)], UNIDADES[nroOrden % 10]].filter(Boolean);
  return `Acuerdo ${palabras.join(' ')}`;
}

/**
 * Agrupa los puntos por documento, en el orden en que llegan.
 * @param puntos Puntos seleccionables.
 * @returns Un grupo por documento.
 */
export function agruparPorDocumento(puntos: readonly PuntoPendiente[]): GrupoPuntos[] {
  const grupos = new Map<number, GrupoPuntos>();
  for (const punto of puntos) {
    let grupo = grupos.get(punto.documentoId);
    if (!grupo) {
      grupo = { documentoId: punto.documentoId, documentoNumero: punto.documentoNumero, puntos: [] };
      grupos.set(punto.documentoId, grupo);
    }
    grupo.puntos.push(punto);
  }
  return [...grupos.values()];
}

/**
 * Puntos que ofrece el selector: los pendientes y, al editar, los que ya resuelve el acuerdo
 * (esos ya no salen como pendientes).
 * @param pendientes Respuesta de `GET /puntos/pendientes-cpsn`.
 * @param acuerdo Acuerdo editado, o `null`.
 * @returns Puntos sin repetir.
 */
export function puntosSeleccionables(
  pendientes: readonly PuntoPendiente[],
  acuerdo: AcuerdoCpsn | null
): PuntoPendiente[] {
  const propios = acuerdo?.puntos ?? [];
  const ids = new Set(propios.map((p) => p.puntoId));
  return [...propios, ...pendientes.filter((p) => !ids.has(p.puntoId))];
}

/**
 * Arma el cuerpo del acuerdo a partir del formulario.
 * @param form Formulario válido.
 * @param original Acuerdo editado (aporta `modificadoEn`), o `null` al crear.
 * @returns Solicitud; votación, detalle y ruta en `null` si el sentido no los lleva.
 */
export function armarSolicitudAcuerdo(
  form: AcuerdoCpsnForm,
  original: AcuerdoCpsn | null
): AcuerdoCpsnRequest {
  const v = form.getRawValue();
  const sinVoto = SENTIDOS_SIN_VOTO.includes(v.sentido);
  return {
    nroOrden: v.nroOrden,
    ordenTexto: ordenTexto(v.nroOrden),
    sentido: v.sentido,
    votacion: sinVoto ? null : v.votacion,
    detalleVoto: sinVoto ? null : v.detalleVoto.trim() || null,
    rutaCodigo: sinVoto ? null : v.rutaCodigo,
    texto: v.texto.trim(),
    puntoIds: [...v.puntoIds],
    modificadoEn: original?.modificadoEn ?? undefined,
  };
}

/**
 * Arma el cuerpo de `POST /acuerdos-cpsn/con-sesion-nueva`.
 * @param form Formulario válido con "Crear nueva sesión" marcado.
 * @returns Solicitud con la sesión y el acuerdo.
 */
export function armarSolicitudConSesionNueva(form: AcuerdoCpsnForm): AcuerdoConSesionNuevaRequest {
  const sesion = form.controls.sesion.getRawValue();
  if (!sesion.fecha) {
    throw new Error('El formulario no es válido: falta la fecha de la sesión.');
  }
  return {
    sesion: {
      periodo: sesion.periodo,
      correlativo: sesion.correlativo.trim().padStart(3, '0'),
      fecha: fechaIso(sesion.fecha),
      tipo: sesion.tipo,
    },
    acuerdo: armarSolicitudAcuerdo(form, null),
  };
}

/**
 * Exige al menos un elemento en un control de lista.
 * @param control Control cuyo valor es un arreglo.
 * @returns `{ required: true }` si está vacío.
 */
export function alMenosUno(control: AbstractControl): ValidationErrors | null {
  const valor: unknown = control.value;
  return Array.isArray(valor) && valor.length > 0 ? null : { required: true };
}

/**
 * Rechaza textos formados solo por espacios (`Validators.required` los acepta).
 * @param control Control de texto.
 * @returns `{ required: true }` si solo tiene espacios.
 */
export function sinSoloEspacios(control: AbstractControl): ValidationErrors | null {
  const valor: unknown = control.value;
  return typeof valor === 'string' && valor !== '' && valor.trim() === ''
    ? { required: true }
    : null;
}
