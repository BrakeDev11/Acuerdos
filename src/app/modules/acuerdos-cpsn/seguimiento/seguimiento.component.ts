import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatFormField, MatLabel, MatPrefix, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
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
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error';
import { Media } from '@/app/core/media';
import { PageRequest } from '@/app/core/models/page.model';
import {
  EstadoEtapa,
  FormatoExportacion,
  SeguimientoFiltros,
  TrazaPuntoFila,
} from '@/app/core/models/seguimiento.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { EstadoBadgeComponent } from '@/app/shared/components/estado-badge/estado-badge.component';
import { KpiCardComponent, TonoKpi } from '@/app/shared/components/kpi-card/kpi-card.component';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { SemaforoDotComponent } from '@/app/shared/components/semaforo-dot/semaforo-dot.component';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { guardarArchivo } from '@/app/shared/utils/descarga';
import { SeguimientoService } from '../data-access/seguimiento.service';
import { TrazaDrawerComponent, TrazaDrawerData } from './traza-drawer.component';

type TarjetaKpi = {
  estado: EstadoEtapa | null;
  etiqueta: string;
  tono: TonoKpi;
  icono: string;
};

/** Tarjetas KPI; cada una aplica su estado como filtro (la primera los quita). */
const TARJETAS: readonly TarjetaKpi[] = [
  { estado: null, etiqueta: 'Total de puntos', tono: 'AZUL', icono: 'list' },
  { estado: 'PENDIENTE_CPSN', etiqueta: 'Pendientes de CPSN', tono: 'ROJO', icono: 'users-round' },
  { estado: 'PENDIENTE_PLENO', etiqueta: 'Pendientes de Pleno', tono: 'ROJO', icono: 'landmark' },
  { estado: 'PENDIENTE_EJECUCION', etiqueta: 'En ejecución', tono: 'AMBAR', icono: 'clock' },
  { estado: 'IMPLEMENTADO', etiqueta: 'Implementados', tono: 'VERDE', icono: 'circle-check' },
  {
    estado: 'CIERRE_CONOCIMIENTO',
    etiqueta: 'Cierre / Conocimiento',
    tono: 'GRIS',
    icono: 'archive',
  },
];

const TODOS = 'TODOS';
const COLUMNAS = ['documento', 'asunto', 'cpsn', 'pleno', 'estado', 'acciones'] as const;
const ORDEN_INICIAL: Sort = { active: 'documentoFecha', direction: 'desc' };
const TAMANO_INICIAL = 20;

/** Años que se ofrecen en el filtro de período (el actual y los cuatro anteriores). */
function periodosDisponibles(anioActual: number = new Date().getFullYear()): number[] {
  return Array.from({ length: 5 }, (_, i) => anioActual - i);
}

/**
 * Matriz de seguimiento: una fila por punto con su semáforo, KPIs que filtran, filtros por
 * período, estado, ruta y texto, exportación y panel de trazabilidad (especificación §6.3).
 *
 * Los estados vienen calculados por el backend (`v_traza_punto`); aquí solo se muestran.
 */
