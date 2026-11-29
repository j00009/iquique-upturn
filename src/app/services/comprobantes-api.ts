import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { ComprobanteApi } from '../models/compras';

@Injectable({ providedIn: 'root' })
export class ComprobantesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  obtener(pagoId: number) {
    return this.http.get<ComprobanteApi>(`${this.base}/pagos/${pagoId}/comprobante`);
  }

  listarCompra(compraId: number) {
    return this.http.get<ComprobanteApi[]>(`${this.base}/compras/${compraId}/comprobantes`);
  }

  descargarPdf(pagoId: number) {
    return this.http.get(`${this.base}/pagos/${pagoId}/comprobante/pdf`, { responseType: 'blob' });
  }

  guardarPdf(pagoId: number, folio: string, pdf: Blob): void {
    const url = URL.createObjectURL(pdf);
    const link = document.createElement('a');
    link.href = url;
    link.download = `comprobante-${folio.replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
