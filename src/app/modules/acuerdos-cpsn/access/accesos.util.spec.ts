import { AccessUser } from '@/app/core/models/acceso.model';
import {
  esPropio,
  motivoRolBloqueado,
  motivoSinQuitar,
  nombreCompleto,
  terminoBusqueda,
} from './accesos.util';

function usuario(cambios: Partial<AccessUser> = {}): AccessUser {
  return {
    id: 'u1',
    username: 'jperez',
    firstName: 'Juan',
    lastName: 'Pérez',
    email: null,
    enabled: true,
    roles: ['ACUERDOS_ADMIN'],
    ...cambios,
  };
}

describe('accesos.util', () => {
  it('busca desde tres caracteres', () => {
    expect(terminoBusqueda(' ju ')).toBeNull();
    expect(terminoBusqueda(' juan ')).toBe('juan');
  });

  it('arma el nombre o usa el usuario si Keycloak no lo tiene', () => {
    expect(nombreCompleto(usuario())).toBe('Juan Pérez');
    expect(nombreCompleto(usuario({ firstName: null, lastName: null }))).toBe('jperez');
  });

  it('reconoce al propio usuario sin distinguir mayúsculas', () => {
    expect(esPropio(usuario(), 'JPEREZ')).toBe(true);
    expect(esPropio(usuario(), undefined)).toBe(false);
  });

  it('el administrador no puede quitarse su propio rol', () => {
    expect(motivoRolBloqueado(usuario(), 'ACUERDOS_ADMIN', true)).not.toBeNull();
    expect(motivoRolBloqueado(usuario(), 'ACUERDOS_LECTOR', true)).toBeNull();
    expect(motivoRolBloqueado(usuario(), 'ACUERDOS_ADMIN', false)).toBeNull();
    expect(motivoSinQuitar(usuario(), true)).not.toBeNull();
    expect(motivoSinQuitar(usuario(), false)).toBeNull();
  });

  it('a un usuario deshabilitado solo se le quitan roles', () => {
    const inactivo = usuario({ enabled: false });
    expect(motivoRolBloqueado(inactivo, 'ACUERDOS_LECTOR', false)).not.toBeNull();
    expect(motivoRolBloqueado(inactivo, 'ACUERDOS_ADMIN', false)).toBeNull();
    expect(motivoSinQuitar(inactivo, false)).toBeNull();
  });
});
