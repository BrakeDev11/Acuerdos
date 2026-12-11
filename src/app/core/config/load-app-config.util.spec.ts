import { loadAppConfig, parseAppConfig } from './load-app-config.util';

const CONFIG_VALIDA = {
  apiUrl: '/acuerdos-cpsn-api/api/v1/',
  keycloak: { url: 'http://keycloak.local/auth/', realm: 'jnj-sn', clientId: 'sn-frontend' },
};

describe('parseAppConfig', () => {
  it('normaliza las barras finales y aplica valores por defecto', () => {
    const config = parseAppConfig(CONFIG_VALIDA);

    expect(config.apiUrl).toBe('/acuerdos-cpsn-api/api/v1');
    expect(config.keycloak.url).toBe('http://keycloak.local/auth');
    expect(config.pkce).toBe(true);
    expect(config.sessionTimeoutMinutes).toBe(30);
    expect(config.maxPdfSizeBytes).toBe(2 * 1024 * 1024);
  });

  it('respeta pkce=false para pruebas por HTTP', () => {
    expect(parseAppConfig({ ...CONFIG_VALIDA, pkce: false }).pkce).toBe(false);
  });

  it('rechaza una configuración sin clientId', () => {
    const sinCliente = { ...CONFIG_VALIDA, keycloak: { url: 'http://x/auth', realm: 'jnj-sn' } };
    expect(() => parseAppConfig(sinCliente)).toThrow('keycloak.clientId');
  });

  it('rechaza un contenido que no es objeto', () => {
    expect(() => parseAppConfig(null)).toThrow('raíz');
    expect(() => parseAppConfig({ ...CONFIG_VALIDA, keycloak: [] })).toThrow('keycloak');
  });
});

describe('loadAppConfig', () => {
  it('descarga y valida el archivo', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(CONFIG_VALIDA)));

    const config = await loadAppConfig(fetchFn, 'config/app-config.json');

    expect(fetchFn).toHaveBeenCalledWith('config/app-config.json', { cache: 'no-store' });
    expect(config.keycloak.realm).toBe('jnj-sn');
  });

  it('explica cómo resolver un archivo faltante', async () => {
    const fetchFn = vi.fn(async () => new Response('', { status: 404 }));

    await expect(loadAppConfig(fetchFn)).rejects.toThrow('app-config.example.json');
  });
});
