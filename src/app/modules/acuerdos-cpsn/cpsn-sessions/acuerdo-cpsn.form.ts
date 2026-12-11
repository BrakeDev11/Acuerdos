import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Observable, startWith } from 'rxjs';
import {
  AgreementWithNewSessionRequest,
  CpsnAgreement,
  CpsnAgreementRequest,
} from '@/app/core/models/acuerdo.model';
import { TracePoint } from '@/app/core/models/seguimiento.model';
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';
import { fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { PATRON_CORRELATIVO } from './sesion-cpsn.form';

/** Sentidos que no llevan votación ni ruta: el punto sigue pendiente de la CPSN. */
export const SENTIDOS_SIN_VOTO: readonly string[] = ['DEFERRED', 'OBSERVED'];

/** Límites de texto del formulario (el backend vuelve a validarlos). */
export const LIMITES_ACUERDO = { detalleVoto: 300, texto: 4000 } as const;

/** Punto que se puede marcar en un acuerdo (pendiente o ya resuelto por el acuerdo editado). */
export type PuntoSeleccionable = Pick<
  TracePoint,
  'pointId' | 'documentId' | 'documentNumber' | 'pointLabel' | 'topic' | 'description'
>;

/** Datos de la sesión nueva; los controles se llaman como en `CpsnSessionRequestDto`. */
export type SesionNuevaForm = FormGroup<{
  period: FormControl<number>;
  sequence: FormControl<string>;
  sessionDate: FormControl<Date | null>;
  sessionType: FormControl<string>;
}>;

/** Formulario del acuerdo; los controles se llaman como en `CpsnAgreementRequestDto`. */
export type AcuerdoCpsnForm = FormGroup<{
  /** `true` para crear la sesión junto con el acuerdo. */
  nuevaSesion: FormControl<boolean>;
  sessionId: FormControl<string | null>;
  session: SesionNuevaForm;
  order: FormControl<number>;
  outcome: FormControl<string>;
  vote: FormControl<string | null>;
  voteDetail: FormControl<string>;
  routeCode: FormControl<string | null>;
  text: FormControl<string>;
  pointIds: FormControl<string[]>;
}>;

/** Puntos pendientes de un mismo documento DSN, para el selector agrupado. */
export type GrupoPuntos = {
  documentId: string;
  documentNumber: string;
  puntos: PuntoSeleccionable[];
};

/**
 * Crea el formulario de acuerdo, vacío o con un acuerdo existente.
 * @param acuerdo Acuerdo a editar, o `null` para registrar uno nuevo.
 * @param sesion Sesión preseleccionada (aporta el orden sugerido), o `null`.
 * @param hoy Fecha por defecto de una sesión nueva (se inyecta en las pruebas).
 * @returns Formulario tipado; usar `vincularAcuerdoCpsn` para habilitar y deshabilitar campos.
 */
export function crearAcuerdoCpsnForm(
  acuerdo: CpsnAgreement | null,
  sesion: CpsnSession | null,
  hoy: Date = new Date()
): AcuerdoCpsnForm {
  const requerido = <T>(valor: T) => new FormControl<T>(valor, Validators.required);

  return new FormGroup({
    nuevaSesion: new FormControl(false, { nonNullable: true }),
    sessionId: requerido<string | null>(acuerdo?.sessionId ?? sesion?.id ?? null),
    session: new FormGroup({
      period: new FormControl(hoy.getFullYear(), {
        nonNullable: true,
        validators: [Validators.required, Validators.min(2000), Validators.max(2100)],
      }),
      sequence: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(PATRON_CORRELATIVO)],
      }),
      sessionDate: requerido<Date | null>(
        new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
      ),
      sessionType: new FormControl('ORDINARY', {
        nonNullable: true,
        validators: Validators.required,
      }),
    }),
    order: new FormControl(acuerdo?.order ?? ordenSugerido(sesion), {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(99)],
    }),
    outcome: new FormControl(acuerdo?.outcome ?? '', {
      nonNullable: true,
      validators: Validators.required,
    }),
    vote: requerido<string | null>(acuerdo?.vote ?? null),
    voteDetail: new FormControl(acuerdo?.voteDetail ?? '', {
      nonNullable: true,
      validators: Validators.maxLength(LIMITES_ACUERDO.detalleVoto),
    }),
    routeCode: requerido<string | null>(acuerdo?.routeCode ?? null),
    text: new FormControl(acuerdo?.text ?? '', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.maxLength(LIMITES_ACUERDO.texto),
        sinSoloEspacios,
      ],
    }),
    pointIds: new FormControl(acuerdo?.points.map((p) => p.pointId) ?? [], {
      nonNullable: true,
      validators: alMenosUno,
    }),
  });
}

/**
 * Mantiene coherentes los campos que dependen de otros (deshabilitado no se valida):
 * - Diferido u Observado deshabilitan y limpian votación, detalle y ruta.
 * - "Registrar nueva sesión CPSN" cambia el selector de sesión por los datos de la sesión nueva.
 * @param form Formulario de acuerdo.
 * @returns Flujo que aplica los cambios; hay que suscribirse y cerrarlo con el componente.
 */
