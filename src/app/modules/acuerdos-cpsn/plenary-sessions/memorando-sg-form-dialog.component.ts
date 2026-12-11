import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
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
import { MatError, MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { filter, merge } from 'rxjs';
import { esApiError } from '@/app/core/http/api-error.util';
import { SgMemo } from '@/app/core/models/acuerdo.model';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { PlenarySession } from '@/app/core/models/sesion-pleno.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { SesionesPlenoService } from '../data-access/sesiones-pleno.service';
import {
  armarSolicitudMemorando,
  crearMemorandoSgForm,
  LIMITES_MEMORANDO,
} from './sesion-pleno.form';

/** Datos del diálogo: la sesión y el memorando a editar (o `null` para uno nuevo). */
export type MemorandoSgFormDialogData = {
  sesion: PlenarySession;
  memorando: SgMemo | null;
};

/** Registro y edición del memorando con el que SG comunica los acuerdos del Pleno. */
@Component({
  selector: 'jnj-memorando-sg-form-dialog',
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
    MatInput,
    MatLabel,
    MatProgressSpinner,
    MatSuffix,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.memorando ? 'Editar Memorando SG' : 'Registrar Memorando SG' }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-3">
        <p class="pt-2 text-[13px] text-slate-600">
          Sesión Plenaria: <strong>{{ data.sesion.fullNumber }}</strong>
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
            <mat-label>N.° de Memorando SG</mat-label>
            <input
              matInput
              formControlName="number"
              autocomplete="off"
              placeholder="MEMORANDO N° 002-2026-SG/JNJ"
              [maxlength]="limites.numero"
            />
            <mat-error>Ingresa el número del memorando.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Fecha</mat-label>
            <input
              matInput
              formControlName="memoDate"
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
        </div>

        <mat-form-field>
          <mat-label>Descripción (opcional)</mat-label>
          <textarea
            matInput
            formControlName="description"
            rows="2"
            [maxlength]="limites.descripcion"
          ></textarea>
        </mat-form-field>

        <jnj-file-pdf-input
          label="PDF del Memorando SG (opcional)"
          formControlName="file"
        />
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
          [disabled]="guardando()"
        >
          @if (guardando()) {
            <mat-progress-spinner
              mode="indeterminate"
              diameter="18"
              aria-label="Guardando"
            />
          }
          {{ data.memorando ? 'Guardar Cambios' : 'Registrar Memorando' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class MemorandoSgFormDialogComponent {
  protected readonly data = inject<MemorandoSgFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<MemorandoSgFormDialogComponent, SgMemo>>(MatDialogRef);
  private readonly sesiones = inject(SesionesPlenoService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly limites = LIMITES_MEMORANDO;
  protected readonly form = crearMemorandoSgForm(this.data.memorando, false, this.hoy);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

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
   * Valida el formulario y registra o actualiza el memorando a SG; si sale bien, cierra el diálogo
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

    const { sesion, memorando } = this.data;
    const solicitud = armarSolicitudMemorando(this.form, memorando, sesion.fullNumber);
    const peticion = memorando
      ? this.sesiones.actualizarMemorando(sesion.id, memorando.id, solicitud)
      : this.sesiones.crearMemorando(sesion.id, solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notifications.success(
          `${memorando ? 'Se actualizó' : 'Se registró'} el ${guardado.number}.`
        );
        this.dialogRef.close(guardado);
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
  number: 'N.° de Memorando SG',
  memoDate: 'Fecha',
  description: 'Descripción',
  fileId: 'PDF del memorando',
  updatedAt: 'Memorando',
};
