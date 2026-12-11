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
import { MatCheckbox } from '@angular/material/checkbox';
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
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import {
  armarSolicitudSesion,
  crearSesionCpsnForm,
  numeroSesionCpsn,
  vincularFechasActa,
} from './sesion-cpsn.form';

/** Datos del diálogo: la sesión a editar, o `null` para registrar una nueva. */
export type SesionCpsnFormDialogData = {
  sesion: CpsnSession | null;
};

/**
 * Registro y edición de una sesión de la CPSN y del estado de su acta (especificación §6.3).
 *
 * El número se arma con el correlativo y el sufijo `-AAAA-CPSN/JNJ`, que se ve en vivo.
 */
@Component({
  selector: 'jnj-sesion-cpsn-form-dialog',
  imports: [
    FilePdfInputComponent,
    MatButton,
    MatCheckbox,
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
      {{ data.sesion ? 'Editar sesión CPSN' : 'Nueva sesión CPSN' }}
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
          <mat-form-field>
            <mat-label>Órgano</mat-label>
            <input
              matInput
              value="CPSN (3 miembros)"
              disabled
            />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Período</mat-label>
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
              placeholder="003"
            />
            <span
              matTextSuffix
              class="jnj-texto-secundario whitespace-nowrap"
            >
              -{{ periodo() }}-CPSN/JNJ
            </span>
            <mat-hint>Se registrará como {{ numero() }}</mat-hint>
            <mat-error>Solo dígitos (hasta 4).</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Fecha de la sesión</mat-label>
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
            @if (form.controls.sessionDate.hasError('matDatepickerMax')) {
              <mat-error>La fecha no puede ser posterior a hoy.</mat-error>
            } @else {
              <mat-error>Ingresa la fecha en formato dd/mm/aaaa.</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Tipo de sesión</mat-label>
            <mat-select formControlName="sessionType">
              @for (tipo of tiposSesion(); track tipo.code) {
                <mat-option [value]="tipo.code">{{ tipo.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </section>

        <!-- Acta -->
        <section
          class="flex flex-col gap-3"
          aria-labelledby="titulo-acta"
        >
          <h3
            id="titulo-acta"
            class="jnj-etapa-titulo"
          >
            Acta de la sesión
          </h3>

          <div class="grid grid-cols-1 items-start gap-x-4 gap-y-3 sm:grid-cols-2">
            <mat-checkbox
              class="pt-3"
              formControlName="minutesSigned"
            >
              Acta firmada
            </mat-checkbox>
            <mat-form-field>
              <mat-label>Fecha de firma</mat-label>
              <input
                matInput
                formControlName="minutesSignedDate"
                placeholder="dd/mm/aaaa"
                [matDatepicker]="selectorFirma"
                [max]="hoy"
              />
              <mat-datepicker-toggle
                matIconSuffix
                [for]="selectorFirma"
              />
              <mat-datepicker #selectorFirma />
              <mat-error>Ingresa la fecha de firma (dd/mm/aaaa).</mat-error>
            </mat-form-field>

            <mat-checkbox
              class="pt-3"
              formControlName="minutesReceived"
            >
              Acta recibida
            </mat-checkbox>
            <mat-form-field>
              <mat-label>Fecha de recepción</mat-label>
              <input
                matInput
                formControlName="minutesReceivedDate"
                placeholder="dd/mm/aaaa"
                [matDatepicker]="selectorRecepcion"
                [max]="hoy"
              />
              <mat-datepicker-toggle
                matIconSuffix
                [for]="selectorRecepcion"
              />
              <mat-datepicker #selectorRecepcion />
              <mat-error>Ingresa la fecha de recepción (dd/mm/aaaa).</mat-error>
            </mat-form-field>
          </div>

          <jnj-file-pdf-input
            label="PDF del acta (opcional)"
            formControlName="minutesFile"
          />
        </section>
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
          {{ data.sesion ? 'Guardar cambios' : 'Registrar sesión' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class SesionCpsnFormDialogComponent {
  protected readonly data = inject<SesionCpsnFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<SesionCpsnFormDialogComponent, CpsnSession>>(MatDialogRef);
  private readonly sesiones = inject(SesionesCpsnService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly form = crearSesionCpsnForm(this.data.sesion, this.hoy);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  protected readonly tiposSesion = computed(() => this.catalogos.catalogos()?.sessionTypes ?? []);

  protected readonly periodo = toSignal(this.form.controls.period.valueChanges, {
    initialValue: this.form.controls.period.value,
  });
  private readonly correlativo = toSignal(this.form.controls.sequence.valueChanges, {
    initialValue: this.form.controls.sequence.value,
  });
  protected readonly numero = computed(() => numeroSesionCpsn(this.correlativo(), this.periodo()));

  constructor() {
    vincularFechasActa(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();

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
   * Valida el formulario y registra o actualiza la sesión; si sale bien, cierra el diálogo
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

    const original = this.data.sesion;
    const solicitud = armarSolicitudSesion(this.form, original);
    const peticion = original
      ? this.sesiones.actualizar(original.id, solicitud)
      : this.sesiones.crear(solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (sesion) => {
        this.guardando.set(false);
        this.notifications.success(
          `${original ? 'Se actualizó' : 'Se registró'} la sesión ${sesion.fullNumber}.`
        );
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
  sessionDate: 'Fecha de la sesión',
  sessionType: 'Tipo de sesión',
  minutesSignedDate: 'Fecha de firma',
  minutesReceivedDate: 'Fecha de recepción',
  minutesFileId: 'PDF del acta',
  updatedAt: 'Sesión',
};
