import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TrafficLight } from '@/app/core/models/catalogos.model';

/** Texto accesible de cada color, para lectores de pantalla. */
export const ETIQUETA_SEMAFORO: Readonly<Record<TrafficLight, string>> = {
  GREEN: 'Implementado',
  AMBER: 'En proceso',
  RED: 'Pendiente',
  GREY: 'Cierre o conocimiento',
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
  readonly semaforo = input.required<TrafficLight>();

  protected readonly etiqueta = computed(() => ETIQUETA_SEMAFORO[this.semaforo()]);
  protected readonly colorClass = computed(() => {
    switch (this.semaforo()) {
      case 'GREEN':
        return 'bg-emerald-500';
      case 'AMBER':
        return 'bg-amber-500';
      case 'RED':
        return 'bg-rose-500';
      default:
        return 'bg-slate-400';
    }
  });
}
