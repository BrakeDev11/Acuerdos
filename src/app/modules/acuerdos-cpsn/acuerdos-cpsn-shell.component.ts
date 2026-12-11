import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error.util';
import { Stage } from '@/app/core/models/seguimiento.model';
import { Permission } from '@/app/core/models/usuario-sesion.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { KpiCardComponent, TonoKpi } from '@/app/shared/components/kpi-card/kpi-card.component';
import { guardarArchivo } from '@/app/shared/utils/descarga.util';
import { PanelAcuerdosStore } from './data-access/panel-acuerdos.store';
import { SeguimientoService } from './data-access/seguimiento.service';

type TarjetaKpi = {
  /** Estado que aplica como filtro; `null` quita el filtro. */
  estado: Stage | null;
  etiqueta: string;
  tono: TonoKpi;
  icono: string;
};

/** Indicadores del prototipo, en su orden. */
const TARJETAS: readonly TarjetaKpi[] = [
  { estado: null, etiqueta: 'Total Puntos / Acuerdos', tono: 'CELESTE', icono: 'layers' },
  { estado: 'PENDING_CPSN', etiqueta: 'Pendientes de CPSN', tono: 'ROJO', icono: 'clock' },
  { estado: 'PENDING_PLENARY', etiqueta: 'Pendientes de Pleno', tono: 'AMBAR', icono: 'landmark' },
  { estado: 'PENDING_EXECUTION', etiqueta: 'En Ejecución', tono: 'AZUL', icono: 'cog' },
  {
    estado: 'IMPLEMENTED',
    etiqueta: 'Implementados / Cierre',
    tono: 'VERDE',
    icono: 'circle-check',
  },
];

type Pestana = { ruta: string; etiqueta: string; icono: string; permiso?: Permission };

const PESTANAS: readonly Pestana[] = [
  { ruta: '/seguimiento', etiqueta: 'Matriz de Seguimiento', icono: 'table-2' },
  { ruta: '/documentos', etiqueta: 'Documentos DSN', icono: 'file-text' },
  { ruta: '/sesiones-cpsn', etiqueta: 'Sesiones CPSN', icono: 'users-round' },
  { ruta: '/sesiones-pleno', etiqueta: 'Sesiones Pleno', icono: 'landmark' },
  { ruta: '/repositorio', etiqueta: 'Repositorio DSN', icono: 'folder-open' },
  {
    ruta: '/administracion',
    etiqueta: 'Administración',
    icono: 'shield-check',
    permiso: 'canAdminister',
  },
  {
    ruta: '/accesos',
    etiqueta: 'Gestión de Accesos',
    icono: 'user-cog',
    permiso: 'canAdminister',
  },
];

/**
 * Contenedor de las pantallas del módulo, como el prototipo aprobado: banda azul marino con el
 * título y "Exportar matriz", los cinco indicadores que filtran la matriz y la tarjeta con
 * pestañas (cada pestaña es una ruta, sincronizada con el menú lateral).
 */
