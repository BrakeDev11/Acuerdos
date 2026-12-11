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
import {
  MatError,
  MatFormField,
  MatLabel,
  MatPrefix,
  MatSuffix,
} from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect } from '@angular/material/select';
import { filter, merge } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError } from '@/app/core/http/api-error.util';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { CpsnSession, SgReferral } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { RemisionesSgService } from '../data-access/remisiones-sg.service';
import { prefijoNumero } from '../documents/documento.form';
import {
  acuerdosRemitibles,
  armarSolicitudRemision,
  crearRemisionSgForm,
  LIMITES_REMISION,
} from './remision-sg.form';

/** Datos del diálogo: la sesión y la remisión a editar, o `null` para registrar una nueva. */
export type RemisionSgFormDialogData = {
  sesion: CpsnSession;
  remision: SgReferral | null;
};

/**
 * Registro y edición del oficio o informe con el que la CPSN remite acuerdos a Secretaría
 * General (especificación §6.3, observación O1). Como en el flujo y el prototipo, el documento
 * remite juntos todos los acuerdos de la sesión pendientes de remisión; no se eligen uno a uno.
 */
@Component({
  selector: 'jnj-remision-sg-form-dialog',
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
          Sesión <span class="font-semibold">{{ data.sesion.fullNumber }}</span>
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

        <section class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
          <mat-form-field>
            <mat-label>Tipo de documento</mat-label>
            <mat-select formControlName="documentType">
              @for (tipo of tiposDocumento(); track tipo.code) {
                <mat-option [value]="tipo.code">{{ tipo.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Fecha</mat-label>
            <input
              matInput
              formControlName="referralDate"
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
              formControlName="number"
              autocomplete="off"
              placeholder="003-2026-CPSN/JNJ"
              [maxlength]="limites.numero"
            />
            <mat-error>Ingresa el número del documento.</mat-error>
          </mat-form-field>

          <mat-form-field class="sm:col-span-2">
            <mat-label>Descripción</mat-label>
            <textarea
              matInput
              formControlName="description"
              rows="2"
              [maxlength]="limites.descripcion"
            ></textarea>
            <mat-error>Ingresa la descripción.</mat-error>
          </mat-form-field>
        </section>

        <jnj-file-pdf-input
          label="PDF del documento (opcional)"
          formControlName="file"
        />

        <section
          class="flex flex-col gap-2"
          aria-labelledby="titulo-acuerdos-remision"
        >
          <h3
            id="titulo-acuerdos-remision"
            class="jnj-etapa-titulo"
          >
            Acuerdos que se remiten
          </h3>
          @if (remitibles.length === 0) {
            <p class="jnj-texto-secundario text-sm">
              Ningún acuerdo de esta sesión está pendiente de remitir a SG.
            </p>
          } @else {
            <!-- En el flujo se remiten juntos todos los acuerdos pendientes: no se eligen -->
            <p class="jnj-texto-secundario text-xs">
              El documento remite a SG todos los acuerdos de la sesión que requieren remisión.
            </p>
            <ul class="flex flex-col gap-1.5 text-[13px]">
              @for (acuerdo of remitibles; track acuerdo.id) {
                <li>
                  <span class="font-semibold">{{ acuerdo.orderText }}</span>
                  @if (acuerdo.routeLabel) {
                    <span class="jnj-texto-secundario"> · {{ acuerdo.routeLabel }}</span>
                  }
                  <span class="jnj-texto-secundario block text-xs">
                    {{ resumenPuntos(acuerdo.points) }}
                  </span>
                </li>
              }
            </ul>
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
    inject<MatDialogRef<RemisionSgFormDialogComponent, SgReferral>>(MatDialogRef);
  private readonly remisiones = inject(RemisionesSgService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly limites = LIMITES_REMISION;
  protected readonly form = crearRemisionSgForm(this.data.sesion, this.data.remision, this.hoy);

  /**
   * Acuerdos que viajan en el documento: al registrar, todos los pendientes de la sesión; al
   * editar, los que ya remitió ese documento.
   */
  protected readonly remitibles = acuerdosRemitibles(this.data.sesion, this.data.remision).filter(
    (acuerdo) => this.form.controls.agreementIds.value.includes(acuerdo.id)
  );

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  protected readonly tiposDocumento = computed(
    () => this.catalogos.catalogos()?.documentTypes ?? []
  );
  private readonly tipo = toSignal(this.form.controls.documentType.valueChanges, {
    initialValue: this.form.controls.documentType.value,
  });
  /** Prefijo que el backend antepone al número; "Otros" no lleva. */
  protected readonly prefijo = computed(() => prefijoNumero(this.tipo()));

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

  /** Documentos y puntos de un acuerdo, p. ej. "INFORME N° 002-2026-DSN/JNJ (Punto Único)". */
  protected resumenPuntos(
    puntos: readonly { documentNumber: string; pointLabel: string }[]
  ): string {
    return puntos.map((p) => `${p.documentNumber} (${p.pointLabel})`).join(' · ');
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
   * Valida el formulario y registra o actualiza la remisión a SG; si sale bien, cierra el diálogo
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
          `${original ? 'Se actualizó' : 'Se registró'} la remisión ${remision.fullNumber}.`
        );
        this.dialogRef.close(remision);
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
  documentType: 'Tipo de documento',
  number: 'Número',
  referralDate: 'Fecha',
  description: 'Descripción',
  fileId: 'PDF del documento',
  agreementIds: 'Acuerdos',
  updatedAt: 'Remisión',
};
