import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { ClienteFicha, CompraApi, ComprobanteApi, PagoApi, VehiculoApi } from './models';
import { HttpHeaders } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  fichaCliente(id: number) { return this.http.get<ClienteFicha>(`${this.base}/clientes/${id}`); }
  misVehiculos(id: number, periodo: number) { return this.http.get<VehiculoApi[]>(`${this.base}/clientes/${id}/vehiculos`, { params: { periodo } }); }
  misCompras(id: number) { return this.http.get<CompraApi[]>(`${this.base}/clientes/${id}/compras`); }
  compra(id: number) { return this.http.get<CompraApi>(`${this.base}/compras/${id}`); }
  estadoCompra(id: number) { return this.http.get<{ estado: CompraApi['estado']; total: number; pagado: number; saldo: number; cuotas: CompraApi['cuotas'] }>(`${this.base}/compras/${id}/estado`); }
  pagarCuota(compraId: number, numero: number, montoCLP: number, idempotencyKey: string) {
    return this.http.post<PagoApi>(`${this.base}/compras/${compraId}/cuotas/${numero}/pagar`, { montoCLP }, { headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }) });
  }
  comprobantes(compraId: number) { return this.http.get<ComprobanteApi[]>(`${this.base}/compras/${compraId}/comprobantes`); }
  comprobante(pagoId: number) { return this.http.get<ComprobanteApi>(`${this.base}/pagos/${pagoId}/comprobante`); }
  pdf(pagoId: number) { return this.http.get(`${this.base}/pagos/${pagoId}/comprobante/pdf`, { responseType: 'blob' }); }
}