@Component({
  selector: 'jnj-acuerdos-cpsn-shell',
  imports: [KpiCardComponent, MatButton, MatIcon, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <section class="jnj-banda">
      <div>
        <div class="flex items-center gap-2">
          <h1 class="jnj-banda-titulo">Seguimiento de Acuerdos de la CPSN</h1>
          <span class="jnj-banda-periodo hidden md:inline-flex">{{ textoPeriodo() }}</span>
        </div>
        <p class="jnj-banda-subtitulo">
          Trazabilidad integral: Documento DSN → Sesión CPSN (3) → Remisión SG → Pleno JNJ (7) →
          Ejecución
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button
          matButton="filled"
          type="button"
          class="jnj-boton-teal"
          title="Descarga la matriz con los filtros aplicados en Excel (.xlsx)"
          [disabled]="exportando()"
          (click)="exportar()"
        >
          <mat-icon svgIcon="file-spreadsheet" />
          {{ exportando() ? 'Exportando…' : 'Exportar Matriz' }}
        </button>
      </div>
    </section>

    <section
      class="grid grid-cols-2 gap-3 lg:grid-cols-5"
      aria-label="Indicadores"
    >
      @for (tarjeta of tarjetas; track tarjeta.etiqueta) {
        <jnj-kpi-card
          [etiqueta]="tarjeta.etiqueta"
          [valor]="valorKpi(tarjeta.estado)"
          [detalle]="detalleKpi(tarjeta.estado)"
          [tono]="tarjeta.tono"
          [icono]="tarjeta.icono"
          [activo]="tarjeta.estado !== null && panel.estado() === tarjeta.estado"
          (seleccionado)="seleccionarKpi(tarjeta.estado)"
        />
      }
    </section>

    <section class="jnj-pestanas-tarjeta">
      <div class="jnj-pestanas-barra">
        <nav
          class="flex items-center gap-1 overflow-x-auto"
          aria-label="Pantallas del módulo"
        >
          @for (pestana of pestanas(); track pestana.ruta) {
            <a
              class="jnj-pestana"
              routerLinkActive="jnj-pestana-activa"
              ariaCurrentWhenActive="page"
              [routerLink]="pestana.ruta"
            >
              <mat-icon
                class="size-4"
                [svgIcon]="pestana.icono"
              />
              {{ pestana.etiqueta }}
            </a>
          }
        </nav>
        @if (enMatriz()) {
          <span class="jnj-texto-secundario hidden pb-2 text-xs md:inline">
            Clic en cualquier fila para abrir trazabilidad
          </span>
        }
      </div>
      <div class="jnj-pestanas-cuerpo">
        <router-outlet />
      </div>
    </section>
  `,
})
export default class AcuerdosCpsnShellComponent {
  protected readonly panel = inject(PanelAcuerdosStore);
  private readonly seguimiento = inject(SeguimientoService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tarjetas = TARJETAS;
  private readonly auth = inject(AuthService);
  /** Pestañas visibles; Administración y Gestión de accesos solo para el rol ADMIN. */
  protected readonly pestanas = computed(() =>
    PESTANAS.filter((p) => !p.permiso || this.auth.tienePermiso(p.permiso))
  );
  protected readonly exportando = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map(() => this.router.url)
    ),
    { initialValue: this.router.url }
  );
  protected readonly enMatriz = computed(() => this.url().startsWith('/seguimiento'));

  protected readonly textoPeriodo = computed(() => {
    const periodo = this.panel.periodo();
    return periodo === null ? 'Todos los períodos' : `Período ${periodo}`;
  });

  /**
   * Cifra de un indicador.
   * @param estado Etapa del indicador, o `null` para el total.
   * @returns Cifra, `null` mientras carga o `undefined` si falló la consulta.
   */
  protected valorKpi(estado: Stage | null): number | null | undefined {
    const kpis = this.panel.kpis;
    if (kpis.error()) {
      return undefined;
    }
    if (!kpis.hasValue()) {
      return null;
    }
    const valor = kpis.value();
    if (estado === null) {
      return valor.totalPoints;
    }
    // Como el prototipo, la última tarjeta suma implementados y cierres.
    return estado === 'IMPLEMENTED'
      ? valor.byStage.IMPLEMENTED + valor.byStage.CLOSED_ACKNOWLEDGED
      : valor.byStage[estado];
  }

  /**
   * Texto de apoyo bajo la cifra.
   * @param estado Etapa del indicador, o `null` para el total.
   * @returns Texto del prototipo para esa tarjeta.
   */
  protected detalleKpi(estado: Stage | null): string {
    const kpis = this.panel.kpis.hasValue() ? this.panel.kpis.value() : null;
    switch (estado) {
      case null:
        return kpis ? `${kpis.totalDocuments} documentos DSN` : 'Documentos DSN';
      case 'PENDING_CPSN':
        return 'Por agendar / votar';
      case 'PENDING_PLENARY':
        return 'Remitidos o por remitir';
      case 'PENDING_EXECUTION':
        return 'Aprobados por cumplir';
      default:
        return kpis
          ? `${kpis.byStage.IMPLEMENTED} impl. · ${kpis.byStage.CLOSED_ACKNOWLEDGED} cierre/conoc.`
          : 'Implementados y cierres';
    }
  }

  /** Aplica el filtro del indicador y muestra la matriz, como en el prototipo. */
  protected seleccionarKpi(estado: Stage | null): void {
    this.panel.estado.set(estado);
    if (!this.enMatriz()) {
      void this.router.navigate(['/seguimiento']);
    }
  }

  /** Descarga la matriz en .xlsx con los filtros aplicados (RF-SSA-SEG-010). */
  protected exportar(): void {
    this.exportando.set(true);
    this.seguimiento
      .exportar('xlsx', this.panel.filtros())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (archivo) => {
          guardarArchivo(archivo);
          this.exportando.set(false);
          this.notifications.success('Matriz exportada en formato compatible con Excel (.xlsx).');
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
}
