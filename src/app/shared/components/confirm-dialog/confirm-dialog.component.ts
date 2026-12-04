import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';

/** Datos del diálogo de confirmación. */
export type ConfirmDialogData = {
  titulo: string;
  mensaje: string;
  /** Texto del botón de confirmación (por defecto "Aceptar"). */
  textoConfirmar?: string;
  /** `peligro` pinta el botón en rojo (eliminar, anular). */
  tipo?: 'normal' | 'peligro';
};

/** Diálogo de confirmación con la cabecera institucional (guía de estilos §6, modales). */
@Component({
  selector: 'jnj-confirm-dialog',
  imports: [MatButton, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.titulo }}
    </h2>
    <mat-dialog-content>
      <p class="pt-2 whitespace-pre-line">{{ data.mensaje }}</p>
    </mat-dialog-content>
    <mat-dialog-actions
      align="end"
      class="jnj-dialogo-acciones"
    >
      <button
        matButton="outlined"
        type="button"
        [mat-dialog-close]="false"
      >
        Cancelar
      </button>
      <button
        matButton="filled"
        type="button"
        cdkFocusInitial
        [class.jnj-boton-peligro]="data.tipo === 'peligro'"
        [mat-dialog-close]="true"
      >
        {{ data.textoConfirmar ?? 'Aceptar' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialogComponent {
  protected readonly data = inject<ConfirmDialogData>(MAT_DIALOG_DATA);
}
