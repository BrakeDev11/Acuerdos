import { Route } from '@/app/core/models/catalogos.model';
import { Stage, TracePoint } from '@/app/core/models/seguimiento.model';

/** Color de una cápsula `.jnj-chip` (ver components.css). */
export type TonoChip = 'VERDE' | 'AMBAR' | 'ROJO' | 'GRIS' | 'AZUL' | 'TEAL';

/** Cápsula lista para pintar: color e icono Lucide opcional. */
export type Chip = { tono: TonoChip; icono: string | null };

/** Sentidos de la CPSN que no se votan: no llevan votación ni ruta. */
const SIN_VOTO: readonly string[] = ['DEFERRED', 'OBSERVED'];

/**
 * Indica si el sentido de la CPSN deja el punto sin decisión (diferido u observado).
 * @param sentido Código del catálogo `cpsnOutcomes`.
 * @returns `true` si no hubo votación.
 */
export function esSinVoto(sentido: string | null): boolean {
  return !!sentido && SIN_VOTO.includes(sentido);
}

/**
 * Cápsula del sentido de un acuerdo CPSN, con los colores del prototipo.
 * @param sentido Código del catálogo `cpsnOutcomes`.
 * @returns Verde con ✓ si se aprobó, ámbar con ↺ si se difirió u observó y gris con − si no.
 */
export function chipSentidoCpsn(sentido: string | null): Chip {
  if (sentido === 'APPROVED') {
    return { tono: 'VERDE', icono: 'check' };
  }
  return esSinVoto(sentido)
    ? { tono: 'AMBAR', icono: 'rotate-ccw' }
    : { tono: 'GRIS', icono: 'minus' };
}

/** Votación del Pleno que no se repite junto al sentido ("Toma conocimiento" ya la implica). */
export const VOTACION_SIN_MOSTRAR = 'ACKNOWLEDGEMENT_ONLY';

/**
 * Cápsula del sentido de un acuerdo del Pleno.
 * @param sentido Código del catálogo `plenaryOutcomes`.
 * @returns Verde si se aprobó, gris si solo tomó conocimiento y rojo en otro caso.
 */
export function chipSentidoPleno(sentido: string | null): Chip {
  switch (sentido) {
    case 'APPROVED':
      return { tono: 'VERDE', icono: 'check' };
    case 'ACKNOWLEDGED':
      return { tono: 'GRIS', icono: null };
    default:
      return { tono: 'ROJO', icono: 'minus' };
  }
}

/** Indicadores de una ruta que deciden su color (`RouteDto`). */
type RutaFlujo = Pick<Route, 'requiresPlenary' | 'requiresExecution'>;

/**
 * Color de la ruta o destino de la CPSN, según lo que exige la ruta en el catálogo (así no
 * depende de sus códigos, que el administrador puede crear).
 * @param ruta Ruta del catálogo, o `null`/`undefined` si no se conoce.
 * @returns Azul si pasa al Pleno y luego se ejecuta (votación), teal si va directo a ejecución
 * y gris para el resto (conocimiento o cierre).
 */
export function tonoRuta(ruta: RutaFlujo | null | undefined): TonoChip {
  if (!ruta) {
    return 'GRIS';
  }
  if (ruta.requiresPlenary && ruta.requiresExecution) {
    return 'AZUL';
  }
  return !ruta.requiresPlenary && ruta.requiresExecution ? 'TEAL' : 'GRIS';
}

/**
 * Etiqueta de punto sin el total, para los avisos de pendientes.
 * @param etiqueta P. ej. "Punto 3 de 3" o "Punto Único".
 * @returns P. ej. "Punto 3" o "Punto Único".
 */
export function puntoCorto(etiqueta: string): string {
  return etiqueta.replace(/\s+de\s+\d+$/i, '');
}

/** Etapas pendientes que el panel de trazabilidad ofrece registrar (solo R/A). */
export type AccionesTraza = {
  registrarCpsn: boolean;
  registrarRemision: boolean;
  registrarPleno: boolean;
  registrarEjecucion: boolean;
};

/**
 * Qué etapa pendiente se puede registrar desde el panel (especificación §6.3: la etapa
 * pendiente es clicable para R/A). Se basa en el estado que calcula el backend (§5.3).
 * @param estado Estado del punto según el resumen.
 * @param estado.stage Etapa del punto (catálogo `stages`).
 * @param estado.statusDetail Detalle del estado (catálogo `statusDetails`).
 * @returns Acciones habilitadas.
 */
export function accionesTraza(estado: { stage: string; statusDetail: string }): AccionesTraza {
  const etapa = estado.stage;
  return {
    registrarCpsn: etapa === 'PENDING_CPSN',
    registrarRemision: estado.statusDetail === 'PENDING_SG_REFERRAL',
    registrarPleno: etapa === 'PENDING_PLENARY' && estado.statusDetail !== 'PENDING_SG_REFERRAL',
    // Un punto puede tener varias acciones: se siguen registrando mientras se ejecuta.
    registrarEjecucion: etapa === 'PENDING_EXECUTION' || etapa === 'IMPLEMENTED',
  };
}

/** Lo que muestra la columna "Pleno JNJ" de la matriz. */
export type CeldaPleno =
  | { tipo: 'ESPERA_CPSN' }
  | { tipo: 'NO_PASA' }
  | { tipo: 'DECIDIDO'; chip: Chip }
  | { tipo: 'PENDIENTE'; remitido: boolean };

/** Campos de un punto que deciden la columna "Pleno JNJ". */
type PuntoPleno = Pick<
  TracePoint,
  | 'cpsnSessionNumber'
  | 'cpsnOutcome'
  | 'plenarySessionNumber'
  | 'plenaryOutcome'
  | 'sgReferralNumber'
  | 'stage'
>;

/**
 * Columna "Pleno JNJ" de la matriz, con la misma lógica del prototipo. Que el punto espere al
 * Pleno lo indica la etapa que calcula el backend (`PENDING_PLENARY`).
 * @param fila Punto de la matriz.
 * @returns En espera de la CPSN, no pasa a Pleno, decisión del Pleno o pendiente (con o sin oficio).
 */
export function celdaPleno(fila: PuntoPleno): CeldaPleno {
  if (!fila.cpsnSessionNumber || esSinVoto(fila.cpsnOutcome)) {
    return { tipo: 'ESPERA_CPSN' };
  }
  if (fila.plenarySessionNumber) {
    return { tipo: 'DECIDIDO', chip: chipSentidoPleno(fila.plenaryOutcome) };
  }
  if (fila.stage === ('PENDING_PLENARY' satisfies Stage)) {
    return { tipo: 'PENDIENTE', remitido: !!fila.sgReferralNumber };
  }
  return { tipo: 'NO_PASA' };
}
