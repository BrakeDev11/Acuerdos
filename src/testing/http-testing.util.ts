import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { ProviderToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '@/app/core/config/app-config.token';

/** URL base de la API en las pruebas. */
export const API_PRUEBAS = '/api';

/**
 * Prepara un servicio HTTP con `HttpTestingController` y la URL base `/api`.
 * @param servicio Clase del servicio a probar.
 * @returns El servicio y el controlador para verificar las peticiones.
 */
export function prepararHttp<T>(servicio: ProviderToken<T>): {
  service: T;
  http: HttpTestingController;
} {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: APP_CONFIG, useValue: { apiUrl: API_PRUEBAS } },
    ],
  });
  return { service: TestBed.inject(servicio), http: TestBed.inject(HttpTestingController) };
}

/**
 * Responde una petición esperada y comprueba su método y su cuerpo.
 * @param http Controlador de pruebas.
 * @param url URL completa esperada (con parámetros).
 * @param metodo Método HTTP esperado.
 * @param cuerpo Cuerpo esperado; se omite la comprobación si es `undefined`.
 * @param respuesta Cuerpo de la respuesta simulada.
 */
export function esperar(
  http: HttpTestingController,
  url: string,
  metodo: string,
  cuerpo?: unknown,
  respuesta: Parameters<TestRequest['flush']>[0] = null
): void {
  const peticion = http.expectOne(url);
  expect(peticion.request.method).toBe(metodo);
  if (cuerpo !== undefined) {
    expect(peticion.request.body).toEqual(cuerpo);
  }
  peticion.flush(respuesta);
}
