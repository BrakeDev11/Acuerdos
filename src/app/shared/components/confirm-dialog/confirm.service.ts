import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

/** Abre el diálogo de confirmación y devuelve la decisión del usuario. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly dialog = inject(MatDialog);

  /**
   * Pide confirmación antes de una acción.
   * @param data Título, mensaje y tipo de botón.
   * @returns `true` solo si el usuario confirmó.
   */
  async confirmar(data: ConfirmDialogData): Promise<boolean> {
    const ref = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      { data, width: '28rem', maxWidth: '95vw', autoFocus: 'dialog', role: 'alertdialog' }
    );
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
