import { ConfirmDialogData } from '@/app/shared/components/confirm-dialog/confirm-dialog.component';

/** Registros vinculados a una sesión que impiden eliminarla. */
export type Vinculo = {
  cantidad: number;
  /** Texto tras la cifra, p. ej. "acuerdo(s)". */
  texto: string;
};

/**
 * Motivo por el que una sesión no se puede enviar a la papelera. Nadie puede forzarlo, ni el
 * ADMIN; el backend vuelve a validarlo (409 `HAS_DEPENDENCIES`).
 * @param vinculos Registros activos de la sesión.
 * @returns Texto para el tooltip; vacío si se puede eliminar.
 */
export function motivoConVinculos(vinculos: readonly Vinculo[]): string {
  const presentes = vinculos.filter((v) => v.cantidad > 0);
  if (presentes.length === 0) {
    return '';
  }
  const detalle = presentes.map((v) => `${v.cantidad} ${v.texto}`).join(' y ');
  return `Tiene ${detalle}: elimínelos primero para poder enviarla a la papelera`;
}

/**
 * Confirmación previa a enviar una sesión a la papelera.
 * @param numero Número completo de la sesión.
 * @returns Datos para `ConfirmService`.
 */
export function confirmacionPapelera(numero: string): ConfirmDialogData {
  return {
    titulo: 'Enviar a la papelera',
    mensaje:
      `¿Enviar la sesión ${numero} a la papelera?` +
      '\n\nPodrá restaurarla después desde el botón "Papelera".',
    textoConfirmar: 'Enviar a la papelera',
    tipo: 'peligro',
  };
}
