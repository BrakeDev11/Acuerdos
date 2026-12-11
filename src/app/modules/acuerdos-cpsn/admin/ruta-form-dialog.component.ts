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
import { Route } from '@/app/core/models/catalogos.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AdminService } from '../data-access/admin.service';
import { armarSolicitudRuta, crearRutaForm, LIMITES_CATALOGO } from './catalogo.form';

/** Datos del diálogo: la ruta a editar (o `null`) y el orden sugerido para una nueva. */
export type RutaFormDialogData = {
  ruta: Route | null;
  orden: number;
};

/**
 * Registro y edición de una ruta o destino de la CPSN (solo ADMIN). Sus indicadores definen el
 * flujo del punto: si se remite a SG, si pasa al Pleno y si requiere ejecución.
 */
@Component({
  selector: 'jnj-ruta-form-dialog',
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
      {{ data.ruta ? 'Editar Ruta / Destino' : 'Registrar Ruta / Destino' }}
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

        <div class="mt-2 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[1fr_8rem]">
          <mat-form-field>
            <mat-label>Código</mat-label>
            <input
              matInput
              formControlName="code"
              autocomplete="off"
              class="uppercase"
              placeholder="PLENARY_VOTE"
              [maxlength]="limites.codigoRuta"
            />
            <mat-hint>
              {{ data.ruta ? 'El código no se puede cambiar.' : 'Mayúsculas y guion bajo.' }}
            </mat-hint>
            <mat-error>Usa mayúsculas, dígitos y guion bajo (empieza con letra).</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Orden</mat-label>
            <input
              matInput
              type="number"
              min="1"
              formControlName="order"
            />
            <mat-error>Mayor que 0.</mat-error>
          </mat-form-field>
        </div>

        <mat-form-field>
          <mat-label>Etiqueta</mat-label>
          <input
            matInput
            formControlName="label"
            autocomplete="off"
            placeholder="Al Pleno (Evaluación y votación)"
            [maxlength]="limites.etiquetaRuta"
          />
          <mat-error>Ingresa la etiqueta.</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Etiqueta corta</mat-label>
          <input
            matInput
            formControlName="shortLabel"
            autocomplete="off"
            placeholder="Pleno votación"
            [maxlength]="limites.etiquetaCortaRuta"
          />
          <mat-hint>Se usa en la matriz y en los filtros.</mat-hint>
          <mat-error>Ingresa la etiqueta corta.</mat-error>
        </mat-form-field>

        <fieldset class="jnj-recuadro-punto flex flex-col gap-1">
          <legend class="px-1 text-xs font-semibold text-slate-600">Flujo del punto</legend>
          <mat-checkbox formControlName="requiresReferral">Requiere remisión a SG</mat-checkbox>
          <mat-checkbox formControlName="requiresPlenary">Pasa al Pleno</mat-checkbox>
          <mat-checkbox formControlName="requiresExecution"
            >Requiere ejecución de la DSN</mat-checkbox
          >
        </fieldset>
        @if (data.ruta) {
          <p class="text-xs text-amber-700">
            Cambiar el flujo afecta el estado calculado de los puntos que ya usan esta ruta.
          </p>
        }

        <mat-checkbox formControlName="active">Activa</mat-checkbox>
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
          {{ data.ruta ? 'Guardar Cambios' : 'Registrar Ruta' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class RutaFormDialogComponent {
  protected readonly data = inject<RutaFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject<MatDialogRef<RutaFormDialogComponent, Route>>(MatDialogRef);
  private readonly admin = inject(AdminService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limites = LIMITES_CATALOGO;
  protected readonly form = crearRutaForm(this.data.ruta, this.data.orden);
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
   * Valida el formulario y registra o actualiza la ruta; si sale bien, cierra el diálogo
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
    const original = this.data.ruta;
    const solicitud = armarSolicitudRuta(this.form);
    const peticion = original
      ? this.admin.actualizarRuta(original.code, solicitud)
      : this.admin.crearRuta(solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (ruta) => {
        this.guardando.set(false);
        this.notifications.success(
          original ? `Ruta "${ruta.label}" actualizada.` : `Ruta "${ruta.label}" registrada.`
        );
        this.dialogRef.close(ruta);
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
  code: 'Código',
  label: 'Etiqueta',
  shortLabel: 'Etiqueta corta',
  requiresReferral: 'Requiere remisión a SG',
  requiresPlenary: 'Pasa al Pleno',
  requiresExecution: 'Requiere ejecución',
  order: 'Orden',
  active: 'Activa',
};
