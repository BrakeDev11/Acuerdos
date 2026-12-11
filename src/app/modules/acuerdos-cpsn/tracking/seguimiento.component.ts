import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatFormField, MatPrefix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatSort, MatSortHeader, Sort } from '@angular/material/sort';
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef,
  MatHeaderRow,
  MatHeaderRowDef,
  MatNoDataRow,
  MatRow,
  MatRowDef,
  MatTable,
} from '@angular/material/table';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { Media } from '@/app/core/media';
import { PageRequest } from '@/app/core/models/page.model';
import { TracePoint } from '@/app/core/models/seguimiento.model';
import { EstadoBadgeComponent } from '@/app/shared/components/status-badge/estado-badge.component';
import { SemaforoDotComponent } from '@/app/shared/components/traffic-light-dot/semaforo-dot.component';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { PanelAcuerdosStore, periodosDisponibles } from '../data-access/panel-acuerdos.store';
import { SeguimientoService } from '../data-access/seguimiento.service';
import {
  celdaPleno,
  chipSentidoCpsn,
  esSinVoto,
  tonoRuta,
  VOTACION_SIN_MOSTRAR,
} from '../presentacion.util';
import { TrazaDrawerComponent, TrazaDrawerData } from './traza-drawer.component';

const TODOS = 'TODOS';
const COLUMNAS = ['documento', 'asunto', 'cpsn', 'pleno', 'estado', 'acciones'] as const;
const ORDEN_INICIAL: Sort = { active: 'documentDate', direction: 'desc' };
const TAMANO_INICIAL = 20;

/**
 * Matriz de seguimiento del prototipo: una fila por punto con su paso por la CPSN, el Pleno y la
 * ejecución; filtros por período, estado, ruta y texto; clic en la fila abre la trazabilidad.
 *
 * Los filtros viven en `PanelAcuerdosStore` porque los indicadores y la exportación de la banda
 * superior los comparten. Los estados vienen calculados por el backend (`v_traza_punto`).
 */
