import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { UnderConstructionComponent } from '@/app/shared/components/under-construction/under-construction.component';

/** Expediente documental agrupado por documento DSN (especificación §6.3). */
@Component({
  selector: 'jnj-repositorio',
  imports: [PageHeaderComponent, UnderConstructionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Repositorio DSN"
      subtitle="Archivos PDF de cada documento en orden cronológico."
    />
    <jnj-under-construction
      description="Acordeón por documento con sus PDF numerados por tipo, filtro, búsqueda y visor."
    />
  `,
})
export default class RepositorioComponent {}
