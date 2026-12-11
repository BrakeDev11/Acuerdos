import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { filter, merge } from 'rxjs';
import { esApiError } from '@/app/core/http/api-error.util';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { Topic } from '@/app/core/models/catalogos.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AdminService } from '../data-access/admin.service';
import { armarSolicitudMateria, crearMateriaForm, LIMITES_CATALOGO } from './catalogo.form';

/** Datos del diálogo: la materia a editar (o `null`) y el orden sugerido para una nueva. */
export type MateriaFormDialogData = {
  materia: Topic | null;
  orden: number;
};

/** Registro y edición de una materia del catálogo (solo ADMIN). */
@Component({
  selector: 'jnj-materia-form-dialog',
  imports: [
    MatButton,
    MatCheckbox,
    MatDialogActions,
    MatDialogContent,
    MatDialogTitle,
    MatError,
    MatFormField,
    MatHint,
    MatInput,
    MatLabel,
    MatProgressSpinner,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.materia ? 'Editar Materia' : 'Registrar Materia' }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-3">
        @if (erroresServidor().length) {
          <div
            class="jnj-alerta-formulario mt-2"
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

        <mat-form-field class="mt-2">
          <mat-label>Nombre de la materia</mat-label>
          <input
            matInput
            formControlName="name"
            autocomplete="off"
            [maxlength]="limites.nombreMateria"
          />
          <mat-error>Ingresa el nombre.</mat-error>
        </mat-form-field>

        <mat-form-field class="w-40">
          <mat-label>Orden</mat-label>
          <input
            matInput
            type="number"
            min="1"
            formControlName="order"
          />
          <mat-hint>Posición en los selectores.</mat-hint>
          <mat-error>Ingresa un número mayor que 0.</mat-error>
        </mat-form-field>

        <mat-checkbox formControlName="active">Activa</mat-checkbox>
        <p class="text-xs text-slate-500">
          Una materia inactiva ya no se ofrece al registrar puntos, pero se sigue mostrando en los
          registros que la usan.
        </p>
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
          {{ data.materia ? 'Guardar Cambios' : 'Registrar Materia' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class MateriaFormDialogComponent {
  protected readonly data = inject<MateriaFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<MateriaFormDialogComponent, Topic>>(MatDialogRef);
  private readonly admin = inject(AdminService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limites = LIMITES_CATALOGO;
  protected readonly form = crearMateriaForm(this.data.materia, this.data.orden);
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
   * Valida el formulario y registra o actualiza la materia; si sale bien, cierra el diálogo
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
    const original = this.data.materia;
    const solicitud = armarSolicitudMateria(this.form);
    const peticion = original
      ? this.admin.actualizarMateria(original.id, solicitud)
      : this.admin.crearMateria(solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (materia) => {
        this.guardando.set(false);
        this.notifications.success(
          original
            ? `Materia "${materia.name}" actualizada.`
            : `Materia "${materia.name}" registrada.`
        );
        this.dialogRef.close(materia);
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
  name: 'Nombre',
  order: 'Orden',
  active: 'Activa',
};
