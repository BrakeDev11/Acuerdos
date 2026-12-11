import { ComponentType } from '@angular/cdk/portal';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSlideToggle, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatTooltip } from '@angular/material/tooltip';
import { Observable } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { Route, Topic } from '@/app/core/models/catalogos.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { AdminService } from '../data-access/admin.service';
import { PanelAcuerdosStore } from '../data-access/panel-acuerdos.store';
import { tonoRuta } from '../presentacion.util';
import { AuditoriaAdminComponent } from './auditoria-admin.component';
import { cambiarActivoMateria, cambiarActivoRuta, siguienteOrden } from './catalogo.form';
import { MateriaFormDialogComponent, MateriaFormDialogData } from './materia-form-dialog.component';
import { RutaFormDialogComponent, RutaFormDialogData } from './ruta-form-dialog.component';

type Seccion = 'materias' | 'rutas' | 'auditoria';

function porOrden<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order);
}

/**
 * Administración del módulo (solo rol ADMIN, especificación §3 y §5.1): catálogos de materias y
 * rutas (crear, editar, activar o desactivar) y consulta de la auditoría.
 */
@Component({
  selector: 'jnj-administracion',
  imports: [
    AuditoriaAdminComponent,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatIcon,
    MatIconButton,
    MatProgressBar,
    MatSlideToggle,
    MatTooltip,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Administración del Módulo"
      subtitle="Catálogos de materias y rutas de la CPSN, e historial de cambios. Los elementos inactivos dejan de ofrecerse en los formularios, pero se conservan en los registros antiguos."
    >
      @switch (seccion()) {
        @case ('materias') {
          <button
            matButton="filled"
            type="button"
            class="jnj-boton-teal"
            (click)="editarMateria(null)"
          >
            <mat-icon svgIcon="plus" />
            Nueva Materia
          </button>
        }
        @case ('rutas') {
          <button
            matButton="filled"
            type="button"
            class="jnj-boton-teal"
            (click)="editarRuta(null)"
          >
            <mat-icon svgIcon="plus" />
            Nueva Ruta
          </button>
        }
      }
    </jnj-page-header>

    <mat-button-toggle-group
      class="self-start"
      aria-label="Sección de administración"
      hideSingleSelectionIndicator
      [value]="seccion()"
      (change)="seccion.set($event.value)"
    >
      <mat-button-toggle value="materias">Materias</mat-button-toggle>
      <mat-button-toggle value="rutas">Rutas / Destinos</mat-button-toggle>
      <mat-button-toggle value="auditoria">Auditoría</mat-button-toggle>
    </mat-button-toggle-group>

    @switch (seccion()) {
      @case ('materias') {
        @if (materias.isLoading()) {
          <mat-progress-bar
            mode="indeterminate"
            aria-label="Cargando materias"
          />
        }
        @if (materias.error()) {
          <div
            class="jnj-vacio"
            role="alert"
          >
            <span>No se pudo cargar el catálogo de materias.</span>
            <button
              matButton="outlined"
              type="button"
              (click)="materias.reload()"
            >
              Reintentar
            </button>
          </div>
        } @else {
          <div class="jnj-tarjeta overflow-x-auto">
            <table class="jnj-tabla-sesion jnj-tabla-admin">
              <thead>
                <tr>
                  <th
                    scope="col"
                    class="w-20"
                  >
                    Orden
                  </th>
                  <th scope="col">Materia</th>
                  <th
                    scope="col"
                    class="w-32"
                  >
                    Activa
                  </th>
                  <th
                    scope="col"
                    class="w-20"
                  >
                    <span class="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (m of listaMaterias(); track m.id) {
                  <tr [class.jnj-fila-inactiva]="!m.active">
                    <td>{{ m.order }}</td>
                    <td class="font-medium">{{ m.name }}</td>
                    <td>
                      <mat-slide-toggle
                        [checked]="m.active"
                        [disabled]="procesando() === 'materia-' + m.id"
                        [attr.aria-label]="(m.active ? 'Desactivar ' : 'Activar ') + m.name"
                        (change)="alternarMateria(m, $event)"
                      />
                    </td>
                    <td class="text-right">
                      <button
                        matIconButton
                        type="button"
                        matTooltip="Editar materia"
                        [attr.aria-label]="'Editar ' + m.name"
                        (click)="editarMateria(m)"
                      >
                        <mat-icon svgIcon="pencil" />
                      </button>
                    </td>
                  </tr>
                } @empty {
                  @if (materias.hasValue()) {
                    <tr>
                      <td
                        colspan="4"
                        class="py-8! text-center text-slate-500"
                      >
                        No hay materias registradas.
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        }
      }
      @case ('rutas') {
        @if (rutas.isLoading()) {
          <mat-progress-bar
            mode="indeterminate"
            aria-label="Cargando rutas"
          />
        }
        @if (rutas.error()) {
          <div
            class="jnj-vacio"
            role="alert"
          >
            <span>No se pudo cargar el catálogo de rutas.</span>
            <button
              matButton="outlined"
              type="button"
              (click)="rutas.reload()"
            >
              Reintentar
            </button>
          </div>
        } @else {
          <div class="jnj-tarjeta overflow-x-auto">
            <table class="jnj-tabla-sesion jnj-tabla-admin">
              <thead>
                <tr>
                  <th
                    scope="col"
                    class="w-20"
                  >
                    Orden
                  </th>
                  <th scope="col">Ruta / Destino</th>
                  <th scope="col">Flujo</th>
                  <th
                    scope="col"
                    class="w-32"
                  >
                    Activa
                  </th>
                  <th
                    scope="col"
                    class="w-20"
                  >
                    <span class="sr-only">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (r of listaRutas(); track r.code) {
                  <tr [class.jnj-fila-inactiva]="!r.active">
                    <td>{{ r.order }}</td>
                    <td>
                      <span
                        class="jnj-chip text-xs!"
                        data-forma="recta"
                        [attr.data-tono]="tonoRuta(r)"
                        >{{ r.label }}</span
                      >
                      <p class="mt-1 text-xs text-slate-500">
                        <span class="font-mono">{{ r.code }}</span> · {{ r.shortLabel }}
                      </p>
                    </td>
                    <td>
                      <div class="flex flex-wrap gap-1">
                        @if (r.requiresReferral) {
                          <span
                            class="jnj-chip text-[11px]!"
                            data-tono="AMBAR"
                            >Remisión SG</span
                          >
                        }
                        @if (r.requiresPlenary) {
                          <span
                            class="jnj-chip text-[11px]!"
                            data-tono="AZUL"
                            >Pleno</span
                          >
                        }
                        @if (r.requiresExecution) {
                          <span
                            class="jnj-chip text-[11px]!"
                            data-tono="TEAL"
                            >Ejecución</span
                          >
                        }
                        @if (!r.requiresReferral && !r.requiresPlenary && !r.requiresExecution) {
                          <span class="text-xs text-slate-400">Cierre sin etapas posteriores</span>
                        }
                      </div>
                    </td>
                    <td>
                      <mat-slide-toggle
                        [checked]="r.active"
                        [disabled]="procesando() === 'ruta-' + r.code"
                        [attr.aria-label]="(r.active ? 'Desactivar ' : 'Activar ') + r.label"
                        (change)="alternarRuta(r, $event)"
                      />
                    </td>
                    <td class="text-right">
                      <button
                        matIconButton
                        type="button"
                        matTooltip="Editar ruta"
                        [attr.aria-label]="'Editar ' + r.label"
                        (click)="editarRuta(r)"
                      >
                        <mat-icon svgIcon="pencil" />
                      </button>
                    </td>
                  </tr>
                } @empty {
                  @if (rutas.hasValue()) {
                    <tr>
                      <td
                        colspan="5"
                        class="py-8! text-center text-slate-500"
                      >
                        No hay rutas registradas.
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        }
      }
      @case ('auditoria') {
        <jnj-auditoria-admin />
      }
    }
  `,
})
export default class AdministracionComponent {
  private readonly admin = inject(AdminService);
  private readonly catalogos = inject(CatalogosService);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);

  protected readonly tonoRuta = tonoRuta;
  protected readonly seccion = signal<Seccion>('materias');
  /** Elemento cuyo estado activo se está guardando (evita dobles clics). */
  protected readonly procesando = signal<string | null>(null);
  private readonly cambios = signal(0);

  protected readonly materias = rxResource({
    params: () => this.cambios(),
    stream: () => this.admin.listarMaterias(),
  });
  protected readonly rutas = rxResource({
    params: () => this.cambios(),
    stream: () => this.admin.listarRutas(),
  });

  protected readonly listaMaterias = computed(() =>
    this.materias.hasValue() ? porOrden(this.materias.value()) : []
  );
  protected readonly listaRutas = computed(() =>
    this.rutas.hasValue() ? porOrden(this.rutas.value()) : []
  );

  /**
   * Abre el formulario de materia.
   * @param materia Materia a editar, o `null` para registrar una nueva con el orden siguiente al último.
   */
  protected editarMateria(materia: Topic | null): void {
    this.abrir<MateriaFormDialogComponent, MateriaFormDialogData>(MateriaFormDialogComponent, {
      materia,
      orden: siguienteOrden(this.listaMaterias()),
    });
  }

  /**
   * Abre el formulario de ruta.
   * @param ruta Ruta a editar, o `null` para registrar una nueva con el orden siguiente al último.
   */
  protected editarRuta(ruta: Route | null): void {
    this.abrir<RutaFormDialogComponent, RutaFormDialogData>(RutaFormDialogComponent, {
      ruta,
      orden: siguienteOrden(this.listaRutas()),
    });
  }

  /**
   * Activa o desactiva una materia desde su interruptor; si el backend rechaza el cambio, el
   * interruptor vuelve a su posición anterior.
   * @param materia Materia a cambiar.
   * @param evento Evento del interruptor, con el nuevo estado.
   */
  protected async alternarMateria(materia: Topic, evento: MatSlideToggleChange): Promise<void> {
    const activo = evento.checked;
    await this.alternar(
      `materia-${materia.id}`,
      `la materia "${materia.name}"`,
      activo,
      this.admin.actualizarMateria(materia.id, cambiarActivoMateria(materia, activo)),
      () => (evento.source.checked = !activo)
    );
  }

  /**
   * Activa o desactiva una ruta desde su interruptor; si el backend rechaza el cambio, el
   * interruptor vuelve a su posición anterior.
   * @param ruta Ruta a cambiar.
   * @param evento Evento del interruptor, con el nuevo estado.
   */
  protected async alternarRuta(ruta: Route, evento: MatSlideToggleChange): Promise<void> {
    const activo = evento.checked;
    await this.alternar(
      `ruta-${ruta.code}`,
      `la ruta "${ruta.label}"`,
      activo,
      this.admin.actualizarRuta(ruta.code, cambiarActivoRuta(ruta, activo)),
      () => (evento.source.checked = !activo)
    );
  }

  /** Activa o desactiva un elemento; al desactivar pide confirmación. */
  private async alternar(
    clave: string,
    nombre: string,
    activo: boolean,
    peticion: Observable<unknown>,
    revertir: () => void
  ): Promise<void> {
    const confirmado =
      activo ||
      (await this.confirm.confirmar({
        titulo: 'Desactivar elemento',
        mensaje: `¿Desactivar ${nombre}? Dejará de ofrecerse en los formularios nuevos; los registros que ya la usan no cambian.`,
        textoConfirmar: 'Desactivar',
        tipo: 'peligro',
      }));
    if (!confirmado) {
      // El interruptor ya cambió en pantalla: se devuelve a su posición.
      revertir();
      return;
    }
    this.procesando.set(clave);
    peticion.subscribe({
      next: () => {
        this.procesando.set(null);
        this.notifications.success(`Se ${activo ? 'activó' : 'desactivó'} ${nombre}.`);
        this.trasGuardar();
      },
      error: () => {
        // El interceptor ya avisó el error.
        this.procesando.set(null);
        revertir();
      },
    });
  }

  private abrir<C, D>(componente: ComponentType<C>, data: D): void {
    this.dialog
      .open<C, D, unknown>(componente, {
        data,
        width: '560px',
        maxWidth: '95vw',
        maxHeight: '92dvh',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((guardado) => {
        if (guardado) {
          this.trasGuardar();
        }
      });
  }

  /** Recarga las tablas, los catálogos de los formularios y la matriz (etiquetas de ruta). */
  private trasGuardar(): void {
    this.cambios.update((n) => n + 1);
    void this.catalogos.recargar().catch(() => undefined);
    this.panel.refrescar();
  }
}
