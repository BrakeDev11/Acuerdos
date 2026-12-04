import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { ArchivosService } from '@/app/core/archivos/archivos.service';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { mensajeDeError } from '@/app/core/http/api-error';
import { Archivo } from '@/app/core/models/archivo.model';
import { formatearTamano, validarPdf } from '../../utils/pdf-validation';
import { PdfViewerService } from '../pdf-viewer-dialog/pdf-viewer.service';

let siguienteId = 0;

/**
 * Campo de formulario para adjuntar un PDF (especificación §6.7).
 *
 * Valida el archivo en el cliente, lo sube a `POST /archivos` y su valor pasa a ser el
 * `Archivo` devuelto; el formulario envía luego su `id` (como `archivoId` o `{ id }`). Si el usuario
 * cancela el formulario no hay que borrar nada: el backend elimina los huérfanos a las 24 h.
 *
 * Uso: `&lt;jnj-file-pdf-input label="PDF del acta" formControlName="archivo" />`.
 */
@Component({
  selector: 'jnj-file-pdf-input',
  imports: [MatButton, MatIcon, MatIconButton, MatProgressBar, MatTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => FilePdfInputComponent),
      multi: true,
    },
  ],
  template: `
    <div class="flex flex-col gap-1.5">
      <span
        class="jnj-etiqueta-campo"
        [id]="idEtiqueta"
      >
        {{ label() }}
      </span>

      <input
        #selector
        type="file"
        class="hidden"
        accept="application/pdf,.pdf"
        [attr.aria-labelledby]="idEtiqueta"
        (change)="alElegir($event)"
      />

      @if (archivo(); as actual) {
        <div class="jnj-archivo-adjunto">
          <mat-icon
            class="jnj-archivo-icono size-5 shrink-0"
            svgIcon="file-text"
          />
          <div class="flex min-w-0 flex-auto flex-col">
            <span class="truncate font-medium">{{ actual.nombreOriginal }}</span>
            <span class="jnj-texto-secundario text-xs">{{ tamano(actual.tamanoBytes) }}</span>
          </div>
          <button
            matIconButton
            type="button"
            matTooltip="Ver PDF"
            aria-label="Ver PDF"
            (click)="ver(actual)"
          >
            <mat-icon svgIcon="eye" />
          </button>
          @if (!deshabilitado()) {
            <button
              matIconButton
              type="button"
              matTooltip="Reemplazar PDF"
              aria-label="Reemplazar PDF"
              (click)="selector.click()"
            >
              <mat-icon svgIcon="refresh-cw" />
            </button>
            <button
              matIconButton
              type="button"
              matTooltip="Quitar PDF"
              aria-label="Quitar PDF"
              (click)="quitar()"
            >
              <mat-icon svgIcon="trash-2" />
            </button>
          }
        </div>
      } @else if (progreso() !== null) {
        <div
          class="jnj-archivo-adjunto flex-col items-stretch"
          role="status"
        >
          <span class="text-sm">Subiendo PDF… {{ progreso() }} %</span>
          <mat-progress-bar
            mode="determinate"
            [value]="progreso()"
          />
        </div>
      } @else {
        <div>
          <button
            matButton="outlined"
            type="button"
            [disabled]="deshabilitado()"
            (click)="selector.click()"
          >
            <mat-icon svgIcon="upload" />
            Seleccionar PDF
          </button>
          <span class="jnj-texto-secundario ml-3 text-xs">Máximo {{ tamano(maxBytes) }}</span>
        </div>
      }

      @if (error(); as mensaje) {
        <span
          class="jnj-error-campo"
          role="alert"
        >
          {{ mensaje }}
        </span>
      }
    </div>
  `,
})
export class FilePdfInputComponent implements ControlValueAccessor {
  private readonly archivos = inject(ArchivosService);
  private readonly visor = inject(PdfViewerService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly maxBytes = inject(APP_CONFIG).maxPdfSizeBytes;

  /** Etiqueta visible del campo. */
  readonly label = input('Archivo PDF');

  protected readonly idEtiqueta = `jnj-file-pdf-${siguienteId++}`;
  protected readonly archivo = signal<Archivo | null>(null);
  protected readonly progreso = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly deshabilitado = signal(false);

  private onChange: (valor: Archivo | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(valor: Archivo | null): void {
    this.archivo.set(valor ?? null);
    this.error.set(null);
  }

  registerOnChange(fn: (valor: Archivo | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }

  protected async alElegir(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const elegido = entrada.files?.item(0) ?? null;
    // Se limpia para que volver a elegir el mismo archivo dispare "change".
    entrada.value = '';
    this.onTouched();
    if (!elegido) {
      return;
    }

    const invalido = await validarPdf(elegido, this.maxBytes);
    if (invalido) {
      this.error.set(invalido);
      return;
    }

    this.error.set(null);
    this.progreso.set(0);
    this.archivos
      .subir(elegido)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (subida) => {
          if (subida.estado === 'subiendo') {
            this.progreso.set(subida.progreso);
            return;
          }
          this.progreso.set(null);
          this.archivo.set(subida.archivo);
          this.onChange(subida.archivo);
        },
        error: (error: unknown) => {
          this.progreso.set(null);
          this.error.set(mensajeDeError(error, 'No se pudo subir el PDF.'));
        },
      });
  }

  protected quitar(): void {
    this.archivo.set(null);
    this.onChange(null);
    this.onTouched();
  }

  protected ver(archivo: Archivo): void {
    this.visor.abrir(archivo.id, archivo.nombreOriginal);
  }

  protected tamano(bytes: number): string {
    return formatearTamano(bytes);
  }
}
