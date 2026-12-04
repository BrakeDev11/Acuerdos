import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { UnderConstructionComponent } from '@/app/shared/components/under-construction/under-construction.component';

/** Sesiones del Pleno de la JNJ, memorandos SG y acuerdos (especificación §6.3). */
@Component({
  selector: 'jnj-sesiones-pleno',
  imports: [PageHeaderComponent, UnderConstructionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Sesiones Pleno"
      subtitle="Pleno de la Junta Nacional de Justicia (7 miembros)."
    />
    <jnj-under-construction
      description="Sesiones plenarias con acta y memorando SG, y acuerdos que abarcan uno o varios puntos."
    />
  `,
})
export default class SesionesPlenoComponent {}
