import { HttpErrorResponse } from '@angular/common/http';
import { parseApiError } from './api-error';

function respuesta(status: number, error: unknown): HttpErrorResponse {
  return new HttpErrorResponse({ status, error, url: '/acuerdos-cpsn-api/api/v1/documentos' });
}

describe('parseApiError', () => {
  it('lee un ProblemDetail con errores por campo', () => {
    const error = parseApiError(
      respuesta(400, {
        title: 'Datos inválidos',
        status: 400,
        detail: 'Revise los campos marcados.',
        codigo: 'VALIDACION',
        traceId: 'abc123',
        errors: [
          { campo: 'puntos[0].materiaId', mensaje: 'La materia es obligatoria' },
          { campo: '', mensaje: 'se descarta' },
        ],
      })
    );

    expect(error).toEqual({
      status: 400,
      codigo: 'VALIDACION',
      titulo: 'Datos inválidos',
      detalle: 'Revise los campos marcados.',
      traceId: 'abc123',
      errores: [{ campo: 'puntos[0].materiaId', mensaje: 'La materia es obligatoria' }],
    });
  });

  it('lee el formato del estándar OTIGD (code / userMessage)', () => {
    const error = parseApiError(
      respuesta(409, { code: 'DUPLICADO', userMessage: 'El número de documento ya existe.' })
    );

    expect(error.codigo).toBe('DUPLICADO');
    expect(error.detalle).toBe('El número de documento ya existe.');
  });

  it('usa un mensaje por estado cuando no hay cuerpo', () => {
    expect(parseApiError(respuesta(0, null)).codigo).toBe('SIN_CONEXION');
    expect(parseApiError(respuesta(413, null)).detalle).toContain('2 MB');
    expect(parseApiError(respuesta(415, null)).codigo).toBe('ARCHIVO_INVALIDO');
  });

  it('oculta el detalle técnico de un 500 y muestra el código de seguimiento', () => {
    const error = parseApiError(
      respuesta(500, { detail: 'NullPointerException en ...', traceId: 'f00' })
    );

    expect(error.codigo).toBe('ERROR_INTERNO');
    expect(error.detalle).not.toContain('NullPointer');
    expect(error.detalle).toContain('f00');
  });

  it('interpreta un cuerpo recibido como texto JSON', () => {
    const error = parseApiError(respuesta(422, '{"detail":"El punto no está pendiente"}'));
    expect(error.detalle).toBe('El punto no está pendiente');
  });
});
