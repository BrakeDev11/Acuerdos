import { formatearTamano, validarPdf } from './pdf-validation.util';

const MAX = 2 * 1024 * 1024;

function pdf(contenido: string, nombre = 'acta.pdf', tipo = 'application/pdf'): File {
  return new File([contenido], nombre, { type: tipo });
}

describe('validarPdf', () => {
  it('acepta un PDF válido', async () => {
    expect(await validarPdf(pdf('%PDF-1.7 contenido'), MAX)).toBeNull();
  });

  it('acepta un PDF sin tipo MIME informado por el navegador', async () => {
    expect(await validarPdf(pdf('%PDF-1.4', 'ACTA.PDF', ''), MAX)).toBeNull();
  });

  it('rechaza otra extensión o tipo', async () => {
    expect(await validarPdf(pdf('%PDF-1.7', 'acta.docx'), MAX)).toBe(
      'Solo se permiten archivos PDF.'
    );
    expect(await validarPdf(pdf('%PDF-1.7', 'acta.pdf', 'image/png'), MAX)).toBe(
      'Solo se permiten archivos PDF.'
    );
  });

  it('rechaza un archivo renombrado a .pdf', async () => {
    expect(await validarPdf(pdf('PK\u0003\u0004 docx'), MAX)).toBe(
      'El archivo no es un PDF válido.'
    );
  });

  it('rechaza archivos vacíos o mayores al máximo', async () => {
    expect(await validarPdf(pdf(''), MAX)).toBe('El archivo está vacío.');
    expect(await validarPdf(pdf('%PDF-' + 'x'.repeat(20)), 10)).toContain('tamaño máximo');
  });
});

describe('formatearTamano', () => {
  it('elige la unidad adecuada', () => {
    expect(formatearTamano(512)).toBe('512 B');
    expect(formatearTamano(850 * 1024)).toBe('850 KB');
    expect(formatearTamano(2 * 1024 * 1024)).toBe('2 MB');
    expect(formatearTamano(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});
