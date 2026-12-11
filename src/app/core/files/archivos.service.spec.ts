import { HttpEventType } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { FileUpload } from '@/app/core/models/archivo.model';
import { prepararHttp } from '@/testing/http-testing.util';
import { ArchivosService } from './archivos.service';

const PDF = new File(['%PDF-1.7'], 'acta.pdf', { type: 'application/pdf' });

describe('ArchivosService', () => {
  let service: ArchivosService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(ArchivosService)));
  afterEach(() => http.verify());

  it('informa el avance de la subida y entrega el archivo al terminar', () => {
    const eventos: FileUpload[] = [];
    service.subir(PDF).subscribe((evento) => eventos.push(evento));

    const peticion = http.expectOne('/api/files');
    expect(peticion.request.method).toBe('POST');
    expect((peticion.request.body as FormData).get('file')).toBe(PDF);
    peticion.event({ type: HttpEventType.UploadProgress, loaded: 4, total: 8 });
    peticion.event({ type: HttpEventType.UploadProgress, loaded: 0, total: 0 });
    peticion.flush({ id: 'f5', originalName: 'acta.pdf', sizeBytes: 8 });

    expect(eventos).toEqual([
      { state: 'uploading', progress: 50 },
      { state: 'uploading', progress: 0 },
      { state: 'done', file: { id: 'f5', originalName: 'acta.pdf', sizeBytes: 8 } },
    ]);
  });

  it('falla si el servidor no devuelve los datos del archivo', () => {
    let error: unknown = null;
    service.subir(PDF).subscribe({ error: (e: unknown) => (error = e) });

    http.expectOne('/api/files').flush(null);

    expect(error).toBeInstanceOf(Error);
  });

  it('reemplaza el PDF o el nombre enviando solo lo que cambia', () => {
    service.actualizar('f5', { nombre: 'Acta firmada' }).subscribe();
    const soloNombre = http.expectOne('/api/files/f5');
    const cuerpo = soloNombre.request.body as FormData;
    expect(soloNombre.request.method).toBe('PUT');
    expect(cuerpo.get('name')).toBe('Acta firmada');
    expect(cuerpo.has('file')).toBe(false);
    soloNombre.flush({});

    service.actualizar('f5', { archivo: PDF }).subscribe();
    const soloPdf = http.expectOne('/api/files/f5');
    expect((soloPdf.request.body as FormData).get('file')).toBe(PDF);
    soloPdf.flush({});
  });

  it('descarga el contenido como blob', () => {
    service.contenido('f5').subscribe();

    const peticion = http.expectOne('/api/files/f5/content');
    expect(peticion.request.responseType).toBe('blob');
    peticion.flush(new Blob(['%PDF']));
  });
});
