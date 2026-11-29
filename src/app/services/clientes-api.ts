import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { EMPTY, expand, map, reduce } from 'rxjs';
import { environment } from '../../environments/environment';
import { ClienteApi, ClienteListaApi, PaginaClientesApi, VehiculoApi } from '../models/api';

@Injectable({ providedIn: 'root' })
export class ClientesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/clientes`;

  buscar(q: string, page: number, limit = 10) {
    const params = new HttpParams().set('q', q).set('page', page).set('limit', limit);
    return this.http.get<PaginaClientesApi>(this.base, { params });
  }
  catalogoClientes() {
    return this.buscar('', 1, 50).pipe(
      expand((respuesta) => respuesta.page * respuesta.limit < respuesta.total ? this.buscar('', respuesta.page + 1, 50) : EMPTY),
      reduce((clientes, respuesta) => [...clientes, ...respuesta.data], [] as ClienteListaApi[]),
    );
  }
  catalogoMunicipalidades() {
    return this.catalogoClientes().pipe(map((clientes) =>
      [...new Map(clientes.map((cliente) => [cliente.municipalidadId, { id: cliente.municipalidadId, nombre: cliente.municipalidad }])).values()]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    ));
  }
  ficha(id: number) { return this.http.get<ClienteApi>(`${this.base}/${id}`); }
  vehiculos(id: number, periodo = new Date().getFullYear()) {
    return this.http.get<VehiculoApi[]>(`${this.base}/${id}/vehiculos`, { params: { periodo } });
  }
}
