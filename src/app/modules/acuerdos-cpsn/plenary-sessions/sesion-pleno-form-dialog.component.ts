import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { PlenarySession } from '@/app/core/models/sesion-pleno.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { SesionesPlenoService } from '../data-access/sesiones-pleno.service';
import {
  armarSolicitudMemorando,
  armarSolicitudSesionPleno,
  crearMemorandoSgForm,
  crearSesionPlenoForm,
  LIMITES_MEMORANDO,
  memorandoIngresado,
  numeroSesionPleno,
} from './sesion-pleno.form';

/** Datos del diálogo: la sesión a editar, o `null` para registrar una nueva. */
export type SesionPlenoFormDialogData = {
  sesion: PlenarySession | null;
};

/**
 * Registro y edición de una sesión del Pleno con su acta (especificación §6.3). Al registrar se
 * puede ingresar el memorando SG en el mismo paso, como el prototipo; después los memorandos se
 * gestionan desde la tarjeta de la sesión.
 */
@Component({
  selector: 'jnj-sesion-pleno-form-dialog',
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
        data.sesion
          ? 'Editar Sesión ' + data.sesion.fullNumber
          : 'Registrar Sesión del Pleno de la JNJ'
      }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-4">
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

        <section class="grid grid-cols-1 gap-x-4 gap-y-3 pt-2 sm:grid-cols-2">
          <mat-form-field class="sm:col-span-2">
            <mat-label>Órgano</mat-label>
            <input
              matInput
              value="PLENO - Pleno de la Junta Nacional de Justicia (7 Miembros)"
              disabled
            />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Período institucional</mat-label>
            <input
              matInput
              type="number"
              formControlName="period"
              min="2000"
              max="2100"
            />
            <mat-error>Ingresa un año válido.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>N.° de sesión</mat-label>
            <input
              matInput
              formControlName="sequence"
              inputmode="numeric"
              autocomplete="off"
              maxlength="4"
              placeholder="011"
            />
            <span
              matTextSuffix
              class="jnj-texto-secundario whitespace-nowrap"
            >
              -{{ periodo() }}-P/JNJ
            </span>
            <mat-hint>Se registrará como {{ numero() }}</mat-hint>
            <mat-error>Solo dígitos (hasta 4).</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Fecha de sesión</mat-label>
            <input
              matInput
              formControlName="sessionDate"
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
            <mat-label>Tipo de sesión</mat-label>
            <mat-select formControlName="sessionType">
              @for (tipo of tiposSesion(); track tipo.code) {
                <mat-option [value]="tipo.code">{{ tipo.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <jnj-file-pdf-input
            class="sm:col-span-2"
            label="PDF del Acta Plenaria (opcional)"
            formControlName="minutesFile"
          />
        </section>

        @if (!data.sesion) {
          <section
            class="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-jnj-borde pt-3 sm:grid-cols-2"
            aria-labelledby="titulo-memo"
            [formGroup]="memo"
          >
            <h3
              id="titulo-memo"
              class="text-[13px] font-semibold text-jnj-titulo sm:col-span-2"
            >
              Notificación de Secretaría General (opcional)
            </h3>

            <mat-form-field>
              <mat-label>N.° de Memorando SG</mat-label>
              <input
                matInput
                formControlName="number"
                autocomplete="off"
                placeholder="MEMORANDO N° 002-2026-SG/JNJ"
                [maxlength]="limitesMemo.numero"
              />
              <mat-error>Revisa el número del memorando.</mat-error>
            </mat-form-field>

            <mat-form-field>
              <mat-label>Fecha del memorando</mat-label>
              <input
                matInput
                formControlName="memoDate"
                placeholder="dd/mm/aaaa"
                [matDatepicker]="selectorMemo"
                [max]="hoy"
              />
              <mat-datepicker-toggle
                matIconSuffix
                [for]="selectorMemo"
              />
              <mat-datepicker #selectorMemo />
              <mat-error>Ingresa una fecha válida.</mat-error>
            </mat-form-field>

            <jnj-file-pdf-input
              class="sm:col-span-2"
              label="PDF del Memorando SG (opcional)"
              formControlName="file"
            />
          </section>
        }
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
          {{ data.sesion ? 'Guardar Cambios' : 'Crear Sesión del Pleno' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class SesionPlenoFormDialogComponent {
  protected readonly data = inject<SesionPlenoFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<SesionPlenoFormDialogComponent, PlenarySession>>(MatDialogRef);
  private readonly sesiones = inject(SesionesPlenoService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly limitesMemo = LIMITES_MEMORANDO;
  protected readonly form = crearSesionPlenoForm(this.data.sesion, this.hoy);
  /** Memorando opcional, solo al registrar la sesión. */
  protected readonly memo = crearMemorandoSgForm(null, true, this.hoy);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  protected readonly tiposSesion = computed(() => this.catalogos.catalogos()?.sessionTypes ?? []);

  protected readonly periodo = toSignal(this.form.controls.period.valueChanges, {
    initialValue: this.form.controls.period.value,
  });
  private readonly correlativo = toSignal(this.form.controls.sequence.valueChanges, {
    initialValue: this.form.controls.sequence.value,
  });
  protected readonly numero = computed(() => numeroSesionPleno(this.correlativo(), this.periodo()));

  constructor() {
    // Escape y clic fuera pasan por cancelar() para no perder cambios sin aviso.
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
      (!this.form.dirty && !this.memo.dirty) ||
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
   * Valida el formulario y registra o actualiza la sesión (al registrarla, junto con su memorando opcional); si sale bien, cierra el diálogo
   * devolviendo lo guardado. Los errores del backend se muestran dentro del diálogo.
   */
  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    this.form.markAllAsTouched();
    this.memo.markAllAsTouched();
    if (this.form.invalid || (!this.data.sesion && this.memo.invalid)) {
      this.notifications.info('Completa los campos marcados antes de guardar.');
      return;
    }

    const original = this.data.sesion;
    // Al registrar, el memorando opcional viaja en la misma petición (campo `memo`).
    const memo =
      !original && memorandoIngresado(this.memo)
        ? armarSolicitudMemorando(this.memo, null, this.numero())
        : null;
    const solicitud = armarSolicitudSesionPleno(this.form, original, memo);
    const peticion = original
      ? this.sesiones.actualizar(original.id, solicitud)
      : this.sesiones.crear(solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sesion) => {
        this.notifications.success(
          `Sesión Plenaria ${sesion.fullNumber} ${original ? 'actualizada' : 'creada'} correctamente.`
        );
        this.guardando.set(false);
        this.dialogRef.close(sesion);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        // El interceptor ya mostró el aviso; aquí solo se listan los campos observados.
        if (esApiError(error)) {
          this.erroresServidor.set(error.errors);
        }
      },
    });
  }
}

const NOMBRES_CAMPO: Record<string, string> = {
  period: 'Período',
  sequence: 'N.° de sesión',
  sessionDate: 'Fecha de sesión',
  sessionType: 'Tipo de sesión',
  minutesFileId: 'PDF del acta',
  'memo.number': 'N.° de Memorando SG',
  'memo.memoDate': 'Fecha del memorando',
  'memo.fileId': 'PDF del memorando',
  updatedAt: 'Sesión',
};
