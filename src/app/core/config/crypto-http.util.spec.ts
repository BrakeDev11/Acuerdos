import { completarRandomUuid } from './crypto-http.util';

describe('completarRandomUuid', () => {
  it('genera UUID v4 distintos si el navegador no lo ofrece', () => {
    const destino = {
      getRandomValues: (bytes: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(bytes),
    } as unknown as Crypto;

    completarRandomUuid(destino);

    const uuid = destino.randomUUID();
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(destino.randomUUID()).not.toBe(uuid);
  });

  it('no reemplaza el del navegador', () => {
    const original = () => 'x';
    const destino = { randomUUID: original } as unknown as Crypto;

    completarRandomUuid(destino);

    expect(destino.randomUUID).toBe(original);
  });
});
