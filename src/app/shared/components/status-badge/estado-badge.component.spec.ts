import { TestBed } from '@angular/core/testing';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { TrafficLight } from '@/app/core/models/catalogos.model';
import { EstadoBadgeComponent } from './estado-badge.component';

describe('EstadoBadgeComponent', () => {
  function crear(estado: string, semaforo: TrafficLight, etiqueta: string): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CatalogosService,
          useValue: { semaforo: () => semaforo, etiqueta: () => etiqueta },
        },
      ],
    });
    const fixture = TestBed.createComponent(EstadoBadgeComponent);
    fixture.componentRef.setInput('estadoDetalle', estado);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra la etiqueta y el color del semáforo', () => {
    const el = crear('PENDING_SG_REFERRAL', 'RED', 'Pendiente remitir a SG');

    expect(el.textContent?.trim()).toBe('Pendiente remitir a SG');
    expect(el.className).toContain('bg-rose-50');
    expect(el.querySelector('jnj-semaforo-dot')?.getAttribute('aria-label')).toBe('Pendiente');
  });

  it('pinta en verde un estado implementado', () => {
    const el = crear('IMPLEMENTED', 'GREEN', 'Implementado');

    expect(el.className).toContain('bg-emerald-50');
    expect(el.querySelector('jnj-semaforo-dot')?.className).toContain('bg-emerald-500');
  });
});
