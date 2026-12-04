import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ArchivosService } from '@/app/core/archivos/archivos.service';
import { mensajeDeError } from '@/app/core/http/api-error';

/** Datos del visor de PDF. */
export type PdfViewerData = {
  archivoId: number;
  titulo: string;
};

type EstadoVisor =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; url: string; urlSegura: SafeResourceUrl }
  | { tipo: 'error'; mensaje: string };

/**
 * Visor de PDF. Descarga el archivo como blob con el token (el endpoint no puede usarse
 * directo en un iframe) y libera la URL temporal al cerrar.
 */
@Component({
  selector: 'jnj-pdf-viewer-dialog',
  imports: [
    MatButton,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
    MatIcon,
    MatIconButton,
    MatProgressSpinner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="jnj-dialogo-titulo flex items-center gap-2">
      <h2
        mat-dialog-title
        class="min-w-0 flex-auto truncate"
      >
        {{ data.titulo }}
      </h2>
      <button
        matIconButton
        type="button"
        class="jnj-dialogo-cerrar"
        aria-label="Cerrar visor"
        mat-dialog-close
      >
        <mat-icon svgIcon="x" />
      </button>
    </div>

    <mat-dialog-content class="jnj-visor-pdf">
      @switch (estado().tipo) {
        @case ('cargando') {
          <div class="flex h-full items-center justify-center">
            <mat-progress-spinner
              mode="indeterminate"
              diameter="40"
              aria-label="Cargando PDF"
            />
          </div>
        }
        @case ('error') {
          <div
            class="flex h-full flex-col items-center justify-center gap-2 text-center text-white"
          >
            <mat-icon
              class="size-10"
              svgIcon="file-x"
            />
            <p>{{ mensajeError() }}</p>
          </div>
        }
        @case ('listo') {
          <iframe
            class="size-full border-0"
            [title]="data.titulo"
            [src]="urlSegura()"
          ></iframe>
        }
      }
    </mat-dialog-content>

    <mat-dialog-actions
      align="end"
      class="jnj-dialogo-acciones"
    >
      <button
        matButton="outlined"
        type="button"
        [disabled]="estado().tipo !== 'listo'"
        (click)="abrirEnPestana()"
      >
        <mat-icon svgIcon="external-link" />
        Abrir en pestaña nueva
      </button>
      <button
        matButton="filled"
        type="button"
        mat-dialog-close
      >
        Cerrar
      </button>
    </mat-dialog-actions>
  `,
})
export class PdfViewerDialogComponent implements OnInit {
  protected readonly data = inject<PdfViewerData>(MAT_DIALOG_DATA);
  private readonly archivos = inject(ArchivosService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly estado = signal<EstadoVisor>({ tipo: 'cargando' });

  ngOnInit(): void {
    this.archivos
      .contenido(this.data.archivoId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          // Se fuerza el tipo para que el navegador use su visor aunque el servidor no lo envíe.
          const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
          this.destroyRef.onDestroy(() => URL.revokeObjectURL(url));
          // La URL es un blob: creado aquí a partir de la respuesta de la API propia.
          this.estado.set({
            tipo: 'listo',
            url,
            urlSegura: this.sanitizer.bypassSecurityTrustResourceUrl(url),
          });
        },
        error: (error: unknown) => {
          this.estado.set({
            tipo: 'error',
            mensaje: mensajeDeError(error, 'No se pudo abrir el PDF.'),
          });
        },
      });
  }

  protected urlSegura(): SafeResourceUrl | null {
    const estado = this.estado();
    return estado.tipo === 'listo' ? estado.urlSegura : null;
  }

  protected mensajeError(): string {
    const estado = this.estado();
    return estado.tipo === 'error' ? estado.mensaje : '';
  }

  protected abrirEnPestana(): void {
    const estado = this.estado();
    if (estado.tipo === 'listo') {
      window.open(estado.url, '_blank', 'noopener');
    }
  }
}
