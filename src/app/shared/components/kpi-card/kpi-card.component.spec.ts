import { TestBed } from '@angular/core/testing';
import { KpiCardComponent } from './kpi-card.component';

describe('KpiCardComponent', () => {
  function crear(valor: number | null, activo = false) {
    const fixture = TestBed.createComponent(KpiCardComponent);
    fixture.componentRef.setInput('etiqueta', 'Pendientes de Pleno');
    fixture.componentRef.setInput('valor', valor);
    fixture.componentRef.setInput('tono', 'ROJO');
    fixture.componentRef.setInput('activo', activo);
    fixture.detectChanges();
    const boton = (fixture.nativeElement as HTMLElement).querySelector('button');
    if (!boton) {
      throw new Error('No se generó el botón del KPI');
    }
    return { fixture, boton };
  }

  it('muestra la cifra con separador de miles y el tono', () => {
    const { boton } = crear(1234);

    expect(boton.querySelector('.jnj-kpi-valor')?.textContent?.trim()).toBe('1,234');
    expect(boton.dataset['tono']).toBe('ROJO');
    expect(boton.getAttribute('aria-pressed')).toBe('false');
  });

  it('muestra el indicador de carga sin cifra', () => {
    const { boton } = crear(null);

    expect(boton.querySelector('.jnj-kpi-cargando')).not.toBeNull();
    expect(boton.querySelector('.jnj-kpi-valor')).toBeNull();
  });

  it('emite al hacer clic y marca el filtro activo', () => {
    const { fixture, boton } = crear(3, true);
    const emitido = vi.fn();
    fixture.componentInstance.seleccionado.subscribe(emitido);

    boton.click();

    expect(emitido).toHaveBeenCalledOnce();
    expect(boton.classList).toContain('jnj-kpi-activo');
    expect(boton.getAttribute('aria-pressed')).toBe('true');
  });
});
