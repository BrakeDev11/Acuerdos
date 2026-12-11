import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import {
  MatDatepicker,
  MatDatepickerInput,
  MatDatepickerToggle,
} from '@angular/material/datepicker';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect } from '@angular/material/select';
import { filter, merge } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError } from '@/app/core/http/api-error.util';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { Execution } from '@/app/core/models/ejecucion.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { EjecucionesService } from '../data-access/ejecuciones.service';
import { armarSolicitudEjecucion, crearEjecucionForm, LIMITES_EJECUCION } from './ejecucion.form';

/** Punto sobre el que se registra la acción (lo que se muestra en el recuadro superior). */
export type PuntoEjecucion = {
  pointId: string;
  documentNumber: string;
  pointLabel: string;
  description: string;
};

/** Datos del diálogo: el punto y la ejecución a editar (o `null` para registrar una nueva). */
export type EjecucionFormDialogData = {
  punto: PuntoEjecucion;
  ejecucion: Execution | null;
};

/**
 * Registro y edición de una acción de ejecución de la DSN sobre un punto (especificación
 * §6.3, "Ejecución"). Un punto puede tener varias acciones, cada una con su estado.
 */
@Component({
  selector: 'jnj-ejecucion-form-dialog',
  imports: [
    FilePdfInputComponent,
    MatButton,
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatDialogActions,
    MatDialogContent,
    MatDialogTitle,
    MatError,
    MatFormField,
    MatHint,
    MatInput,
    MatLabel,
    MatOption,
    MatProgressSpinner,
    MatSelect,
    MatSuffix,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{
        data.ejecucion
          ? 'Editar Registro de Ejecución'
          : 'Registrar Avance / Implementación de Acuerdo'
      }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-3">
        <p class="jnj-recuadro-punto mt-2">
          <strong>{{ data.punto.documentNumber }}</strong> ({{ data.punto.pointLabel }}):
          {{ data.punto.description }}
        </p>

        @if (erroresServidor().length) {
          <div
            class="jnj-alerta-formulario"
            role="alert"
          >
            <span class="font-semibold">Revisa estos datos:</span>
            <ul class="list-disc pl-5">
              @for (error of erroresServidor(); track error.field) {
                <li>{{ nombreCampo(error.field) }}: {{ error.message }}</li>
              }
            </ul>
          </div>
        }

        <div class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <mat-form-field>
            <mat-label>Fecha de acción</mat-label>
            <input
              matInput
              formControlName="executionDate"
              placeholder="dd/mm/aaaa"
              [matDatepicker]="selectorFecha"
              [max]="hoy"
            />
            <mat-datepicker-toggle
              matIconSuffix
              [for]="selectorFecha"
            />
            <mat-datepicker #selectorFecha />
            <mat-error>Ingresa una fecha válida, no posterior a hoy.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Estado de ejecución</mat-label>
            <mat-select formControlName="status">
              @for (estado of estados(); track estado.code) {
                <mat-option [value]="estado.code">{{ estado.label }}</mat-option>
              }
            </mat-select>
            <mat-error>Elige el estado.</mat-error>
          </mat-form-field>
        </div>

        <mat-form-field>
          <mat-label>Documento emitido por la DSN (opcional)</mat-label>
          <input
            matInput
            formControlName="issuedDocument"
            autocomplete="off"
            placeholder="OFICIO N° 002-2026-DSN/JNJ"
            [maxlength]="limites.documentoEmitido"
          />
          <mat-hint>Déjelo vacío si fue una acción directa.</mat-hint>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Descripción (opcional)</mat-label>
          <input
            matInput
            formControlName="description"
            autocomplete="off"
            [maxlength]="limites.descripcion"
          />
        </mat-form-field>

        <mat-form-field>
          <mat-label>Acción realizada</mat-label>
          <textarea
            matInput
            formControlName="actionTaken"
            rows="3"
            placeholder="Se realizó la reapertura de ficha de inscripción o se remitió comunicado para su publicación…"
            [maxlength]="limites.accionRealizada"
          ></textarea>
          <mat-error>Describe la acción realizada.</mat-error>
        </mat-form-field>

        <div class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <jnj-file-pdf-input
            label="PDF del documento emitido (Oficio / Memo)"
            formControlName="issuedFile"
          />
          <jnj-file-pdf-input
            label="PDF de sustento / comunicado"
            formControlName="supportFile"
          />
        </div>
      </mat-dialog-content>

      <mat-dialog-actions
        align="end"
        class="jnj-dialogo-acciones"
      >
        <button
          matButton="outlined"
          type="button"
          [disabled]="guardando()"
          (click)="cancelar()"
        >
          Cancelar
        </button>
        <button
          matButton="filled"
          type="submit"
          class="jnj-boton-verde"
          [disabled]="guardando()"
        >
          @if (guardando()) {
            <mat-progress-spinner
              mode="indeterminate"
              diameter="18"
              aria-label="Guardando"
            />
          }
          {{ data.ejecucion ? 'Guardar Cambios' : 'Guardar Ejecución' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class EjecucionFormDialogComponent {
  protected readonly data = inject<EjecucionFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<EjecucionFormDialogComponent, Execution>>(MatDialogRef);
  private readonly ejecuciones = inject(EjecucionesService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly limites = LIMITES_EJECUCION;
  protected readonly form = crearEjecucionForm(this.data.ejecucion, this.hoy);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);
  protected readonly estados = computed(() => this.catalogos.catalogos()?.executionStatuses ?? []);

  constructor() {
    this.dialogRef.disableClose = true;
    merge(
      this.dialogRef.backdropClick(),
      this.dialogRef.keydownEvents().pipe(filter((evento) => evento.key === 'Escape'))
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.cancelar());
  }

  /**
   * Nombre en español de un campo, para la lista de errores de validación que devuelve el backend.
   * @param campo Nombre del campo en el JSON de la API.
   */
  protected nombreCampo(campo: string): string {
    return NOMBRES_CAMPO[campo] ?? campo;
  }

  /** Cierra el diálogo; si hay cambios sin guardar pide confirmación. No hace nada mientras se guarda. */
  protected async cancelar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    const salir =
      !this.form.dirty ||
      (await this.confirm.confirmar({
        titulo: 'Descartar cambios',
        mensaje: 'Hay cambios sin guardar. ¿Deseas cerrar el formulario y descartarlos?',
        textoConfirmar: 'Descartar',
        tipo: 'peligro',
      }));
    if (salir) {
      this.dialogRef.close();
    }
  }

  /**
   * Valida el formulario y registra o actualiza la acción de ejecución; si sale bien, cierra el diálogo
   * devolviendo lo guardado. Los errores del backend se muestran dentro del diálogo.
   */
  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.notifications.info('Completa los campos marcados antes de guardar.');
      return;
    }

    const original = this.data.ejecucion;
    const solicitud = armarSolicitudEjecucion(this.form, original);
    const peticion = original
      ? this.ejecuciones.actualizar(original.id, solicitud)
      : this.ejecuciones.registrar(this.data.punto.pointId, solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ejecucion) => {
        this.guardando.set(false);
        const estado = this.catalogos.etiqueta('executionStatuses', ejecucion.status);
        this.notifications.success(
          original
            ? `Registro de ejecución actualizado (${estado}).`
            : `Ejecución registrada con estado "${estado}".`
        );
        this.dialogRef.close(ejecucion);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        if (esApiError(error)) {
          this.erroresServidor.set(error.errors);
        }
      },
    });
  }
}

const NOMBRES_CAMPO: Record<string, string> = {
  executionDate: 'Fecha de acción',
  status: 'Estado de ejecución',
  issuedDocument: 'Documento emitido',
  description: 'Descripción',
  actionTaken: 'Acción realizada',
  issuedFileId: 'PDF del documento emitido',
  supportFileId: 'PDF de sustento',
  updatedAt: 'Ejecución',
};
