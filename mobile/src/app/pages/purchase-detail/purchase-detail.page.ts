import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { IonBackButton, IonBadge, IonButtons, IonCard, IonCardContent, IonContent, IonHeader, IonItem, IonLabel, IonList, IonNote, IonTitle, IonToolbar } from '@ionic/angular';
import { ApiService } from '../../core/api.service';
import { CompraApi, ComprobanteApi } from '../../core/models';

@Component({
  selector: 'app-purchase-detail-page', standalone: true,
  imports: [CurrencyPipe, DatePipe, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonCard, IonCardContent, IonList, IonItem, IonLabel, IonBadge, IonNote],
  templateUrl: './purchase-detail.page.html', styleUrl: './purchase-detail.page.scss',
})
export class PurchaseDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly compra = signal<CompraApi | null>(null);
  readonly comprobantes = signal<ComprobanteApi[]>([]);
  readonly cargado = signal(false);

  ionViewWillEnter(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) { this.cargado.set(true); return; }
    forkJoin({ compra: this.api.compra(id), comprobantes: this.api.comprobantes(id) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ compra, comprobantes }) => { this.compra.set(compra); this.comprobantes.set(comprobantes); this.cargado.set(true); },
        error: () => this.cargado.set(true),
      });
  }

  estado(estado: CompraApi['estado']): string {
    return estado === 'PENDIENTE_DE_PAGO' ? 'Pendiente de pago' : estado === 'PARCIALMENTE_PAGADO' ? 'Parcialmente pagado' : estado === 'PAGADO' ? 'Pagado' : 'Anulado';
  }
  clase(estado: CompraApi['estado']): string { return estado === 'PAGADO' ? 'status-pill--paid' : estado === 'PARCIALMENTE_PAGADO' ? 'status-pill--partial' : estado === 'PENDIENTE_DE_PAGO' ? 'status-pill--pending' : ''; }
  abrirComprobante(pagoId: number): void { void this.router.navigate(['/tabs/comprobantes', pagoId]); }
}
