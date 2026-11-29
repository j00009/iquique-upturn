import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { CalculoApi, CargoApi, TarifaApi } from '../models/valores';

@Injectable({ providedIn: 'root' })
export class ValoresApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  tarifas(filtros: { municipalidadId?: number; periodo?: number } = {}) {
    let params = new HttpParams();
    if (filtros.municipalidadId) params = params.set('municipalidadId', filtros.municipalidadId);
    if (filtros.periodo) params = params.set('periodo', filtros.periodo);
    return this.http.get<TarifaApi[]>(`${this.base}/tarifas`, { params });
  }
  crearTarifa(datos: Omit<TarifaApi, 'id' | 'municipalidad'>) { return this.http.post<TarifaApi>(`${this.base}/tarifas`, datos); }
  actualizarTarifa(id: number, datos: Omit<TarifaApi, 'id' | 'municipalidad'>) { return this.http.put<TarifaApi>(`${this.base}/tarifas/${id}`, datos); }
  estadoTarifa(id: number, activo: boolean) { return this.http.patch<TarifaApi>(`${this.base}/tarifas/${id}/estado`, { activo }); }

  cargos(municipalidadId?: number) {
    let params = new HttpParams();
    if (municipalidadId) params = params.set('municipalidadId', municipalidadId);
    return this.http.get<CargoApi[]>(`${this.base}/cargos`, { params });
  }
  crearCargo(datos: Omit<CargoApi, 'id' | 'municipalidad'>) { return this.http.post<CargoApi>(`${this.base}/cargos`, datos); }
  actualizarCargo(id: number, datos: Omit<CargoApi, 'id' | 'municipalidad'>) { return this.http.put<CargoApi>(`${this.base}/cargos/${id}`, datos); }
  estadoCargo(id: number, activo: boolean) { return this.http.patch<CargoApi>(`${this.base}/cargos/${id}/estado`, { activo }); }

  calcular(clienteId: number, vehiculoId: number, periodo: number) {
    return this.http.post<CalculoApi>(`${this.base}/tarifas/calcular`, { clienteId, vehiculoIds: [vehiculoId], periodo });
  }
}
