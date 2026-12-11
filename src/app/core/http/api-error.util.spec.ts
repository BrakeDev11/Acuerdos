import { HttpErrorResponse } from '@angular/common/http';
import { esApiError, mensajeDeError, parseApiError } from './api-error.util';

function respuesta(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error, url: '/acuerdos-cpsn-api/api/v1/documents' });
}

describe('parseApiError', () => {
  it('lee un ErrorResponseDto con errores por campo', () => {
    const error = parseApiError(
      respuesta(400, {
        code: 'VALIDATION',
        userMessage: 'Revise los campos marcados.',
        technicalMessage: 'MethodArgumentNotValidException',
        timestamp: '2026-05-01T10:00:00Z',
        path: '/api/v1/documents',
        traceId: 'abc123',
        errors: [
          { field: 'points[0].topicId', message: 'La materia es obligatoria' },
          { field: '', message: 'se descarta' },
        ],
      })
    );

    expect(error).toEqual({
      status: 400,
      code: 'VALIDATION',
      userMessage: 'Revise los campos marcados.',
      traceId: 'abc123',
      errors: [{ field: 'points[0].topicId', message: 'La materia es obligatoria' }],
    });
  });

  it('nunca muestra el mensaje técnico', () => {
    const error = parseApiError(
      respuesta(409, { code: 'DUPLICATE', technicalMessage: 'unique constraint uk_documento' })
    );

    expect(error.code).toBe('DUPLICATE');
    expect(error.userMessage).not.toContain('constraint');
  });

  it('usa un código y un mensaje por estado cuando no hay cuerpo', () => {
    expect(parseApiError(respuesta(0, null)).code).toBe('NO_CONNECTION');
    expect(parseApiError(respuesta(413, null)).userMessage).toContain('2 MB');
    expect(parseApiError(respuesta(415, null)).code).toBe('INVALID_FILE');
  });

  it('oculta el detalle de un 500 y muestra el código de seguimiento', () => {
    const error = parseApiError(
      respuesta(500, { userMessage: 'NullPointerException en ...', traceId: 'f00' })
    );

    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.userMessage).not.toContain('NullPointer');
    expect(error.userMessage).toContain('f00');
  });

  it('avisa que el servicio de accesos no está disponible', () => {
    const error = parseApiError(respuesta(503, { code: 'EXTERNAL_SERVICE', traceId: 'f00' }));

    expect(error.userMessage).toBe('Servicio de accesos no disponible, intente más tarde.');
  });

  it('interpreta un cuerpo recibido como texto JSON', () => {
    const error = parseApiError(respuesta(422, '{"userMessage":"El punto no está pendiente"}'));
    expect(error.userMessage).toBe('El punto no está pendiente');
  });

  it('tolera texto que no es JSON y estados sin mensaje propio', () => {
    expect(parseApiError(respuesta(403, '<html>Forbidden</html>')).code).toBe('FORBIDDEN');
    expect(parseApiError(respuesta(404, null)).code).toBe('NOT_FOUND');
    expect(parseApiError(respuesta(418, null)).code).toBe('UNKNOWN');
  });
});

describe('esApiError y mensajeDeError', () => {
  it('reconoce un ApiError y extrae su mensaje', () => {
    const apiError = parseApiError(respuesta(409, { userMessage: 'Ya existe' }));

    expect(esApiError(apiError)).toBe(true);
    expect(esApiError(new Error('x'))).toBe(false);
    expect(esApiError(null)).toBe(false);
    expect(mensajeDeError(apiError)).toBe('Ya existe');
  });

  it('convierte un HttpErrorResponse o usa el mensaje por defecto', () => {
    expect(mensajeDeError(respuesta(0, null))).toContain('No se pudo conectar');
    expect(mensajeDeError(new Error('x'), 'No se pudo guardar.')).toBe('No se pudo guardar.');
    expect(mensajeDeError('x')).toContain('error inesperado');
  });
});
