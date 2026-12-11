import { Route } from '@/app/core/models/catalogos.model';
import {
  armarSolicitudMateria,
  armarSolicitudRuta,
  cambiarActivoMateria,
  cambiarActivoRuta,
  crearMateriaForm,
  crearRutaForm,
  siguienteOrden,
} from './catalogo.form';

const RUTA: Route = {
  id: 'r1',
  code: 'PLENARY_VOTE',
  label: 'Al Pleno (Evaluación y votación)',
  shortLabel: 'Pleno votación',
  requiresPlenary: true,
  requiresExecution: true,
  requiresReferral: true,
  order: 1,
  active: true,
};

/** Lo que se envía a la API: la ruta sin su `id`. */
const { id: _id, ...RUTA_SOLICITUD } = RUTA;

describe('formularios de catálogos', () => {
  it('sugiere el siguiente orden', () => {
    expect(siguienteOrden([])).toBe(1);
    expect(siguienteOrden([{ order: 2 }, { order: 7 }])).toBe(8);
  });

  it('arma la materia sin espacios sobrantes', () => {
    const form = crearMateriaForm(null, 4);
    form.controls.name.setValue('  Medidas   Cautelares ');

    expect(form.valid).toBe(true);
    expect(armarSolicitudMateria(form)).toEqual({
      name: 'Medidas Cautelares',
      order: 4,
      active: true,
    });
  });

  it('valida el código de una ruta nueva y lo bloquea al editar', () => {
    const nueva = crearRutaForm(null, 1);
    nueva.patchValue({ code: 'pleno votación', label: 'X', shortLabel: 'X' });
    expect(nueva.controls.code.hasError('pattern')).toBe(true);

    const edicion = crearRutaForm(RUTA, 9);
    expect(edicion.controls.code.disabled).toBe(true);
    edicion.controls.shortLabel.setValue(' Pleno ');
    expect(armarSolicitudRuta(edicion)).toEqual({ ...RUTA_SOLICITUD, shortLabel: 'Pleno' });
  });

  it('activa o desactiva sin tocar los demás datos', () => {
    expect(cambiarActivoRuta(RUTA, false)).toEqual({ ...RUTA_SOLICITUD, active: false });
    expect(
      cambiarActivoMateria({ id: 't1', name: 'Tachas', order: 3, active: false }, true)
    ).toEqual({ name: 'Tachas', order: 3, active: true });
  });
});
