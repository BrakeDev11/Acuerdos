import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Semaforo } from '@/app/core/models/catalogos.model';

/** Texto accesible de cada color, para lectores de pantalla. */
export const ETIQUETA_SEMAFORO: Readonly<Record<Semaforo, string>> = {
  VERDE: 'Implementado',
  AMBAR: 'En proceso',
  ROJO: 'Pendiente',
  GRIS: 'Cierre o conocimiento',
};

/** Punto de color del semáforo (verde, ámbar, rojo o gris). */
@Component({
  selector: 'jnj-semaforo-dot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'img',
    class: 'inline-block size-2.5 shrink-0 rounded-full',
    '[class]': 'colorClass()',
    '[attr.aria-label]': 'etiqueta()',
    '[attr.title]': 'etiqueta()',
  },
  template: '',
})
export class SemaforoDotComponent {
  /** Color a mostrar. */
  readonly semaforo = input.required<Semaforo>();

  protected readonly etiqueta = computed(() => ETIQUETA_SEMAFORO[this.semaforo()]);
  protected readonly colorClass = computed(() => {
    switch (this.semaforo()) {
      case 'VERDE':
        return 'bg-emerald-500';
      case 'AMBAR':
        return 'bg-amber-500';
      case 'ROJO':
        return 'bg-rose-500';
      default:
        return 'bg-slate-400';
    }
  });
}
