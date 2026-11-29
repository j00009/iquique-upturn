import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { IonBadge, IonCard, IonCardContent, IonContent, IonHeader, IonItem, IonLabel, IonList, IonNote, IonRefresher, IonRefresherContent, IonTitle, IonToolbar } from '@ionic/angular';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ClienteFicha, VehiculoApi } from '../../core/models';

@Component({
  selector: 'app-vehicles-page', standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardContent, IonList, IonItem, IonLabel, IonBadge, IonNote, IonRefresher, IonRefresherContent],
  templateUrl: './vehicles.page.html', styleUrl: './vehicles.page.scss',
})
export class VehiclesPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly ficha = signal<ClienteFicha | null>(null);
  readonly vehiculos = signal<VehiculoApi[]>([]);
  readonly cargado = signal(false);
  readonly periodo = new Date().getFullYear();

  ionViewWillEnter(): void { this.cargar(); }

  cargar(event?: CustomEvent): void {
    const clienteId = this.auth.usuario()?.clienteId;
    if (clienteId === null || clienteId === undefined) { this.cargado.set(true); return; }
    forkJoin({ ficha: this.api.fichaCliente(clienteId), vehiculos: this.api.misVehiculos(clienteId, this.periodo) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ ficha, vehiculos }) => { this.ficha.set(ficha); this.vehiculos.set(vehiculos); this.cargado.set(true); event?.detail.complete(); },
        error: () => { this.cargado.set(true); event?.detail.complete(); },
      });
  }

  etiquetaEstado(estado: VehiculoApi['estadoPermiso']): string {
    switch (estado) {
      case 'sin_permiso': return 'Sin permiso';
      case 'pendiente_de_pago': return 'Pendiente de pago';
      case 'parcialmente_pagado': return 'Parcialmente pagado';
      case 'pagado': return 'Pagado';
    }
  }

  claseEstado(estado: VehiculoApi['estadoPermiso']): string {
    return estado === 'pagado' ? 'status-pill--paid' : estado === 'parcialmente_pagado' ? 'status-pill--partial' : estado === 'pendiente_de_pago' ? 'status-pill--pending' : '';
  }
}
