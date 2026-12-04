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
import { MatError, MatFormField, MatLabel, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect } from '@angular/material/select';
import { filter, merge } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { esApiError } from '@/app/core/http/api-error';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { RemisionSg, SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { RemisionesSgService } from '../data-access/remisiones-sg.service';
import {
  acuerdosRemitibles,
  armarSolicitudRemision,
  crearRemisionSgForm,
  LIMITES_REMISION,
} from './remision-sg-form';

/** Datos del diálogo: la sesión y la remisión a editar, o `null` para registrar una nueva. */
export type RemisionSgFormDialogData = {
  sesion: SesionCpsn;
  remision: RemisionSg | null;
};

/**
 * Registro y edición del oficio o informe con el que la CPSN remite acuerdos a Secretaría
 * General (especificación §6.3, observación O1): se marcan los acuerdos que incluye.
 */
@Component({
  selector: 'jnj-remision-sg-form-dialog',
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
    MatInput,
    MatLabel,
    MatOption,
    MatPrefix,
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
      {{ data.remision ? 'Editar remisión a SG' : 'Remisión a Secretaría General' }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-4">
        <p class="jnj-texto-secundario text-sm">
          Sesión <span class="font-semibold">{{ data.sesion.numeroCompleto }}</span>
        </p>

        @if (erroresServidor().length) {
          <div
            class="jnj-alerta-formulario"
            role="alert"
          >
            <span class="font-semibold">Revisa estos datos:</span>
            <ul class="list-disc pl-5">
              @for (error of erroresServidor(); track error.campo) {
                <li>{{ nombreCampo(error.campo) }}: {{ error.mensaje }}</li>
              }
            </ul>
          </div>
        }

        <section class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <mat-form-field>
            <mat-label>Tipo de documento</mat-label>
            <mat-select formControlName="tipoDocumento">
              @for (tipo of tiposDocumento(); track tipo.codigo) {
                <mat-option [value]="tipo.codigo">{{ tipo.etiqueta }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Fecha</mat-label>
            <input
              matInput
              formControlName="fecha"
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

          <mat-form-field class="sm:col-span-2">
            <mat-label>Número</mat-label>
            @if (prefijo()) {
              <span
                matTextPrefix
                class="jnj-texto-secundario whitespace-nowrap"
                >{{ prefijo() }}&nbsp;</span
              >
            }
            <input
              matInput
              formControlName="numero"
              autocomplete="off"
              placeholder="003-2026-CPSN/JNJ"
              [maxlength]="limites.numero"
            />
            <mat-error>Ingresa el número del documento.</mat-error>
          </mat-form-field>

          <mat-form-field class="sm:col-span-2">
            <mat-label>Descripción (opcional)</mat-label>
            <textarea
              matInput
              formControlName="descripcion"
              rows="2"
              [maxlength]="limites.descripcion"
            ></textarea>
          </mat-form-field>
        </section>

        <jnj-file-pdf-input
          label="PDF del documento (opcional)"
          formControlName="archivo"
        />

        <section
          class="flex flex-col gap-2"
          aria-labelledby="titulo-acuerdos-remision"
        >
          <h3
            id="titulo-acuerdos-remision"
            class="jnj-etapa-titulo"
          >
            Acuerdos que remite
          </h3>
          @if (remitibles.length === 0) {
            <p class="jnj-texto-secundario text-sm">
              Ningún acuerdo de esta sesión está pendiente de remitir a SG.
            </p>
          }
          @for (acuerdo of remitibles; track acuerdo.id) {
            <mat-checkbox
              [checked]="acuerdoIds().includes(acuerdo.id)"
              [disabled]="guardando()"
              (change)="alternarAcuerdo(acuerdo.id, $event.checked)"
            >
              <span class="font-semibold">{{ acuerdo.ordenTexto }}</span>
              @if (acuerdo.rutaEtiqueta) {
                <span class="jnj-texto-secundario"> · {{ acuerdo.rutaEtiqueta }}</span>
              }
              <span class="jnj-texto-secundario block text-xs">
                {{ resumenPuntos(acuerdo.puntos) }}
              </span>
            </mat-checkbox>
          }
          @if (form.controls.acuerdoIds.touched && form.controls.acuerdoIds.invalid) {
            <span
              class="jnj-error-campo"
              role="alert"
            >
              Marca al menos un acuerdo.
            </span>
          }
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
          [disabled]="guardando() || remitibles.length === 0"
        >
          @if (guardando()) {
            <mat-progress-spinner
              mode="indeterminate"
              diameter="18"
              aria-label="Guardando"
            />
          }
          {{ data.remision ? 'Guardar cambios' : 'Registrar remisión' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class RemisionSgFormDialogComponent {
  protected readonly data = inject<RemisionSgFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<RemisionSgFormDialogComponent, RemisionSg>>(MatDialogRef);
  private readonly remisiones = inject(RemisionesSgService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly limites = LIMITES_REMISION;
  protected readonly form = crearRemisionSgForm(this.data.sesion, this.data.remision, this.hoy);
  protected readonly remitibles = acuerdosRemitibles(this.data.sesion, this.data.remision);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  protected readonly tiposDocumento = computed(
    () => this.catalogos.catalogos()?.tiposDocumento ?? []
  );
  protected readonly acuerdoIds = toSignal(this.form.controls.acuerdoIds.valueChanges, {
    initialValue: this.form.controls.acuerdoIds.value,
  });
  private readonly tipo = toSignal(this.form.controls.tipoDocumento.valueChanges, {
    initialValue: this.form.controls.tipoDocumento.value,
  });
  /** Prefijo que el backend antepone al número; "Otros" no lleva. */
  protected readonly prefijo = computed(() =>
    this.tipo() === 'OTROS' ? '' : `${this.tipo()} N°`
  );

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

  protected nombreCampo(campo: string): string {
    return NOMBRES_CAMPO[campo] ?? campo;
  }

  /** Documentos y puntos de un acuerdo, p. ej. "INFORME N° 002-2026-DSN/JNJ (Punto Único)". */
  protected resumenPuntos(
    puntos: readonly { documentoNumero: string; etiquetaPunto: string }[]
  ): string {
    return puntos.map((p) => `${p.documentoNumero} (${p.etiquetaPunto})`).join(' · ');
  }

  protected alternarAcuerdo(acuerdoId: number, marcado: boolean): void {
    const control = this.form.controls.acuerdoIds;
    const actuales = control.value.filter((id) => id !== acuerdoId);
    control.setValue(marcado ? [...actuales, acuerdoId] : actuales);
    control.markAsTouched();
    control.markAsDirty();
  }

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

  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.notifications.info('Completa los campos marcados antes de guardar.');
      return;
    }

    const original = this.data.remision;
    const solicitud = armarSolicitudRemision(this.form, original);
    const peticion = original
      ? this.remisiones.actualizar(original.id, solicitud)
      : this.remisiones.registrar(this.data.sesion.id, solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (remision) => {
        this.guardando.set(false);
        this.notifications.success(
          `${original ? 'Se actualizó' : 'Se registró'} la remisión ${remision.numeroCompleto}.`
        );
        this.dialogRef.close(remision);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        // El interceptor ya mostró el aviso; aquí solo se listan los campos observados.
        if (esApiError(error)) {
          this.erroresServidor.set(error.errores);
        }
      },
    });
  }
}

const NOMBRES_CAMPO: Record<string, string> = {
  tipoDocumento: 'Tipo de documento',
  numero: 'Número',
  fecha: 'Fecha',
  descripcion: 'Descripción',
  archivoId: 'PDF del documento',
  acuerdoIds: 'Acuerdos',
  modificadoEn: 'Remisión',
};
