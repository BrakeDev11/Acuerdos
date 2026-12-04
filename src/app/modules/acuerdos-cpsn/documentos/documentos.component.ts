import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import {
  MatAccordion,
  MatExpansionPanel,
  MatExpansionPanelActionRow,
  MatExpansionPanelDescription,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
} from '@angular/material/expansion';
import { MatFormField, MatLabel, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { IfPermissionDirective } from '@/app/core/auth/if-permission.directive';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error';
import {
  AvanceDocumento,
  DocumentoBandeja,
  DocumentoDetalle,
  DocumentosFiltros,
} from '@/app/core/models/documento.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { EstadoBadgeComponent } from '@/app/shared/components/estado-badge/estado-badge.component';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { DocumentosService } from '../data-access/documentos.service';
import {
  DocumentoFormDialogComponent,
  DocumentoFormDialogData,
} from './documento-form-dialog.component';
import { avanceCpsn, avancePleno, tieneAcuerdos } from './documentos-bandeja';

const TODOS = 'TODOS';

/** Años del filtro de período (el actual y los cuatro anteriores). */
function periodosDisponibles(anioActual: number = new Date().getFullYear()): number[] {
  return Array.from({ length: 5 }, (_, i) => anioActual - i);
}

/**
 * Bandeja de documentos DSN: avance CPSN / Pleno por documento, filtro por período, avance y
 * texto, puntos con su estado y acciones de registro, edición y eliminación (especificación §6.3).
 */
@Component({
  selector: 'jnj-documentos',
  imports: [
    EstadoBadgeComponent,
    FechaPePipe,
    IfPermissionDirective,
    MatAccordion,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatExpansionPanel,
    MatExpansionPanelActionRow,
    MatExpansionPanelDescription,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatFormField,
    MatIcon,
    MatIconButton,
    MatInput,
    MatLabel,
    MatOption,
    MatPrefix,
    MatProgressBar,
    MatSelect,
    MatSuffix,
    MatTooltip,
    PageHeaderComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Documentos DSN"
      subtitle="Informes, oficios y otros documentos con el avance de sus puntos."
    >
      <button
        *jnjIfPermission="'puedeRegistrar'"
        matButton="filled"
        type="button"
        (click)="registrar()"
      >
        <mat-icon svgIcon="file-plus" />
        Registrar documento
      </button>
    </jnj-page-header>

    <!-- Filtros -->
    <section
      class="jnj-panel flex flex-wrap items-center gap-3 p-4"
      aria-label="Filtros"
    >
      <mat-button-toggle-group
        aria-label="Avance"
        hideSingleSelectionIndicator
        [value]="avance()"
        (change)="avance.set($event.value)"
      >
        <mat-button-toggle value="TODOS">Todos</mat-button-toggle>
        <mat-button-toggle value="PENDIENTES">Con pendientes</mat-button-toggle>
        <mat-button-toggle value="CERRADOS">Cerrados</mat-button-toggle>
      </mat-button-toggle-group>

      <mat-form-field class="w-40">
        <mat-label>Período</mat-label>
        <mat-select
          [value]="periodo() ?? todos"
          (valueChange)="periodo.set(sinTodos($event))"
        >
          <mat-option [value]="todos">Todos</mat-option>
          @for (anio of periodos; track anio) {
            <mat-option [value]="anio">{{ anio }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field class="min-w-64 flex-auto">
        <mat-label>Buscar</mat-label>
        <mat-icon
          matPrefix
          svgIcon="search"
        />
        <input
          matInput
          autocomplete="off"
          placeholder="Número, asunto o convocatoria"
          [value]="texto()"
          (input)="alBuscar($event)"
        />
        @if (texto()) {
          <button
            matIconButton
            matSuffix
            type="button"
            aria-label="Borrar búsqueda"
            (click)="texto.set('')"
          >
            <mat-icon svgIcon="x" />
          </button>
        }
      </mat-form-field>
    </section>

    @if (bandeja.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando documentos"
      />
    }

    <p
      class="jnj-texto-secundario text-sm"
      aria-live="polite"
    >
      Mostrando {{ documentos().length }}
      {{ documentos().length === 1 ? 'documento' : 'documentos' }}
    </p>

    @if (bandeja.error()) {
      <div
        class="jnj-panel jnj-vacio"
        role="alert"
      >
        <span>No se pudo cargar la bandeja de documentos.</span>
        <button
          matButton="outlined"
          type="button"
          (click)="bandeja.reload()"
        >
          Reintentar
        </button>
      </div>
    } @else if (!bandeja.isLoading() && documentos().length === 0) {
      <div class="jnj-panel jnj-vacio">
        <mat-icon
          class="size-8"
          svgIcon="file-search"
        />
        <span>No hay documentos con estos filtros.</span>
      </div>
    }

    <mat-accordion
      multi
      class="flex flex-col"
    >
      @for (doc of documentos(); track doc.documentoId) {
        <mat-expansion-panel class="jnj-documento">
          <mat-expansion-panel-header class="jnj-documento-cabecera">
            <mat-panel-title class="flex min-w-0 flex-col items-start gap-0.5">
              <span class="font-semibold whitespace-nowrap">{{ doc.documentoNumero }}</span>
              <span class="jnj-texto-secundario text-xs">{{ doc.documentoFecha | jnjFecha }}</span>
            </mat-panel-title>
            <mat-panel-description class="flex min-w-0 items-center gap-3">
              <span class="hidden min-w-0 flex-auto truncate md:block">{{ doc.asunto }}</span>
              <span class="flex shrink-0 flex-wrap justify-end gap-1.5">
                @let cpsn = avanceCpsn(doc);
                <span
                  class="jnj-avance"
                  [attr.data-completo]="cpsn.completo"
                >
                  CPSN {{ cpsn.hechos }}/{{ cpsn.total }}
                </span>
                @if (avancePleno(doc); as pleno) {
                  <span
                    class="jnj-avance"
                    [attr.data-completo]="pleno.completo"
                  >
                    Pleno {{ pleno.hechos }}/{{ pleno.total }}
                  </span>
                }
                @if (doc.cerrado) {
                  <span
                    class="jnj-avance"
                    data-completo="true"
                  >
                    Cerrado
                  </span>
                }
              </span>
            </mat-panel-description>
          </mat-expansion-panel-header>

          <div class="flex flex-col gap-3">
            <div class="flex flex-col gap-0.5 text-sm">
              <span>{{ doc.asunto }}</span>
              @if (doc.convocatoria) {
                <span class="jnj-texto-secundario">{{ doc.convocatoria }}</span>
              }
            </div>

            <ol class="jnj-puntos-documento">
              @for (punto of doc.puntos; track punto.puntoId) {
                <li>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="jnj-etiqueta-punto">{{ punto.etiquetaPunto }}</span>
                    <span class="font-medium">{{ punto.materia }}</span>
                    <jnj-estado-badge [estadoDetalle]="punto.estadoDetalle" />
                    <span class="flex-auto"></span>
                    <a
                      matIconButton
                      matTooltip="Ver trazabilidad"
                      aria-label="Ver trazabilidad del punto"
                      routerLink="/seguimiento"
                      [queryParams]="{ punto: punto.puntoId }"
                    >
                      <mat-icon svgIcon="route" />
                    </a>
                  </div>
                  <p class="text-sm">{{ punto.descripcion }}</p>
                  @if (punto.cpsnAcuerdoOrden) {
                    <span class="jnj-texto-secundario text-xs">
                      CPSN {{ punto.cpsnSesionNumero }} · {{ punto.cpsnAcuerdoOrden }}
                      @if (punto.plenoSesionNumero) {
                        · Pleno {{ punto.plenoSesionNumero }}
                      }
                    </span>
                  }
                </li>
              }
            </ol>
          </div>

          <mat-action-row class="flex flex-wrap gap-2">
            @if (doc.archivoId; as archivoId) {
              <button
                matButton
                type="button"
                (click)="verPdf(archivoId, doc.documentoNumero)"
              >
                <mat-icon svgIcon="file-text" />
                Ver PDF
              </button>
            }
            @if (puedeRegistrar()) {
              <button
                matButton
                type="button"
                [disabled]="abriendo() === doc.documentoId"
                (click)="editar(doc)"
              >
                <mat-icon svgIcon="pencil" />
                Editar
              </button>
              <span
                [matTooltip]="motivoSinEliminar(doc)"
                [matTooltipDisabled]="puedeEliminar(doc)"
              >
                <button
                  matButton
                  type="button"
                  class="jnj-boton-texto-peligro"
                  [disabled]="!puedeEliminar(doc)"
                  (click)="eliminar(doc)"
                >
                  <mat-icon svgIcon="trash-2" />
                  Eliminar
                </button>
              </span>
            }
          </mat-action-row>
        </mat-expansion-panel>
      }
    </mat-accordion>
  `,
})
export default class DocumentosComponent {
  private readonly servicio = inject(DocumentosService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly visor = inject(PdfViewerService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly todos = TODOS;
  protected readonly periodos = periodosDisponibles();
  protected readonly avanceCpsn = avanceCpsn;
  protected readonly avancePleno = avancePleno;

  // Filtros
  protected readonly avance = signal<AvanceDocumento>('TODOS');
  protected readonly periodo = signal<number | null>(null);
  protected readonly texto = signal('');
  private readonly q = toSignal(
    toObservable(this.texto).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' }
  );
  private readonly filtros = computed<DocumentosFiltros>(() => ({
    periodo: this.periodo(),
    avance: this.avance(),
    q: this.q(),
  }));

  protected readonly bandeja = rxResource({
    params: () => this.filtros(),
    stream: ({ params }) => this.servicio.listar(params),
  });
  protected readonly documentos = computed(() =>
    this.bandeja.hasValue() ? this.bandeja.value() : []
  );

  protected readonly puedeRegistrar = computed(() => this.auth.tienePermiso('puedeRegistrar'));
  private readonly puedeEliminarConDependencias = computed(() =>
    this.auth.tienePermiso('puedeEliminarConDependencias')
  );
  /** Documento cuyo detalle se está pidiendo para editarlo. */
  protected readonly abriendo = signal<number | null>(null);

  protected sinTodos(valor: number | typeof TODOS): number | null {
    return valor === TODOS ? null : valor;
  }

  protected alBuscar(evento: Event): void {
    this.texto.set((evento.target as HTMLInputElement).value);
  }

  protected puedeEliminar(doc: DocumentoBandeja): boolean {
    return !tieneAcuerdos(doc) || this.puedeEliminarConDependencias();
  }

  protected motivoSinEliminar(doc: DocumentoBandeja): string {
    return this.puedeEliminar(doc)
      ? ''
      : 'Tiene acuerdos de la CPSN: solo un administrador puede eliminarlo';
  }

  protected verPdf(archivoId: number, titulo: string): void {
    this.visor.abrir(archivoId, titulo);
  }

  protected registrar(): void {
    this.abrirFormulario(null);
  }

  protected editar(doc: DocumentoBandeja): void {
    this.abriendo.set(doc.documentoId);
    this.servicio
      .obtener(doc.documentoId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detalle) => {
          this.abriendo.set(null);
          this.abrirFormulario(detalle);
        },
        // El interceptor ya avisó el error.
        error: () => this.abriendo.set(null),
      });
  }

  protected async eliminar(doc: DocumentoBandeja): Promise<void> {
    const conAcuerdos = tieneAcuerdos(doc);
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar documento',
      mensaje:
        `¿Eliminar el ${doc.documentoNumero} y sus ${doc.totalPuntos} punto(s)?` +
        (conAcuerdos
          ? '\n\nEl documento ya tiene acuerdos de la CPSN; quedarán sin documento de origen.'
          : '') +
        '\n\nLa eliminación queda registrada en la auditoría.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (!confirmado) {
      return;
    }
    this.servicio
      .eliminar(doc.documentoId, conAcuerdos)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notifications.success(`Se eliminó el ${doc.documentoNumero}.`);
          this.bandeja.reload();
        },
        error: (error: unknown) => {
          if (!esApiError(error)) {
            this.notifications.error(mensajeDeError(error, 'No se pudo eliminar el documento.'));
          }
        },
      });
  }

  private abrirFormulario(documento: DocumentoDetalle | null): void {
    this.dialog
      .open<DocumentoFormDialogComponent, DocumentoFormDialogData, DocumentoDetalle>(
        DocumentoFormDialogComponent,
        {
          data: { documento },
          width: '760px',
          maxWidth: '95vw',
          maxHeight: '92dvh',
          autoFocus: 'first-tabbable',
        }
      )
      .afterClosed()
      .subscribe((guardado) => {
        if (guardado) {
          this.bandeja.reload();
        }
      });
  }
}
