import { FormControl, FormGroup, Validators } from '@angular/forms';
import { RouteRequest, TopicRequest } from '@/app/core/models/admin.model';
import { Route, Topic } from '@/app/core/models/catalogos.model';

/** Longitudes máximas de los catálogos (por confirmar con las columnas del backend). */
export const LIMITES_CATALOGO = {
  nombreMateria: 150,
  codigoRuta: 40,
  etiquetaRuta: 150,
  etiquetaCortaRuta: 40,
} as const;

/** Código de ruta: mayúsculas, dígitos y guion bajo, como `PLENARY_VOTE`. */
export const PATRON_CODIGO_RUTA = /^[A-Z][A-Z0-9_]*$/;

/**
 * Orden sugerido para un elemento nuevo: el siguiente al mayor.
 * @param items Elementos del catálogo.
 * @returns Mayor orden + 1, o 1 si el catálogo está vacío.
 */
export function siguienteOrden(items: readonly { order: number }[]): number {
  return items.reduce((mayor, item) => Math.max(mayor, item.order), 0) + 1;
}

/**
 * Formulario de una materia. Los controles se llaman como los campos del JSON.
 * @param materia Materia a editar, o `null` para una nueva.
 * @param orden Orden sugerido para una materia nueva.
 * @returns Formulario tipado.
 */
export function crearMateriaForm(materia: Topic | null, orden: number) {
  return new FormGroup({
    name: new FormControl(materia?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITES_CATALOGO.nombreMateria)],
    }),
    order: new FormControl<number | null>(materia?.order ?? orden, [
      Validators.required,
      Validators.min(1),
    ]),
    active: new FormControl(materia?.active ?? true, { nonNullable: true }),
  });
}

/** Formulario de materia que crea `crearMateriaForm`. */
export type MateriaForm = ReturnType<typeof crearMateriaForm>;

/**
 * Cuerpo de la petición de una materia.
 * @param form Formulario válido.
 * @returns Solicitud con el nombre sin espacios sobrantes.
 */
export function armarSolicitudMateria(form: MateriaForm): TopicRequest {
  const valor = form.getRawValue();
  return {
    name: valor.name.trim().replace(/\s+/g, ' '),
    order: valor.order ?? 1,
    active: valor.active,
  };
}

/**
 * Formulario de una ruta o destino. El código solo se edita al crearla.
 * @param ruta Ruta a editar, o `null` para una nueva.
 * @param orden Orden sugerido para una ruta nueva.
 * @returns Formulario tipado.
 */
export function crearRutaForm(ruta: Route | null, orden: number) {
  return new FormGroup({
    code: new FormControl(
      { value: ruta?.code ?? '', disabled: ruta !== null },
      {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.maxLength(LIMITES_CATALOGO.codigoRuta),
          Validators.pattern(PATRON_CODIGO_RUTA),
        ],
      }
    ),
    label: new FormControl(ruta?.label ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITES_CATALOGO.etiquetaRuta)],
    }),
    shortLabel: new FormControl(ruta?.shortLabel ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITES_CATALOGO.etiquetaCortaRuta)],
    }),
    requiresReferral: new FormControl(ruta?.requiresReferral ?? false, { nonNullable: true }),
    requiresPlenary: new FormControl(ruta?.requiresPlenary ?? false, { nonNullable: true }),
    requiresExecution: new FormControl(ruta?.requiresExecution ?? false, { nonNullable: true }),
    order: new FormControl<number | null>(ruta?.order ?? orden, [
      Validators.required,
      Validators.min(1),
    ]),
    active: new FormControl(ruta?.active ?? true, { nonNullable: true }),
  });
}

/** Formulario de ruta que crea `crearRutaForm`. */
export type RutaForm = ReturnType<typeof crearRutaForm>;

/**
 * Cuerpo de la petición de una ruta.
 * @param form Formulario válido.
 * @returns Solicitud con el código en mayúsculas.
 */
export function armarSolicitudRuta(form: RutaForm): RouteRequest {
  const valor = form.getRawValue();
  return {
    code: valor.code.trim().toUpperCase(),
    label: valor.label.trim(),
    shortLabel: valor.shortLabel.trim(),
    requiresPlenary: valor.requiresPlenary,
    requiresExecution: valor.requiresExecution,
    requiresReferral: valor.requiresReferral,
    order: valor.order ?? 1,
    active: valor.active,
  };
}

/**
 * Solicitud que solo cambia el estado activo de una materia.
 * @param materia Materia actual.
 * @param activo Nuevo estado.
 * @returns Solicitud completa.
 */
export function cambiarActivoMateria(materia: Topic, activo: boolean): TopicRequest {
  return { name: materia.name, order: materia.order, active: activo };
}

/**
 * Solicitud que solo cambia el estado activo de una ruta.
 * @param ruta Ruta actual.
 * @param activo Nuevo estado.
 * @returns Solicitud completa.
 */
export function cambiarActivoRuta(ruta: Route, activo: boolean): RouteRequest {
  return {
    code: ruta.code,
    label: ruta.label,
    shortLabel: ruta.shortLabel,
    requiresPlenary: ruta.requiresPlenary,
    requiresExecution: ruta.requiresExecution,
    requiresReferral: ruta.requiresReferral,
    order: ruta.order,
    active: activo,
  };
}
