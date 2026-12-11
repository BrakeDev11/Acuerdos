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
import { ArchivosService } from '@/app/core/files/archivos.service';
import { mensajeDeError } from '@/app/core/http/api-error.util';

/** Datos del visor de PDF. */
export type PdfViewerData = {
  archivoId: string;
  /** Documento al que pertenece el PDF (p. ej. "INFORME N° 004-2026-DSN/JNJ"). */
  referencia: string;
  /** Nombre del archivo; si no se conoce, se muestra solo la referencia. */
  nombreArchivo?: string | null;
};

/** Mensaje de CUS-SSA-SEG-002 y SEG-003 (E1) cuando el PDF no se puede recuperar. */
export const MENSAJE_PDF_NO_DISPONIBLE = 'No se pudo abrir el documento.';

type EstadoVisor =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; url: string; urlSegura: SafeResourceUrl }
  | { tipo: 'error'; mensaje: string };

/**
 * Vista previa de PDF (UI-SSA-016): nombre del archivo, documento al que pertenece y etiqueta
 * "Verificado" cuando el PDF se cargó. Descarga el archivo como blob con el token (el endpoint
 * no puede usarse directo en un iframe) y libera la URL temporal al cerrar.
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
  // El visor ocupa todo el alto del diálogo: título y pie fijos, el PDF en el resto.
  host: { class: 'flex h-full min-h-0 flex-col' },
  template: `
    <div class="jnj-dialogo-titulo flex shrink-0 items-center gap-2">
      <h2
        mat-dialog-title
        class="min-w-0 flex-auto truncate"
      >
        Vista Previa de Documento PDF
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

    <!-- Archivo, documento al que pertenece y estado de verificación -->
    <div class="jnj-visor-cabecera">
      <mat-icon
        class="size-7 shrink-0 text-red-600"
        svgIcon="file-text"
      />
      <div class="min-w-0 flex-auto">
        <p class="truncate text-[13px] font-bold">{{ data.nombreArchivo || data.referencia }}</p>
        @if (data.nombreArchivo) {
          <p class="jnj-texto-secundario truncate text-xs">{{ data.referencia }}</p>
        }
      </div>
      @if (estado().tipo === 'listo') {
        <span
          class="jnj-chip shrink-0 text-[11px]!"
          data-tono="VERDE"
          >Verificado</span
        >
      }
    </div>

    <!-- Material limita el contenido a 65vh y le da relleno: aquí se anulan para el visor. -->
    <mat-dialog-content class="jnj-visor-pdf flex max-h-none! min-h-0 flex-1 flex-col p-0!">
      @switch (estado().tipo) {
        @case ('cargando') {
          <div class="flex flex-1 items-center justify-center">
            <mat-progress-spinner
              mode="indeterminate"
              diameter="40"
              aria-label="Cargando PDF"
            />
          </div>
        }
        @case ('error') {
          <div
            class="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-white"
            role="alert"
          >
            <mat-icon
              class="size-10"
              svgIcon="file-x"
            />
            <p class="font-semibold">{{ mensajeNoDisponible }}</p>
            @if (mensajeError(); as detalle) {
              <p class="text-xs opacity-80">{{ detalle }}</p>
            }
          </div>
        }
        @case ('listo') {
          <iframe
            class="block w-full flex-1 border-0"
            [title]="data.nombreArchivo || data.referencia"
            [src]="urlSegura()"
          ></iframe>
        }
      }
    </mat-dialog-content>

    <mat-dialog-actions
      align="end"
      class="jnj-dialogo-acciones shrink-0"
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
        Cerrar Vista Previa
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
  protected readonly mensajeNoDisponible = MENSAJE_PDF_NO_DISPONIBLE;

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
          // El texto fijo es el del requerimiento; la causa del backend va debajo, si la hay.
          const causa = mensajeDeError(error, MENSAJE_PDF_NO_DISPONIBLE);
          this.estado.set({
            tipo: 'error',
            mensaje: causa === MENSAJE_PDF_NO_DISPONIBLE ? '' : causa,
          });
        },
      });
  }

  /** URL del PDF para el iframe, o `null` mientras carga o si falló. */
  protected urlSegura(): SafeResourceUrl | null {
    const estado = this.estado();
    return estado.tipo === 'listo' ? estado.urlSegura : null;
  }

  /** Mensaje del error de carga, o vacío si no hubo error. */
  protected mensajeError(): string {
    const estado = this.estado();
    return estado.tipo === 'error' ? estado.mensaje : '';
  }

  /** Abre el PDF cargado en una pestaña nueva, sin acceso a esta ventana (`noopener`). */
  protected abrirEnPestana(): void {
    const estado = this.estado();
    if (estado.tipo === 'listo') {
      window.open(estado.url, '_blank', 'noopener');
    }
  }
}
