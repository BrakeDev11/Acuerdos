import { inject, Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

type TipoAviso = 'exito' | 'error' | 'info';

const DURACION_MS: Readonly<Record<TipoAviso, number>> = {
  exito: 4000,
  info: 5000,
  error: 8000,
};

/** Avisos breves (toasts) de la aplicación, sobre `MatSnackBar`. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  /**
   * Muestra un aviso de operación exitosa.
   * @param mensaje Texto a mostrar.
   */
  success(mensaje: string): void {
    this.open(mensaje, 'exito');
  }

  /**
   * Muestra un aviso de error.
   * @param mensaje Texto a mostrar.
   */
  error(mensaje: string): void {
    this.open(mensaje, 'error');
  }

  /**
   * Muestra un aviso informativo.
   * @param mensaje Texto a mostrar.
   */
  info(mensaje: string): void {
    this.open(mensaje, 'info');
  }

  private open(mensaje: string, tipo: TipoAviso): void {
    this.snackBar.open(mensaje, 'Cerrar', {
      duration: DURACION_MS[tipo],
      panelClass: ['jnj-aviso', `jnj-aviso-${tipo}`],
      horizontalPosition: 'end',
      verticalPosition: 'top',
      politeness: tipo === 'error' ? 'assertive' : 'polite',
    });
  }
}
