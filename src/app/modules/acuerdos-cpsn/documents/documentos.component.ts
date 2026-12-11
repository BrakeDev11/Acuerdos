import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField, MatPrefix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { IfPermissionDirective } from '@/app/core/auth/if-permission.directive';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error.util';
import {
  DocumentDetail,
  DocumentFilters,
  DocumentProgress,
  DocumentProgressRow,
} from '@/app/core/models/documento.model';
import { TracePoint } from '@/app/core/models/seguimiento.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { EstadoBadgeComponent } from '@/app/shared/components/status-badge/estado-badge.component';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { DocumentosService } from '../data-access/documentos.service';
import { PanelAcuerdosStore, periodosDisponibles } from '../data-access/panel-acuerdos.store';
import { PuntosService } from '../data-access/puntos.service';
import { celdaPleno, puntoCorto } from '../presentacion.util';
import {
  DocumentoFormDialogComponent,
  DocumentoFormDialogData,
} from './documento-form-dialog.component';
import { avanceCpsn, avancePleno, tieneAcuerdos } from './documentos-bandeja.util';

const TODOS = 'TODOS';
/** Documentos que muestra la bandeja antes de "ver todos" (CUS-SSA-DOC-002, FA3). */
const DOCUMENTOS_VISIBLES = 10;

/**
 * Documentos DSN como el prototipo ("Control de documentos de la DSN"): aviso de puntos
 * pendientes de la CPSN, y una tarjeta por documento con su avance CPSN / Pleno, sus puntos y
 * las acciones de edición, eliminación y "+ Punto" (especificación §6.3).
 */
