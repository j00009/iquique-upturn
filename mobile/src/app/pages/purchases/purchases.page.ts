import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonBadge, IonButton, IonCard, IonCardContent, IonContent, IonHeader, IonItem, IonLabel, IonList, IonNote, IonRefresher, IonRefresherContent, IonTitle, IonToolbar } from '@ionic/angular';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CompraApi } from '../../core/models';

@Component({
  selector: 'app-purchases-page', standalone: true,
  imports: [CurrencyPipe, IonHeader, IonToolbar, IonTitle, IonContent, IonList, IonItem, IonLabel, IonBadge, IonButton, IonCard, IonCardContent, IonNote, IonRefresher, IonRefresherContent],
  templateUrl: './purchases.page.html', styleUrl: './purchases.page.scss',
})
export class PurchasesPage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly compras = signal<CompraApi[]>([]);
  readonly cargado = signal(false);
  readonly error = signal(false);

  ionViewWillEnter(): void { this.cargar(); }

  cargar(event?: CustomEvent): void {
    const clienteId = this.auth.usuario()?.clienteId;
    if (clienteId === null || clienteId === undefined) { this.cargado.set(true); return; }
    this.api.misCompras(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (compras) => { this.compras.set(compras); this.error.set(false); this.cargado.set(true); event?.detail.complete(); },
      error: () => { this.error.set(true); this.cargado.set(true); event?.detail.complete(); },
    });
  }

  abrir(compra: CompraApi): void { void this.router.navigate(['/tabs/compras', compra.id]); }
  estado(estado: CompraApi['estado']): string {
    return estado === 'PENDIENTE_DE_PAGO' ? 'Pendiente de pago' : estado === 'PARCIALMENTE_PAGADO' ? 'Parcialmente pagado' : estado === 'PAGADO' ? 'Pagado' : 'Anulado';
  }
  clase(estado: CompraApi['estado']): string { return estado === 'PAGADO' ? 'status-pill--paid' : estado === 'PARCIALMENTE_PAGADO' ? 'status-pill--partial' : estado === 'PENDIENTE_DE_PAGO' ? 'status-pill--pending' : ''; }
}
