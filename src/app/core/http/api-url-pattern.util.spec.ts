import { buildApiUrlPattern } from './api-url-pattern.util';

describe('buildApiUrlPattern', () => {
  const patron = buildApiUrlPattern('/acuerdos-cpsn-api/api/v1/');

  it('incluye la base y las rutas de la API', () => {
    expect(patron.test('/acuerdos-cpsn-api/api/v1')).toBe(true);
    expect(patron.test('/acuerdos-cpsn-api/api/v1/me')).toBe(true);
    expect(patron.test('/acuerdos-cpsn-api/api/v1?x=1')).toBe(true);
  });

  it('no envía el token a otras URL', () => {
    expect(patron.test('/acuerdos-cpsn-api/api/v10/me')).toBe(false);
    expect(patron.test('https://otro.servidor/acuerdos-cpsn-api/api/v1/me')).toBe(false);
    expect(patron.test('/config/app-config.json')).toBe(false);
  });
});