export function vincularAcuerdoCpsn(form: AcuerdoCpsnForm): Observable<unknown> {
  const c = form.controls;
  return new Observable<unknown>((suscriptor) => {
    const porSentido = c.outcome.valueChanges
      .pipe(startWith(c.outcome.value))
      .subscribe((sentido) => {
        const sinVoto = SENTIDOS_SIN_VOTO.includes(sentido);
        for (const control of [c.vote, c.voteDetail, c.routeCode]) {
          if (sinVoto) {
            control.reset(control === c.voteDetail ? '' : null, { emitEvent: false });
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
          c.sessionId.disable({ emitEvent: false });
          c.session.enable({ emitEvent: false });
          c.order.setValue(1);
        } else {
          c.sessionId.enable({ emitEvent: false });
          c.session.disable({ emitEvent: false });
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
 * @returns El mayor `order` de la sesión más uno; 1 si no tiene acuerdos.
 */
export function ordenSugerido(sesion: { agreements: readonly { order: number }[] } | null): number {
  return Math.max(0, ...(sesion?.agreements.map((a) => a.order) ?? [])) + 1;
}

/** Ordinales del 1 al 15, con la forma del prototipo y de la RAE (BR-SSA-CPS-004). */
const ORDINALES = [
  'Primero',
  'Segundo',
  'Tercero',
  'Cuarto',
  'Quinto',
  'Sexto',
  'Séptimo',
  'Octavo',
  'Noveno',
  'Décimo',
  'Undécimo',
  'Duodécimo',
  'Decimotercero',
  'Decimocuarto',
  'Decimoquinto',
];

/**
 * Texto del orden de un acuerdo (BR-SSA-CPS-004): de "Acuerdo Primero" a "Acuerdo
 * Decimoquinto"; desde el 16, "Acuerdo N° 16".
 * @param nroOrden Número de orden.
 * @returns P. ej. "Acuerdo Cuarto", "Acuerdo Undécimo" o "Acuerdo N° 16".
 */
export function ordenTexto(nroOrden: number): string {
  const ordinal = Number.isInteger(nroOrden) ? ORDINALES[nroOrden - 1] : undefined;
  return ordinal ? `Acuerdo ${ordinal}` : `Acuerdo N° ${nroOrden}`;
}

/**
 * Agrupa los puntos por documento, en el orden en que llegan.
 * @param puntos Puntos seleccionables.
 * @returns Un grupo por documento.
 */
export function agruparPorDocumento(puntos: readonly PuntoSeleccionable[]): GrupoPuntos[] {
  const grupos = new Map<string, GrupoPuntos>();
  for (const punto of puntos) {
    let grupo = grupos.get(punto.documentId);
    if (!grupo) {
      grupo = { documentId: punto.documentId, documentNumber: punto.documentNumber, puntos: [] };
      grupos.set(punto.documentId, grupo);
    }
    grupo.puntos.push(punto);
  }
  return [...grupos.values()];
}

/**
 * Puntos que ofrece el selector: los pendientes y, al editar, los que ya resuelve el acuerdo
 * (esos ya no salen como pendientes).
 * @param pendientes Respuesta de `GET /points/pending-cpsn`.
 * @param acuerdo Acuerdo editado, o `null`.
 * @returns Puntos sin repetir.
 */
export function puntosSeleccionables(
  pendientes: readonly PuntoSeleccionable[],
  acuerdo: { points: readonly PuntoSeleccionable[] } | null
): PuntoSeleccionable[] {
  const propios = acuerdo?.points ?? [];
  const ids = new Set(propios.map((p) => p.pointId));
  return [...propios, ...pendientes.filter((p) => !ids.has(p.pointId))];
}

/**
 * Arma el cuerpo del acuerdo a partir del formulario.
 * @param form Formulario válido.
 * @param original Acuerdo editado (aporta `updatedAt`), o `null` al crear.
 * @returns Solicitud; votación, detalle y ruta en `null` si el sentido no los lleva.
 */
export function armarSolicitudAcuerdo(
  form: AcuerdoCpsnForm,
  original: CpsnAgreement | null
): CpsnAgreementRequest {
  const v = form.getRawValue();
  const sinVoto = SENTIDOS_SIN_VOTO.includes(v.outcome);
  return {
    order: v.order,
    orderText: ordenTexto(v.order),
    outcome: v.outcome,
    vote: sinVoto ? null : v.vote,
    voteDetail: sinVoto ? null : v.voteDetail.trim() || null,
    routeCode: sinVoto ? null : v.routeCode,
    text: v.text.trim(),
    pointIds: [...v.pointIds],
    updatedAt: original?.updatedAt ?? null,
  };
}

/**
 * Arma el cuerpo de `POST /cpsn-agreements/with-new-session`.
 * @param form Formulario válido con "Registrar nueva sesión CPSN" marcado.
 * @returns Solicitud con la sesión y el acuerdo.
 */
export function armarSolicitudConSesionNueva(
  form: AcuerdoCpsnForm
): AgreementWithNewSessionRequest {
  const sesion = form.controls.session.getRawValue();
  if (!sesion.sessionDate) {
    throw new Error('El formulario no es válido: falta la fecha de la sesión.');
  }
  return {
    session: {
      period: sesion.period,
      sequence: sesion.sequence.trim().padStart(3, '0'),
      sessionDate: fechaIso(sesion.sessionDate),
      sessionType: sesion.sessionType,
      minutesSigned: false,
      minutesSignedDate: null,
      minutesReceived: false,
      minutesReceivedDate: null,
      minutesFileId: null,
      updatedAt: null,
    },
    agreement: armarSolicitudAcuerdo(form, null),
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
