import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { ClienteFicha, CompraApi, ComprobanteApi, VehiculoApi } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  fichaCliente(id: number) { return this.http.get<ClienteFicha>(`${this.base}/clientes/${id}`); }
  misVehiculos(id: number, periodo: number) { return this.http.get<VehiculoApi[]>(`${this.base}/clientes/${id}/vehiculos`, { params: { periodo } }); }
  misCompras(id: number) { return this.http.get<CompraApi[]>(`${this.base}/clientes/${id}/compras`); }
  compra(id: number) { return this.http.get<CompraApi>(`${this.base}/compras/${id}`); }
  comprobantes(compraId: number) { return this.http.get<ComprobanteApi[]>(`${this.base}/compras/${compraId}/comprobantes`); }
  comprobante(pagoId: number) { return this.http.get<ComprobanteApi>(`${this.base}/pagos/${pagoId}/comprobante`); }
  pdf(pagoId: number) { return this.http.get(`${this.base}/pagos/${pagoId}/comprobante/pdf`, { responseType: 'blob' }); }
}
