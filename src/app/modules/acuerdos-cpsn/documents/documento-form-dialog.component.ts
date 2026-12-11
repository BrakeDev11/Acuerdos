import { CdkTextareaAutosize } from '@angular/cdk/text-field';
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
import { MatButton, MatIconButton } from '@angular/material/button';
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
  MatHint,
  MatLabel,
  MatSuffix,
  MatPrefix,
} from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { filter, merge } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError } from '@/app/core/http/api-error.util';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { DocumentDetail, Point } from '@/app/core/models/documento.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FilePdfInputComponent } from '@/app/shared/components/file-pdf-input/file-pdf-input.component';
import { EstadoBadgeComponent } from '@/app/shared/components/status-badge/estado-badge.component';
import { DocumentosService } from '../data-access/documentos.service';
import {
  armarSolicitud,
  crearDocumentoForm,
  crearPuntoForm,
  etiquetaPunto,
  LIMITES,
  prefijoNumero,
  puntoRetirable,
} from './documento.form';

/** Datos del diálogo: el documento a editar, o `null` para registrar uno nuevo. */
export type DocumentoFormDialogData = {
  documento: DocumentDetail | null;
  /** Abre el formulario con un punto vacío al final (botón "+ Punto" de la bandeja). */
  agregarPunto?: boolean;
};

/**
 * Registro y edición de un documento DSN con su lista de puntos (especificación §6.3).
 *
 * Se guarda en una sola llamada (`POST` o `PUT /documents`) y devuelve al cerrar el documento
 * guardado. Los puntos que ya tienen acuerdos de la CPSN no se pueden retirar.
 */