@Component({
  selector: 'jnj-documentos',
  imports: [
    EstadoBadgeComponent,
    EtiquetaCatalogoPipe,
    FechaPePipe,
    IfPermissionDirective,
    MatButton,
    MatFormField,
    MatIcon,
    MatInput,
    MatOption,
    MatPrefix,
    MatProgressBar,
    MatSelect,
    MatTooltip,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Control de documentos de la DSN"
      subtitle="Identifique rápidamente si un documento ya pasó por CPSN y Pleno, si fue dividido en varios puntos o si aún tiene puntos pendientes de votación."
    >
      <mat-form-field
        class="w-64"
        subscriptSizing="dynamic"
      >
        <mat-select
          aria-label="Avance de los documentos"
          [value]="avance()"
          (valueChange)="avance.set($event)"
        >
          <mat-option value="ALL">Todos los documentos</mat-option>
          <mat-option value="PENDING">Con puntos pendientes</mat-option>
          <mat-option value="CLOSED">Totalmente votados / cerrados</mat-option>
        </mat-select>
      </mat-form-field>
      <button
        *jnjIfPermission="'canRegister'"
        matButton="filled"
        type="button"
        (click)="registrar()"
      >
        <mat-icon svgIcon="plus" />
        Registrar Documento
      </button>
    </jnj-page-header>

    <!-- Aviso: puntos pendientes de evaluación por la CPSN -->
    @if (pendientes.hasValue()) {
      @if (pendientes.value().length) {
        <div
          class="jnj-aviso-pendientes"
          role="status"
        >
          <p class="flex items-center gap-1.5 text-[13px] font-semibold">
            <mat-icon
              class="size-4 text-amber-600"
              svgIcon="triangle-alert"
            />
            {{ pendientes.value().length }} punto(s) de documentos DSN están pendientes de
            evaluación por la CPSN:
          </p>
          <ul>
            @for (punto of pendientes.value(); track punto.pointId) {
              <li>
                <strong>{{ punto.documentNumber }}</strong> - Falta
                <span
                  class="jnj-chip text-[11px]!"
                  data-tono="AMBAR"
                  >{{ puntoCorto(punto.pointLabel) }}</span
                >
              </li>
            }
          </ul>
        </div>
      } @else {
        <div class="jnj-aviso-al-dia">
          <mat-icon
            class="size-4 text-emerald-600"
            svgIcon="circle-check"
          />
          Todos los puntos de los documentos DSN ya fueron evaluados por la CPSN.
        </div>
      }
    }

    <!-- Filtros adicionales: período y búsqueda -->
    <section
      class="jnj-filtros grid-cols-1 sm:grid-cols-[10rem_1fr]"
      aria-label="Filtros"
    >
      <div>
        <span
          id="doc-filtro-periodo"
          class="jnj-filtro-etiqueta"
          >Período</span
        >
        <mat-form-field subscriptSizing="dynamic">
          <mat-select
            aria-labelledby="doc-filtro-periodo"
            [value]="periodo() ?? todos"
            (valueChange)="periodo.set(sinTodos($event))"
          >
            <mat-option [value]="todos">Todos</mat-option>
            @for (anio of periodos; track anio) {
              <mat-option [value]="anio">{{ anio }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>
      <div>
        <label
          for="doc-filtro-buscar"
          class="jnj-filtro-etiqueta"
          >Buscar (número, asunto o convocatoria)</label
        >
        <mat-form-field subscriptSizing="dynamic">
          <mat-icon
            matPrefix
            class="ml-3 size-4"
            svgIcon="search"
          />
          <input
            id="doc-filtro-buscar"
            matInput
            type="search"
            autocomplete="off"
            [value]="texto()"
            (input)="alBuscar($event)"
          />
        </mat-form-field>
      </div>
    </section>

    @if (bandeja.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando documentos"
      />
    }

    @if (bandeja.error()) {
      <div
        class="jnj-vacio"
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
      <div class="jnj-vacio text-[13px]">No hay documentos para el filtro seleccionado.</div>
    }

    <div class="flex flex-col gap-3">
      @for (doc of visibles(); track doc.documentId) {
        @let cpsn = avanceCpsn(doc);
        @let pleno = avancePleno(doc);
        <article class="jnj-tarjeta">
          <header class="jnj-tarjeta-cabecera">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="jnj-tarjeta-titulo">{{ doc.documentNumber }}</span>
                <span class="jnj-texto-secundario text-xs"
                  >({{ doc.documentDate | jnjFecha }})</span
                >
                @if (doc.hasPendingPoints) {
                  <span
                    class="jnj-chip"
                    data-tono="ROJO"
                  >
                    <mat-icon
                      class="size-3"
                      svgIcon="circle-alert"
                    />
                    Votación pendiente
                  </span>
                } @else {
                  <span
                    class="jnj-chip"
                    data-tono="VERDE"
                  >
                    <mat-icon
                      class="size-3"
                      svgIcon="check-check"
                    />
                    Votación completada
                  </span>
                }
                <span class="jnj-etiqueta-punto text-xs!">{{ doc.totalPoints }} punto(s)</span>
              </div>
              <p class="mt-1 text-[13px]">{{ doc.subject }}</p>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-2">
              <div class="jnj-avance-recuadro">
                <span
                  >CPSN:
                  <strong
                    class="jnj-avance-cifra"
                    [attr.data-completo]="cpsn.completo"
                    >{{ cpsn.hechos }}/{{ cpsn.total }}</strong
                  ></span
                >
                <span
                  class="text-slate-300"
                  aria-hidden="true"
                  >|</span
                >
                <span
                  >Pleno:
                  <strong
                    class="jnj-avance-cifra"
                    [attr.data-completo]="pleno ? pleno.completo : true"
                    >{{ pleno ? pleno.hechos + '/' + pleno.total : '0/0' }}</strong
                  ></span
                >
              </div>
              @if (doc.fileId; as archivoId) {
                <button
                  matButton="outlined"
                  type="button"
                  class="jnj-boton-blanco"
                  (click)="verPdf(archivoId, doc.documentNumber)"
                >
                  <mat-icon
                    class="text-red-600"
                    svgIcon="file-text"
                  />
                  PDF
                </button>
              }
              @if (puedeRegistrar()) {
                <button
                  matButton="outlined"
                  type="button"
                  class="jnj-boton-blanco"
                  title="Editar documento y archivo PDF"
                  [disabled]="abriendo() === doc.documentId"
                  (click)="editar(doc, false)"
                >
                  <mat-icon
                    class="jnj-boton-icono-azul"
                    svgIcon="square-pen"
                  />
                  Editar
                </button>
                <span
                  [matTooltip]="motivoSinEliminar(doc)"
                  [matTooltipDisabled]="puedeEliminar(doc)"
                >
                  <button
                    matButton="outlined"
                    type="button"
                    class="jnj-boton-blanco"
                    data-peligro
                    title="Eliminar documento DSN"
                    [disabled]="!puedeEliminar(doc)"
                    (click)="eliminar(doc)"
                  >
                    <mat-icon
                      class="jnj-boton-icono-rojo"
                      svgIcon="trash-2"
                    />
                    Eliminar
                  </button>
                </span>
                <button
                  matButton="outlined"
                  type="button"
                  class="jnj-boton-punto"
                  title="Agregar punto adicional a este documento"
                  [disabled]="abriendo() === doc.documentId"
                  (click)="editar(doc, true)"
                >
                  <mat-icon svgIcon="plus" />
                  Punto
                </button>
              }
            </div>
          </header>

          <!-- Puntos del documento -->
          <div class="jnj-tarjeta-filas">
            @for (punto of doc.points; track punto.pointId) {
              <div
                class="flex flex-col justify-between gap-2 px-4 py-2.5 lg:flex-row lg:items-center"
              >
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="jnj-etiqueta-punto">{{ punto.pointLabel }}</span>
                    <span class="jnj-materia">{{ punto.topic }}</span>
                  </div>
                  <p class="mt-0.5 text-[13px]">{{ punto.description }}</p>
                </div>
                <div class="flex shrink-0 flex-wrap items-center gap-3 text-xs">
                  <div>
                    <span class="text-slate-400">CPSN:</span>
                    @if (punto.cpsnSessionNumber) {
                      <span class="font-medium">{{ punto.cpsnSessionNumber }}</span>
                      · {{ punto.cpsnOutcome | jnjEtiqueta: 'cpsnOutcomes' }}
                    } @else {
                      <span class="font-semibold text-rose-600">Pendiente de CPSN</span>
                    }
                  </div>
                  <span
                    class="hidden text-slate-200 sm:inline"
                    aria-hidden="true"
                    >|</span
                  >
                  <div>
                    <span class="text-slate-400">Pleno:</span>
                    @switch (textoPleno(punto)) {
                      @case ('ESPERA') {
                        <span class="text-slate-400">-</span>
                      }
                      @case ('NO_PASA') {
                        <span class="text-slate-500"
                          >No pasa a Pleno ({{ etiquetaCortaRuta(punto.routeCode) }})</span
                        >
                      }
                      @case ('PENDIENTE') {
                        <span class="font-semibold text-rose-600">Pendiente de Pleno</span>
                      }
                      @default {
                        <span class="font-medium">{{ punto.plenarySessionNumber }}</span>
                        · {{ punto.plenaryOutcome | jnjEtiqueta: 'plenaryOutcomes' }}
                      }
                    }
                  </div>
                  <jnj-estado-badge [estadoDetalle]="punto.statusDetail" />
                  <button
                    matButton
                    type="button"
                    class="text-xs!"
                    (click)="verTraza(punto.pointId)"
                  >
                    <mat-icon svgIcon="route" />
                    Trazabilidad
                  </button>
                </div>
              </div>
            }
          </div>
        </article>
      }

      <!-- CUS-SSA-DOC-002 FA3: primeros documentos y enlace para ver el resto -->
      @if (ocultos() > 0) {
        <button
          matButton
          type="button"
          class="self-center"
          (click)="verTodos.set(true)"
        >
          + {{ ocultos() }} documentos más · ver todos
        </button>
      }
    </div>
  `,
})
export default class DocumentosComponent {
  private readonly servicio = inject(DocumentosService);
  private readonly puntos = inject(PuntosService);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly catalogos = inject(CatalogosService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly visor = inject(PdfViewerService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly todos = TODOS;
  protected readonly periodos = periodosDisponibles();
  protected readonly avanceCpsn = avanceCpsn;
  protected readonly avancePleno = avancePleno;
  protected readonly puntoCorto = puntoCorto;

  // Filtros
  protected readonly avance = signal<DocumentProgress>('ALL');
  protected readonly periodo = signal<number | null>(null);
  protected readonly texto = signal('');
  private readonly q = toSignal(
    toObservable(this.texto).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' }
  );
  private readonly filtros = computed<DocumentFilters>(() => ({
    period: this.periodo(),
    progress: this.avance(),
    q: this.q(),
  }));

  protected readonly bandeja = rxResource({
    params: () => ({ filtros: this.filtros(), version: this.panel.version() }),
    stream: ({ params }) => this.servicio.listar(params.filtros),
  });
  protected readonly documentos = computed(() =>
    this.bandeja.hasValue() ? this.bandeja.value() : []
  );
  /** "ver todos" pulsado; vuelve a `false` cada vez que cambian los filtros. */
  protected readonly verTodos = linkedSignal({ source: this.filtros, computation: () => false });
  protected readonly visibles = computed(() =>
    this.verTodos() ? this.documentos() : this.documentos().slice(0, DOCUMENTOS_VISIBLES)
  );
  protected readonly ocultos = computed(() => this.documentos().length - this.visibles().length);

  /** Puntos que esperan acuerdo de la CPSN (aviso ámbar del prototipo). */
  protected readonly pendientes = rxResource({
    params: () => ({ version: this.panel.version() }),
    stream: () => this.puntos.pendientesCpsn(),
  });

  protected readonly puedeRegistrar = computed(() => this.auth.tienePermiso('canRegister'));
  private readonly puedeEliminarConDependencias = computed(() =>
    this.auth.tienePermiso('canForceDelete')
  );
  /** Documento cuyo detalle se está pidiendo para editarlo. */
  protected readonly abriendo = signal<string | null>(null);

  /**
   * Convierte la opción "Todos" de un filtro en `null` (sin filtro).
   * @param valor Valor elegido en el filtro.
   */
  protected sinTodos(valor: number | typeof TODOS): number | null {
    return valor === TODOS ? null : valor;
  }

  /** Actualiza el texto de búsqueda mientras se escribe. */
  protected alBuscar(evento: Event): void {
    this.texto.set((evento.target as HTMLInputElement).value);
  }

  /**
   * Qué mostrar en "Pleno:" de un punto, con la lógica del prototipo.
   * @param punto Punto del documento.
   * @returns Clave del caso a pintar.
   */
  protected textoPleno(punto: TracePoint): 'ESPERA' | 'NO_PASA' | 'PENDIENTE' | 'DECIDIDO' {
    const celda = celdaPleno(punto);
    return celda.tipo === 'ESPERA_CPSN' ? 'ESPERA' : celda.tipo;
  }

  /** Nombre corto de la ruta para la tabla, o el código si no está en el catálogo. */
  protected etiquetaCortaRuta(codigo: string | null): string {
    if (!codigo) {
      return '';
    }
    return this.catalogos.ruta(codigo)?.shortLabel ?? codigo;
  }

  /**
   * Un documento sin acuerdos de la CPSN se puede eliminar; con acuerdos hace falta el permiso
   * `canForceDelete` (ADMIN). El backend vuelve a validarlo.
   */
  protected puedeEliminar(doc: DocumentProgressRow): boolean {
    return !tieneAcuerdos(doc) || this.puedeEliminarConDependencias();
  }

  /** Tooltip del botón eliminar cuando no está permitido; vacío si se puede eliminar. */
  protected motivoSinEliminar(doc: DocumentProgressRow): string {
    return this.puedeEliminar(doc)
      ? ''
      : 'Tiene acuerdos de la CPSN: solo un administrador puede eliminarlo';
  }

  /**
   * Abre el PDF del documento en el visor.
   * @param archivoId Id del archivo.
   * @param titulo Número del documento, para la cabecera del visor.
   */
  protected verPdf(archivoId: string, titulo: string): void {
    this.visor.abrir(archivoId, titulo);
  }

  /**
   * Abre la traza del punto en la pantalla de Seguimiento.
   * @param puntoId Punto cuya traza se muestra.
   */
  protected verTraza(puntoId: string): void {
    void this.router.navigate(['/seguimiento'], { queryParams: { punto: puntoId } });
  }

  /** Abre el formulario para registrar un documento DSN nuevo. */
  protected registrar(): void {
    this.abrirFormulario(null, false);
  }

  /**
   * Pide el detalle del documento y abre el formulario de edición.
   * @param doc Documento de la bandeja.
   * @param agregarPunto Abre el formulario con un punto vacío al final ("+ Punto").
   */
  protected editar(doc: DocumentProgressRow, agregarPunto: boolean): void {
    this.abriendo.set(doc.documentId);
    this.servicio
      .obtener(doc.documentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detalle) => {
          this.abriendo.set(null);
          this.abrirFormulario(detalle, agregarPunto);
        },
        // El interceptor ya avisó el error.
        error: () => this.abriendo.set(null),
      });
  }

  /**
   * Elimina el documento y sus puntos tras confirmar. Si ya tiene acuerdos de la CPSN, estos
   * quedan sin documento de origen.
   */
  protected async eliminar(doc: DocumentProgressRow): Promise<void> {
    const conAcuerdos = tieneAcuerdos(doc);
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar Documento DSN',
      mensaje:
        `¿Está seguro de eliminar "${doc.documentNumber}"? Se eliminarán también sus ${doc.totalPoints} punto(s).` +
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
      .eliminar(doc.documentId, conAcuerdos)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notifications.success(`Documento ${doc.documentNumber} eliminado correctamente.`);
          this.panel.refrescar();
        },
        error: (error: unknown) => {
          if (!esApiError(error)) {
            this.notifications.error(mensajeDeError(error, 'No se pudo eliminar el documento.'));
          }
        },
      });
  }

  private abrirFormulario(documento: DocumentDetail | null, agregarPunto: boolean): void {
    this.dialog
      .open<DocumentoFormDialogComponent, DocumentoFormDialogData, DocumentDetail>(
        DocumentoFormDialogComponent,
        {
          data: { documento, agregarPunto },
          width: '672px',
          maxWidth: '95vw',
          maxHeight: '92dvh',
          autoFocus: 'first-tabbable',
        }
      )
      .afterClosed()
      .subscribe((guardado) => {
        if (guardado) {
          this.panel.refrescar();
        }
      });
  }
}