@Component({
  selector: 'jnj-seguimiento',
  imports: [
    EstadoBadgeComponent,
    EtiquetaCatalogoPipe,
    FechaPePipe,
    MatButton,
    MatCell,
    MatCellDef,
    MatColumnDef,
    MatFormField,
    MatHeaderCell,
    MatHeaderCellDef,
    MatHeaderRow,
    MatHeaderRowDef,
    MatIcon,
    MatInput,
    MatNoDataRow,
    MatOption,
    MatPaginator,
    MatPrefix,
    MatProgressBar,
    MatRow,
    MatRowDef,
    MatSelect,
    MatSort,
    MatSortHeader,
    MatTable,
    MatTooltip,
    SemaforoDotComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  templateUrl: './seguimiento.component.html',
})
export default class SeguimientoComponent {
  private readonly seguimiento = inject(SeguimientoService);
  private readonly catalogos = inject(CatalogosService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly media = inject(Media);
  protected readonly panel = inject(PanelAcuerdosStore);

  /** Punto cuyo panel está abierto (`?punto=&lt;uuid>`, enlazado por el router). */
  readonly punto = input<string>();

  /** Valor de la opción "Todos" (Material no muestra la etiqueta de una opción `null`). */
  protected readonly todos = TODOS;
  protected readonly columnas = COLUMNAS;
  protected readonly periodos = periodosDisponibles();
  protected readonly estadosEtapa = computed(() => this.catalogos.catalogos()?.stages ?? []);
  protected readonly rutas = this.catalogos.rutasActivas;
  protected readonly esMovil = computed(() => this.media.match('(max-width: 767.98px)')());

  protected readonly chipSentidoCpsn = chipSentidoCpsn;
  protected readonly esSinVoto = esSinVoto;
  protected readonly celdaPleno = celdaPleno;

  // Paginación y orden: al cambiar un filtro se vuelve a la primera página.
  protected readonly orden = signal<Sort>(ORDEN_INICIAL);
  protected readonly tamano = signal(TAMANO_INICIAL);
  protected readonly pagina = linkedSignal({
    source: () => ({ filtros: this.panel.filtros(), orden: this.orden(), tamano: this.tamano() }),
    computation: () => 0,
  });

  protected readonly filas = rxResource({
    params: () => ({
      filtros: this.panel.filtros(),
      version: this.panel.version(),
      pagina: {
        page: this.pagina(),
        size: this.tamano(),
        sort: parametroOrden(this.orden()),
      } satisfies PageRequest,
    }),
    stream: ({ params }) => this.seguimiento.listar(params.filtros, params.pagina),
  });

  protected readonly contenido = computed(() =>
    this.filas.hasValue() ? this.filas.value().content : []
  );
  protected readonly total = computed(() =>
    this.filas.hasValue() ? this.filas.value().totalElements : 0
  );
  /** Total de puntos sin los filtros de la matriz ("Mostrando X de Y"), según los indicadores. */
  protected readonly totalGeneral = computed(() =>
    this.panel.kpis.hasValue() ? this.panel.kpis.value().totalPoints : null
  );
  protected readonly votacionSinMostrar = VOTACION_SIN_MOSTRAR;

  private drawerRef: MatDialogRef<TrazaDrawerComponent> | null = null;
  private puntoAbierto: string | null = null;

  constructor() {
    // El panel se abre a partir de ?punto= para poder compartir el enlace directo a un punto.
    effect(() => {
      const id = this.punto()?.trim();
      untracked(() => (id ? this.abrirPanel(id) : this.cerrarPanel()));
    });
  }

  /**
   * Convierte la opción "Todos" de un selector en `null` (sin filtro).
   * @param valor Valor elegido en el selector.
   * @returns El valor, o `null` si se eligió "Todos".
   */
  protected sinTodos<T>(valor: T | typeof TODOS): T | null {
    return valor === TODOS ? null : valor;
  }

  /** Actualiza el texto de búsqueda mientras se escribe. */
  protected alBuscar(evento: Event): void {
    this.panel.texto.set((evento.target as HTMLInputElement).value);
  }

  /** Cambia el orden de la tabla; al quitar el orden vuelve al inicial. */
  protected alOrdenar(orden: Sort): void {
    this.orden.set(orden.direction ? orden : ORDEN_INICIAL);
  }

  /**
   * Cambia de página. Si cambió el tamaño de página solo se guarda el tamaño: la página
   * vuelve sola a la primera.
   */
  protected alPaginar(evento: PageEvent): void {
    if (evento.pageSize !== this.tamano()) {
      this.tamano.set(evento.pageSize);
      return;
    }
    this.pagina.set(evento.pageIndex);
  }

  /** Nombre corto de la ruta para la tabla, o el código si no está en el catálogo. */
  protected etiquetaCortaRuta(codigo: string | null): string | null {
    if (!codigo) {
      return null;
    }
    return this.catalogos.ruta(codigo)?.shortLabel ?? codigo;
  }

  /** Tono del chip de la ruta según las banderas del catálogo. */
  protected tonoRutaCodigo(codigo: string | null) {
    return tonoRuta(this.catalogos.ruta(codigo));
  }

  /**
   * Abre la traza del punto poniendo su id en la URL (`?punto=`), sin perder los demás parámetros.
   * @param fila Fila de la tabla.
   */
  protected verTraza(fila: TracePoint): void {
    void this.router.navigate([], {
      queryParams: { punto: fila.pointId },
      queryParamsHandling: 'merge',
    });
  }

  private abrirPanel(puntoId: string): void {
    // El mismo punto ya está abierto: no se vuelve a abrir ni a consultar.
    if (this.drawerRef && this.puntoAbierto === puntoId) {
      return;
    }
    this.drawerRef?.close();
    this.puntoAbierto = puntoId;
    const fila = this.contenido().find((item) => item.pointId === puntoId) ?? null;
    this.drawerRef = this.dialog.open<TrazaDrawerComponent, TrazaDrawerData>(TrazaDrawerComponent, {
      data: { puntoId, fila },
      position: { right: '0', top: '0' },
      height: '100dvh',
      width: '672px',
      maxWidth: '100vw',
      panelClass: 'jnj-drawer',
      autoFocus: 'dialog',
    });

    const ref = this.drawerRef;
    ref.afterClosed().subscribe(() => {
      if (this.drawerRef !== ref) {
        return;
      }
      this.drawerRef = null;
      this.puntoAbierto = null;
      void this.router.navigate([], {
        queryParams: { punto: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  }

  private cerrarPanel(): void {
    const ref = this.drawerRef;
    this.drawerRef = null;
    this.puntoAbierto = null;
    ref?.close();
  }
}

/**
 * Convierte el orden de `MatSort` en el parámetro `sort` de la API.
 * @param orden Columna y dirección.
 * @returns `campo,asc|desc`, o `undefined` sin orden.
 */
function parametroOrden(orden: Sort): PageRequest['sort'] {
  return orden.direction ? `${orden.active},${orden.direction}` : undefined;
}