@Component({
  selector: 'jnj-documento-form-dialog',
  imports: [
    CdkTextareaAutosize,
    EstadoBadgeComponent,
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
    MatIcon,
    MatIconButton,
    MatInput,
    MatLabel,
    MatOption,
    MatPrefix,
    MatProgressSpinner,
    MatSelect,
    MatSuffix,
    MatTooltip,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.documento ? 'Editar documento DSN' : 'Registrar documento DSN' }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-5">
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

        <!-- Datos del documento -->
        <section class="grid grid-cols-1 gap-x-4 gap-y-3 pt-2 sm:grid-cols-2">
          <mat-form-field>
            <mat-label>Tipo de documento</mat-label>
            <mat-select formControlName="documentType">
              @for (tipo of tiposDocumento(); track tipo.code) {
                <mat-option [value]="tipo.code">{{ tipo.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Número</mat-label>
            @if (prefijo()) {
              <span
                matTextPrefix
                class="jnj-texto-secundario whitespace-nowrap"
              >
                {{ prefijo() }}&nbsp;
              </span>
            }
            <input
              matInput
              formControlName="number"
              autocomplete="off"
              placeholder="015-2026-DSN/JNJ"
              [maxlength]="limites.numero"
            />
            <mat-hint>Sin el prefijo; p. ej. 015-2026-DSN/JNJ</mat-hint>
            <mat-error>Ingresa el número del documento.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Fecha de emisión</mat-label>
            <input
              matInput
              formControlName="issueDate"
              placeholder="dd/mm/aaaa"
              [matDatepicker]="selectorFecha"
              [max]="hoy"
            />
            <mat-datepicker-toggle
              matIconSuffix
              [for]="selectorFecha"
            />
            <mat-datepicker #selectorFecha />
            @if (form.controls.issueDate.hasError('matDatepickerParse')) {
              <mat-error>Usa el formato dd/mm/aaaa.</mat-error>
            } @else if (form.controls.issueDate.hasError('matDatepickerMax')) {
              <mat-error>La fecha no puede ser posterior a hoy.</mat-error>
            } @else {
              <mat-error>Ingresa la fecha de emisión.</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Convocatoria (opcional)</mat-label>
            <input
              matInput
              formControlName="call"
              autocomplete="off"
              placeholder="Convocatoria N° 001-2026-SN/JNJ"
              [maxlength]="limites.convocatoria"
            />
          </mat-form-field>

          <mat-form-field class="sm:col-span-2">
            <mat-label>Referencia (opcional)</mat-label>
            <input
              matInput
              formControlName="reference"
              autocomplete="off"
              [maxlength]="limites.referencia"
            />
          </mat-form-field>

          <mat-form-field class="sm:col-span-2">
            <mat-label>Asunto</mat-label>
            <textarea
              matInput
              formControlName="subject"
              cdkTextareaAutosize
              cdkAutosizeMinRows="2"
              cdkAutosizeMaxRows="6"
              [maxlength]="limites.asunto"
            ></textarea>
            <mat-hint align="end"
              >{{ form.controls.subject.value.length }} / {{ limites.asunto }}</mat-hint
            >
            <mat-error>Ingresa el asunto del documento.</mat-error>
          </mat-form-field>

          <jnj-file-pdf-input
            class="sm:col-span-2"
            label="PDF del documento (opcional)"
            formControlName="file"
          />
        </section>

        <!-- Puntos -->
        <section
          class="flex flex-col gap-3"
          aria-labelledby="titulo-puntos"
        >
          <div class="flex items-center gap-2">
            <h3
              id="titulo-puntos"
              class="jnj-etapa-titulo flex-auto"
            >
              Puntos del documento ({{ form.controls.points.length }})
            </h3>
            <button
              matButton="outlined"
              type="button"
              (click)="agregarPunto()"
            >
              <mat-icon svgIcon="plus" />
              Agregar punto
            </button>
          </div>

          <ol
            class="flex flex-col gap-3"
            formArrayName="points"
          >
            @for (punto of form.controls.points.controls; track punto; let i = $index) {
              <li
                class="jnj-punto-form"
                [formGroupName]="i"
              >
                <div class="flex items-center gap-2">
                  <span class="jnj-etiqueta-punto">
                    {{ etiqueta(i) }}
                  </span>
                  @if (original(punto.controls.id.value); as guardado) {
                    @if (!retirable(guardado.id)) {
                      <jnj-estado-badge [estadoDetalle]="guardado.statusDetail" />
                    }
                  }
                  <span class="flex-auto"></span>
                  @if (retirable(punto.controls.id.value)) {
                    <button
                      matIconButton
                      type="button"
                      matTooltip="Quitar punto"
                      [attr.aria-label]="'Quitar ' + etiqueta(i)"
                      [disabled]="form.controls.points.length === 1"
                      (click)="quitarPunto(i)"
                    >
                      <mat-icon svgIcon="trash-2" />
                    </button>
                  } @else {
                    <mat-icon
                      class="jnj-texto-secundario size-5"
                      svgIcon="lock"
                      matTooltip="Tiene acuerdos de la CPSN: no se puede quitar"
                      aria-label="Tiene acuerdos de la CPSN: no se puede quitar"
                    />
                  }
                </div>

                <mat-form-field>
                  <mat-label>Materia</mat-label>
                  <mat-select formControlName="topicId">
                    @for (materia of materias(); track materia.id) {
                      <mat-option [value]="materia.id">
                        {{ materia.name }}{{ materia.active ? '' : ' (inactiva)' }}
                      </mat-option>
                    }
                  </mat-select>
                  <mat-error>Elige la materia.</mat-error>
                </mat-form-field>

                <mat-form-field>
                  <mat-label>Descripción</mat-label>
                  <textarea
                    matInput
                    formControlName="description"
                    cdkTextareaAutosize
                    cdkAutosizeMinRows="2"
                    cdkAutosizeMaxRows="8"
                    [maxlength]="limites.descripcion"
                  ></textarea>
                  <mat-error>Describe lo que se somete a la CPSN.</mat-error>
                </mat-form-field>
              </li>
            }
          </ol>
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
          {{ data.documento ? 'Guardar cambios' : 'Registrar documento' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class DocumentoFormDialogComponent {
  protected readonly data = inject<DocumentoFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<DocumentoFormDialogComponent, DocumentDetail>>(MatDialogRef);
  private readonly documentos = inject(DocumentosService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limites = LIMITES;
  protected readonly hoy = new Date();
  protected readonly form = crearDocumentoForm(this.data.documento, this.hoy);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  protected readonly tiposDocumento = computed(
    () => this.catalogos.catalogos()?.documentTypes ?? []
  );
  /** Materias activas más las inactivas que ya usa el documento editado. */
  protected readonly materias = computed(() => {
    const usadas = new Set(this.data.documento?.points.map((p) => p.topicId) ?? []);
    return this.catalogos.materias().filter((m) => m.active || usadas.has(m.id));
  });

  private readonly tipo = toSignal(this.form.controls.documentType.valueChanges, {
    initialValue: this.form.controls.documentType.value,
  });
  protected readonly prefijo = computed(() => prefijoNumero(this.tipo()));

  private readonly puntosGuardados = new Map(
    (this.data.documento?.points ?? []).map((p) => [p.id, p])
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

    if (this.data.documento && this.data.agregarPunto) {
      this.agregarPunto();
    }
  }

  /**
   * Título del punto según su posición: "Punto Único" o "Punto 2 de 3".
   * @param indice Posición del punto en la lista (desde 0).
   */
  protected etiqueta(indice: number): string {
    return etiquetaPunto(indice, this.form.controls.points.length);
  }

  /**
   * Punto ya guardado con ese id.
   * @param id Id del punto, o `null` si es nuevo.
   * @returns El punto guardado, o `undefined` si es nuevo.
   */
  protected original(id: string | null): Point | undefined {
    return id === null ? undefined : this.puntosGuardados.get(id);
  }

  /**
   * Si el punto se puede quitar: los nuevos siempre; los guardados solo mientras sigan en
   * "Pendiente CPSN" (sin acuerdo).
   * @param id Id del punto, o `null` si es nuevo.
   */
  protected retirable(id: string | null): boolean {
    return puntoRetirable(this.original(id));
  }

  /** Agrega un punto vacío al final de la lista. */
  protected agregarPunto(): void {
    this.form.controls.points.push(crearPuntoForm());
    this.form.markAsDirty();
  }

  /**
   * Quita un punto de la lista; el documento siempre conserva al menos uno.
   * @param indice Posición del punto en la lista (desde 0).
   */
  protected quitarPunto(indice: number): void {
    if (this.form.controls.points.length > 1) {
      this.form.controls.points.removeAt(indice);
      this.form.markAsDirty();
    }
  }

  /**
   * Nombre en español de un campo, para la lista de errores de validación que devuelve el backend.
   * @param campo Nombre del campo en el JSON de la API.
   */
  protected nombreCampo(campo: string): string {
    return nombreCampo(campo);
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
   * Valida el formulario y registra o actualiza el documento con sus puntos; si sale bien, cierra el diálogo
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

    const original = this.data.documento;
    const solicitud = armarSolicitud(this.form, original);
    const peticion = original
      ? this.documentos.actualizar(original.id, solicitud)
      : this.documentos.crear(solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (documento) => {
        this.guardando.set(false);
        this.notifications.success(
          `${original ? 'Se actualizó' : 'Se registró'} el ${documento.fullNumber}.`
        );
        this.dialogRef.close(documento);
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
  issueDate: 'Fecha de emisión',
  call: 'Convocatoria',
  reference: 'Referencia',
  subject: 'Asunto',
  fileId: 'PDF',
  points: 'Puntos',
  topicId: 'materia',
  description: 'descripción',
  observations: 'observaciones',
  updatedAt: 'Documento',
};

/**
 * Traduce la ruta de un campo de la API a un nombre legible.
 * @param campo P. ej. `number` o `points[1].description`.
 * @returns P. ej. "Número" o "Punto 2, descripción".
 */
export function nombreCampo(campo: string): string {
  const punto = /^points\[(\d+)\]\.(\w+)$/.exec(campo);
  if (punto) {
    const [, indice, propiedad] = punto;
    return `Punto ${Number(indice) + 1}, ${NOMBRES_CAMPO[propiedad] ?? propiedad}`;
  }
  return NOMBRES_CAMPO[campo] ?? campo;
}