@Component({
  selector: 'jnj-seguimiento',
  imports: [
    EstadoBadgeComponent,
    EtiquetaCatalogoPipe,
    FechaPePipe,
    KpiCardComponent,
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
    MatIconButton,
    MatInput,
    MatLabel,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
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
    MatSuffix,
    MatTable,
    MatTooltip,
    PageHeaderComponent,
    SemaforoDotComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  templateUrl: './seguimiento.component.html',
})
export default class SeguimientoComponent {
  private readonly seguimiento = inject(SeguimientoService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly media = inject(Media);
  private readonly destroyRef = inject(DestroyRef);

  /** Punto cuyo panel está abierto (`?punto=123`, enlazado por el router). */
  readonly punto = input<string>();

  /** Valor de la opción "Todos" (Material no muestra la etiqueta de una opción `null`). */
  protected readonly todos = TODOS;
  protected readonly tarjetas = TARJETAS;
  protected readonly columnas = COLUMNAS;
  protected readonly periodos = periodosDisponibles();
  protected readonly estadosEtapa = computed(() => this.catalogos.catalogos()?.estadosEtapa ?? []);
  protected readonly rutas = this.catalogos.rutasActivas;
  protected readonly esMovil = computed(() => this.media.match('(max-width: 767.98px)')());

  // Filtros
  protected readonly periodo = signal<number | null>(null);
  protected readonly estado = signal<EstadoEtapa | null>(null);
  protected readonly ruta = signal<string | null>(null);
  protected readonly texto = signal('');
  private readonly q = toSignal(
    toObservable(this.texto).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' }
  );

  protected readonly filtros = computed<SeguimientoFiltros>(() => ({
    periodo: this.periodo(),
    estado: this.estado(),
    ruta: this.ruta(),
    q: this.q(),
  }));
  protected readonly hayFiltros = computed(() => {
    const f = this.filtros();
    return f.periodo !== null || f.estado !== null || f.ruta !== null || this.texto() !== '';
  });

  // Paginación y orden: al cambiar un filtro se vuelve a la primera página.
  protected readonly orden = signal<Sort>(ORDEN_INICIAL);
  protected readonly tamano = signal(TAMANO_INICIAL);
  protected readonly pagina = linkedSignal({
    source: () => ({ filtros: this.filtros(), orden: this.orden(), tamano: this.tamano() }),
    computation: () => 0,
  });

  protected readonly filas = rxResource({
    params: () => ({
      filtros: this.filtros(),
      pagina: {
        page: this.pagina(),
        size: this.tamano(),
        sort: parametroOrden(this.orden()),
      } satisfies PageRequest,
    }),
    stream: ({ params }) => this.seguimiento.listar(params.filtros, params.pagina),
  });

  protected readonly kpis = rxResource({
    params: () => ({ periodo: this.periodo() }),
    stream: ({ params }) => this.seguimiento.kpis(params.periodo),
  });

  protected readonly contenido = computed(() =>
    this.filas.hasValue() ? this.filas.value().content : []
  );
  protected readonly total = computed(() =>
    this.filas.hasValue() ? this.filas.value().totalElements : 0
  );
  protected readonly exportando = signal(false);

  private drawerRef: MatDialogRef<TrazaDrawerComponent> | null = null;
  private puntoAbierto: number | null = null;

  constructor() {
    // El panel se abre a partir de ?punto= para poder compartir el enlace directo a un punto.
    effect(() => {
      const id = Number(this.punto());
      untracked(() => (Number.isInteger(id) && id > 0 ? this.abrirPanel(id) : this.cerrarPanel()));
    });
  }

  /**
   * Valor de una tarjeta KPI.
   * @param estado Etapa de la tarjeta, o `null` para el total.
   * @returns Cifra, `null` mientras carga o `undefined` si falló la consulta.
   */
  protected valorKpi(estado: EstadoEtapa | null): number | null | undefined {
    if (this.kpis.error()) {
      return undefined;
    }
    if (!this.kpis.hasValue()) {
      return null;
    }
    const kpis = this.kpis.value();
    return estado === null ? kpis.totalPuntos : kpis.porEstado[estado];
  }

  /**
   * Convierte la opción "Todos" de un selector en `null` (sin filtro).
   * @param valor Valor elegido en el selector.
   * @returns El valor, o `null` si se eligió "Todos".
   */
  protected sinTodos<T>(valor: T | typeof TODOS): T | null {
    return valor === TODOS ? null : valor;
  }

  protected seleccionarKpi(estado: EstadoEtapa | null): void {
    this.estado.set(this.estado() === estado ? null : estado);
  }

  protected limpiarFiltros(): void {
    this.periodo.set(null);
    this.estado.set(null);
    this.ruta.set(null);
    this.texto.set('');
  }

  protected alBuscar(evento: Event): void {
    this.texto.set((evento.target as HTMLInputElement).value);
  }

  protected alOrdenar(orden: Sort): void {
    this.orden.set(orden.direction ? orden : ORDEN_INICIAL);
  }

  protected alPaginar(evento: PageEvent): void {
    if (evento.pageSize !== this.tamano()) {
      this.tamano.set(evento.pageSize);
      return;
    }
    this.pagina.set(evento.pageIndex);
  }

  protected etiquetaCortaRuta(codigo: string | null): string | null {
    if (!codigo) {
      return null;
    }
    return this.catalogos.rutas().find((ruta) => ruta.codigo === codigo)?.etiquetaCorta ?? codigo;
  }

  protected verTraza(fila: TrazaPuntoFila): void {
    void this.router.navigate([], {
      queryParams: { punto: fila.puntoId },
      queryParamsHandling: 'merge',
    });
  }

  protected exportar(formato: FormatoExportacion): void {
    this.exportando.set(true);
    this.seguimiento
      .exportar(formato, this.filtros())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (archivo) => {
          guardarArchivo(archivo);
          this.exportando.set(false);
          this.notifications.success(`Se descargó ${archivo.nombre}.`);
        },
        error: (error: unknown) => {
          this.exportando.set(false);
          // El interceptor ya avisa los errores de la API; esto cubre fallas locales.
          if (!esApiError(error)) {
            this.notifications.error(mensajeDeError(error, 'No se pudo exportar la matriz.'));
          }
        },
      });
  }

  private abrirPanel(puntoId: number): void {
    // El mismo punto ya está abierto: no se vuelve a abrir ni a consultar.
    if (this.drawerRef && this.puntoAbierto === puntoId) {
      return;
    }
    this.drawerRef?.close();
    this.puntoAbierto = puntoId;
    const fila = this.contenido().find((item) => item.puntoId === puntoId) ?? null;
    this.drawerRef = this.dialog.open<TrazaDrawerComponent, TrazaDrawerData>(TrazaDrawerComponent, {
      data: { puntoId, fila },
      position: { right: '0', top: '0' },
      height: '100dvh',
      width: '480px',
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
