import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { PlenaryAgreement } from '@/app/core/models/acuerdo.model';
import { PlenaryAgreementRequest, PlenarySession } from '@/app/core/models/sesion-pleno.model';
import {
  alMenosUno,
  ordenSugerido,
  ordenTexto,
  PuntoSeleccionable,
  sinSoloEspacios,
} from '../cpsn-sessions/acuerdo-cpsn.form';

/** Límite del texto del acuerdo (el backend vuelve a validarlo). */
export const LIMITE_TEXTO_PLENO = 4000;

/** Sentido y votación que van juntos: "Toma conocimiento" ⇒ "Solo conocimiento". */
export const SENTIDO_CONOCIMIENTO = 'ACKNOWLEDGED';
/** Única votación posible cuando el sentido es `SENTIDO_CONOCIMIENTO`. */
export const VOTACION_CONOCIMIENTO = 'ACKNOWLEDGEMENT_ONLY';

/** Formulario del acuerdo del Pleno; los controles se llaman como en `PlenaryAgreementRequestDto`. */
export type AcuerdoPlenoForm = FormGroup<{
  sessionId: FormControl<string | null>;
  order: FormControl<number>;
  outcome: FormControl<string>;
  vote: FormControl<string | null>;
  text: FormControl<string>;
  pointIds: FormControl<string[]>;
}>;

/**
 * Crea el formulario de acuerdo del Pleno, vacío o con un acuerdo existente.
 * @param acuerdo Acuerdo a editar, o `null` para registrar uno nuevo.
 * @param sesion Sesión preseleccionada (aporta el orden sugerido), o `null`.
 * @param puntoId Punto a marcar de inicio (p. ej. desde la trazabilidad), o `null`.
 * @returns Formulario tipado; usar `vincularAcuerdoPleno` para sincronizar la votación.
 */
export function crearAcuerdoPlenoForm(
  acuerdo: PlenaryAgreement | null,
  sesion: Pick<PlenarySession, 'id' | 'agreements'> | null,
  puntoId: string | null = null
): AcuerdoPlenoForm {
  const marcados = acuerdo?.points.map((p) => p.pointId) ?? (puntoId === null ? [] : [puntoId]);
  return new FormGroup({
    sessionId: new FormControl<string | null>(
      acuerdo?.sessionId ?? sesion?.id ?? null,
      Validators.required
    ),
    order: new FormControl(acuerdo?.order ?? ordenSugerido(sesion), {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(99)],
    }),
    outcome: new FormControl(acuerdo?.outcome ?? '', {
      nonNullable: true,
      validators: Validators.required,
    }),
    vote: new FormControl<string | null>(acuerdo?.vote ?? null, Validators.required),
    text: new FormControl(acuerdo?.text ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITE_TEXTO_PLENO), sinSoloEspacios],
    }),
    pointIds: new FormControl(marcados, { nonNullable: true, validators: alMenosUno }),
  });
}

/**
 * Al elegir "Toma conocimiento" propone la votación "Solo conocimiento", como el prototipo.
 * @param form Formulario de acuerdo del Pleno.
 * @returns Flujo que aplica el cambio; hay que suscribirse y cerrarlo con el componente.
 */
export function vincularAcuerdoPleno(form: AcuerdoPlenoForm): Observable<unknown> {
  const c = form.controls;
  return new Observable<unknown>((suscriptor) => {
    const sub = c.outcome.valueChanges.subscribe((sentido) => {
      if (sentido === SENTIDO_CONOCIMIENTO) {
        c.vote.setValue(VOTACION_CONOCIMIENTO);
      }
      suscriptor.next(sentido);
    });
    return () => sub.unsubscribe();
  });
}

/**
 * Puntos que ofrece el selector: los pendientes del Pleno y, al editar, los que ya resuelve el
 * acuerdo (esos ya no salen como pendientes).
 * @param pendientes Respuesta de `GET /points/pending-plenary`.
 * @param acuerdo Acuerdo editado, o `null`.
 * @returns Puntos sin repetir.
 */
export function puntosSeleccionablesPleno(
  pendientes: readonly PuntoSeleccionable[],
  acuerdo: PlenaryAgreement | null
): PuntoSeleccionable[] {
  const propios = acuerdo?.points ?? [];
  const ids = new Set(propios.map((p) => p.pointId));
  return [...propios, ...pendientes.filter((p) => !ids.has(p.pointId))];
}

/**
 * Arma el cuerpo de `POST /plenary-sessions/{id}/agreements` o `PUT /plenary-agreements/{id}`.
 * @param form Formulario válido.
 * @param original Acuerdo editado (aporta `updatedAt`), o `null` al crear.
 * @returns Solicitud con el texto del orden ("Acuerdo Primero").
 */
export function armarSolicitudAcuerdoPleno(
  form: AcuerdoPlenoForm,
  original: PlenaryAgreement | null
): PlenaryAgreementRequest {
  const v = form.getRawValue();
  if (!v.vote) {
    throw new Error('El formulario no es válido: falta la votación.');
  }
  return {
    order: v.order,
    orderText: ordenTexto(v.order),
    outcome: v.outcome,
    vote: v.vote,
    text: v.text.trim(),
    pointIds: [...v.pointIds],
    updatedAt: original?.updatedAt ?? null,
  };
}

/**
 * Textos de las advertencias que devuelve el backend al registrar un acuerdo del Pleno (no
 * bloquean). El contrato v1.3 las envía como cadenas en `warnings[]`; también se aceptan objetos
 * con `message`.
 * @param advertencias Valor de `warnings[]` de la respuesta.
 * @returns Solo los textos legibles.
 */
export function textosAdvertencia(advertencias: readonly unknown[] | null | undefined): string[] {
  return (advertencias ?? [])
    .map((item) => {
      if (typeof item === 'string') {
        return item;
      }
      if (item && typeof item === 'object') {
        const { message } = item as { message?: unknown };
        return typeof message === 'string' ? message : '';
      }
      return '';
    })
    .filter((texto) => texto.trim() !== '');
}
