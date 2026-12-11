import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatAutocomplete, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import {
  MatDatepicker,
  MatDatepickerInput,
  MatDatepickerToggle,
} from '@angular/material/datepicker';
import { MatFormField, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { AuditEntry, AuditFilters } from '@/app/core/models/admin.model';
import { FechaPePipe, fechaIso } from '@/app/shared/pipes/fecha-pe.pipe';
import { AdminService } from '../data-access/admin.service';
import {
  DetalleAuditoria,
  detalleAuditoria,
  etiquetaOperacion,
  etiquetaTabla,
  ipLegible,
  tonoAccion,
  TraductorAuditoria,
} from './auditoria.util';

/**
 * Tablas auditadas que se ofrecen en el filtro. `trx_ejecucion` y `trx_archivo` están confirmadas
 * por el backend; las demás siguen el mismo patrón (el campo acepta también cualquier texto).
 */
const TABLAS: readonly { codigo: string; etiqueta: string }[] = [
  'trx_documento',
  'trx_punto',
  'trx_sesion_cpsn',
  'trx_acuerdo_cpsn',
  'trx_remision_sg',
  'trx_sesion_pleno',
  'trx_acuerdo_pleno',
  'trx_memorando_sg',
  'trx_ejecucion',
  'trx_archivo',
  'cat_materia',
  'cat_ruta_cpsn',
].map((codigo) => ({ codigo, etiqueta: etiquetaTabla(codigo) }));

const SIN_FILTROS: AuditFilters = {
  table: null,
  recordId: null,
  user: null,
  from: null,
  to: null,
};

const TAMANO_PAGINA = 20;

/** Historial de cambios del módulo (`GET /admin/audit`), paginado y con filtros. */
@Component({
  selector: 'jnj-auditoria-admin',
  imports: [
    FechaPePipe,
    MatAutocomplete,
    MatAutocompleteTrigger,
    MatButton,
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatFormField,
    MatIcon,
    MatInput,
    MatLabel,
    MatOption,
    MatPaginator,
    MatProgressBar,
    MatSuffix,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3' },
  template: `
    <form
      class="jnj-filtros grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_8rem_9.5rem_9.5rem_auto]"
      novalidate
      [formGroup]="form"
      (ngSubmit)="buscar()"
    >
      <mat-form-field subscriptSizing="dynamic">
        <mat-label>Tipo de registro</mat-label>
        <input
          matInput
          formControlName="tabla"
          autocomplete="off"
          [matAutocomplete]="listaTablas"
        />
        <mat-autocomplete
          #listaTablas="matAutocomplete"
          [displayWith]="mostrarTabla"
        >
          @for (t of tablas; track t.codigo) {
            <mat-option [value]="t.codigo">{{ t.etiqueta }}</mat-option>
          }
        </mat-autocomplete>
      </mat-form-field>
      <mat-form-field subscriptSizing="dynamic">
        <mat-label>Usuario</mat-label>
        <input
          matInput
          formControlName="usuario"
          autocomplete="off"
        />
      </mat-form-field>
      <mat-form-field subscriptSizing="dynamic">
        <mat-label>Código del registro</mat-label>
        <input
          matInput
          formControlName="registroId"
          autocomplete="off"
        />
      </mat-form-field>
      <mat-form-field subscriptSizing="dynamic">
        <mat-label>Desde</mat-label>
        <input
          matInput
          formControlName="desde"
          placeholder="dd/mm/aaaa"
          [matDatepicker]="selectorDesde"
        />
        <mat-datepicker-toggle
          matIconSuffix
          [for]="selectorDesde"
        />
        <mat-datepicker #selectorDesde />
      </mat-form-field>
      <mat-form-field subscriptSizing="dynamic">
        <mat-label>Hasta</mat-label>
        <input
          matInput
          formControlName="hasta"
          placeholder="dd/mm/aaaa"
          [matDatepicker]="selectorHasta"
        />
        <mat-datepicker-toggle
          matIconSuffix
          [for]="selectorHasta"
        />
        <mat-datepicker #selectorHasta />
      </mat-form-field>
      <div class="flex gap-2">
        <button
          matButton="filled"
          type="submit"
        >
          <mat-icon svgIcon="search" />
          Buscar
        </button>
        <button
          matButton="outlined"
          type="button"
          (click)="limpiar()"
        >
          Limpiar
        </button>
      </div>
    </form>

    @if (registros.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando auditoría"
      />
    }

    @if (registros.error()) {
      <div
        class="jnj-vacio"
        role="alert"
      >
        <span>No se pudo consultar la auditoría.</span>
        <button
          matButton="outlined"
          type="button"
          (click)="registros.reload()"
        >
          Reintentar
        </button>
      </div>
    } @else if (registros.hasValue()) {
      @let pagina = registros.value();
      <div class="jnj-tarjeta overflow-x-auto">
        <table class="jnj-tabla-sesion jnj-tabla-auditoria">
          <thead>
            <tr>
              <th scope="col">Fecha y hora</th>
              <th scope="col">Usuario</th>
              <th scope="col">IP de origen</th>
              <th scope="col">Operación</th>
              <th scope="col">Registro afectado</th>
              <th scope="col">Detalle</th>
            </tr>
          </thead>
          <tbody>
            @for (r of pagina.content; track r.id) {
              <tr>
                <td class="whitespace-nowrap">{{ r.eventAt | jnjFecha: 'hora' }}</td>
                <td class="font-medium">{{ r.user }}</td>
                <td class="font-mono text-xs whitespace-nowrap">
                  {{ ipLegible(r.sourceIp) ?? '—' }}
                </td>
                <td>
                  <span
                    class="jnj-chip text-[11px]!"
                    [attr.data-tono]="tonoAccion(r.action)"
                    >{{ etiquetaOperacion(r.action) }}</span
                  >
                </td>
                <td>
                  <span class="font-medium">{{ etiquetaTabla(r.table) }}</span>
                  @if (r.recordId) {
                    <span
                      class="block font-mono text-[11px] text-slate-400"
                      [title]="'Código completo: ' + r.recordId"
                      >Cód. {{ r.recordId.slice(0, 8) }}</span
                    >
                  }
                </td>
                <td>
                  @let d = detalle(r);
                  @if (d.cambios.length) {
                    <p
                      class="mb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                    >
                      {{ d.titulo }}
                    </p>
                    <dl class="jnj-cambios-auditoria">
                      @for (c of d.cambios; track $index) {
                        <dt>{{ c.campo }}</dt>
                        <dd>
                          @if (d.operacion === 'MODIFICACION') {
                            <span class="text-slate-500 line-through">{{
                              c.antes || '(vacío)'
                            }}</span>
                            <span
                              class="mx-1 text-slate-400"
                              aria-label="cambió a"
                              >→</span
                            >
                            <span class="font-medium">{{ c.despues || '(vacío)' }}</span>
                          } @else {
                            {{ d.operacion === 'ELIMINACION' ? c.antes : c.despues }}
                          }
                        </dd>
                      }
                    </dl>
                  } @else {
                    <span class="text-xs text-slate-400">Sin cambios visibles para el usuario</span>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td
                  colspan="6"
                  class="py-8! text-center text-slate-500"
                >
                  No hay cambios registrados para los filtros indicados.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <mat-paginator
        aria-label="Páginas de la auditoría"
        [length]="pagina.totalElements"
        [pageIndex]="pagina.page"
        [pageSize]="pagina.size"
        [pageSizeOptions]="[20, 50, 100]"
        (page)="cambiarPagina($event)"
      />
    }
  `,
})
export class AuditoriaAdminComponent {
  private readonly admin = inject(AdminService);
  private readonly catalogos = inject(CatalogosService);

  protected readonly tablas = TABLAS;
  protected readonly tonoAccion = tonoAccion;
  protected readonly etiquetaOperacion = etiquetaOperacion;
  protected readonly etiquetaTabla = etiquetaTabla;
  protected readonly ipLegible = ipLegible;

  /** Muestra el nombre de la tabla en el filtro, no su nombre técnico. */
  protected readonly mostrarTabla = (codigo: string | null): string =>
    codigo ? (TABLAS.find((t) => t.codigo === codigo)?.etiqueta ?? codigo) : '';

  private readonly traductor: TraductorAuditoria = {
    etiqueta: (catalogo, codigo) => this.catalogos.etiqueta(catalogo, codigo),
    materia: (id) => this.catalogos.materias().find((m) => m.id === id)?.name ?? null,
    ruta: (codigo) => this.catalogos.ruta(codigo)?.label ?? null,
  };

  protected readonly form = new FormGroup({
    tabla: new FormControl('', { nonNullable: true }),
    usuario: new FormControl('', { nonNullable: true }),
    registroId: new FormControl('', { nonNullable: true }),
    desde: new FormControl<Date | null>(null),
    hasta: new FormControl<Date | null>(null),
  });

  private readonly filtros = signal<AuditFilters>(SIN_FILTROS);
  private readonly pagina = signal({ page: 0, size: TAMANO_PAGINA });

  protected readonly registros = rxResource({
    params: () => ({ filtros: this.filtros(), ...this.pagina() }),
    stream: ({ params }) => this.admin.auditoria(params.filtros, params.page, params.size),
  });

  /** Aplica los filtros del formulario y vuelve a la primera página. */
  protected buscar(): void {
    const valor = this.form.getRawValue();
    this.filtros.set({
      table: valor.tabla.trim() || null,
      user: valor.usuario.trim() || null,
      recordId: valor.registroId.trim() || null,
      from: valor.desde ? fechaIso(valor.desde) : null,
      to: valor.hasta ? fechaIso(valor.hasta) : null,
    });
    this.pagina.update((actual) => ({ ...actual, page: 0 }));
  }

  /** Borra los filtros y vuelve a la primera página. */
  protected limpiar(): void {
    this.form.reset();
    this.filtros.set(SIN_FILTROS);
    this.pagina.update((actual) => ({ ...actual, page: 0 }));
  }

  /**
   * Operación, título y campos del registro, con los códigos traducidos al español.
   * @param registro Registro de la bitácora.
   */
  protected detalle(registro: AuditEntry): DetalleAuditoria {
    return detalleAuditoria(registro, this.traductor);
  }

  /** Guarda la página y el tamaño elegidos en el paginador. */
  protected cambiarPagina(evento: PageEvent): void {
    this.pagina.set({ page: evento.pageIndex, size: evento.pageSize });
  }
}
