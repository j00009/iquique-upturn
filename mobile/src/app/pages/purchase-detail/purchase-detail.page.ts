import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { AlertController, IonBackButton, IonBadge, IonButton, IonButtons, IonCard, IonCardContent, IonContent, IonHeader, IonItem, IonLabel, IonList, IonNote, IonTitle, IonToolbar } from '@ionic/angular';
import { ApiService } from '../../core/api.service';
import { CompraApi, ComprobanteApi } from '../../core/models';
import { AlertService } from '../../core/alert.service';
import { LogService } from '../../core/log.service';

@Component({
  selector: 'app-purchase-detail-page', standalone: true,
  imports: [CurrencyPipe, DatePipe, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonBackButton, IonCard, IonCardContent, IonList, IonItem, IonLabel, IonBadge, IonNote, IonButton],
  templateUrl: './purchase-detail.page.html', styleUrl: './purchase-detail.page.scss',
})
export class PurchaseDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly alerts = inject(AlertService);
  private readonly logs = inject(LogService);
  private readonly alertController = inject(AlertController);
  private readonly destroyRef = inject(DestroyRef);
  readonly compra = signal<CompraApi | null>(null);
  readonly comprobantes = signal<ComprobanteApi[]>([]);
  readonly cargado = signal(false);
  readonly cuotaEnPago = signal<number | null>(null);
  private readonly clavesIdempotencia = new Map<number, string>();

  ionViewWillEnter(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) { this.cargado.set(true); return; }
    forkJoin({ compra: this.api.compra(id), estado: this.api.estadoCompra(id), comprobantes: this.api.comprobantes(id) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ compra, estado, comprobantes }) => {
          this.compra.set({ ...compra, estado: estado.estado, totalCLP: estado.total, montoPagadoCLP: estado.pagado, saldoCLP: estado.saldo, cuotas: estado.cuotas });
          this.comprobantes.set(comprobantes);
          this.cargado.set(true);
        },
        error: () => this.cargado.set(true),
      });
  }

  estado(estado: CompraApi['estado']): string {
    return estado === 'PENDIENTE_DE_PAGO' ? 'Pendiente de pago' : estado === 'PARCIALMENTE_PAGADO' ? 'Parcialmente pagado' : estado === 'PAGADO' ? 'Pagado' : 'Anulado';
  }
  clase(estado: CompraApi['estado']): string { return estado === 'PAGADO' ? 'status-pill--paid' : estado === 'PARCIALMENTE_PAGADO' ? 'status-pill--partial' : estado === 'PENDIENTE_DE_PAGO' ? 'status-pill--pending' : ''; }
  abrirComprobante(pagoId: number): void { void this.router.navigate(['/tabs/comprobantes', pagoId]); }

  puedePagar(numero: number): boolean {
    const compra = this.compra();
    const cuota = compra?.cuotas.find((item) => item.numero === numero);
    return !!compra && compra.estado !== 'ANULADO' && cuota?.estado === 'PENDIENTE'
      && compra.cuotas.filter((item) => item.numero < numero).every((item) => item.estado === 'PAGADA');
  }

  async pagar(numero: number): Promise<void> {
    const compra = this.compra();
    const cuota = compra?.cuotas.find((item) => item.numero === numero);
    if (!compra || !cuota || !this.puedePagar(numero) || this.cuotaEnPago() !== null) return;
    const confirmacion = await this.alertController.create({
      header: 'Confirmar pago',
      message: `¿Pagar la cuota ${numero} por ${new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(cuota.montoCLP)}?`,
      buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: 'Pagar', role: 'confirm' }],
    });
    await confirmacion.present();
    const { role } = await confirmacion.onDidDismiss();
    if (role !== 'confirm' || this.cuotaEnPago() !== null) return;
    this.cuotaEnPago.set(numero);
    this.logs.info('pagos.confirmar_cuota');
    const clave = this.clavesIdempotencia.get(numero) ?? globalThis.crypto.randomUUID();
    this.clavesIdempotencia.set(numero, clave);
    this.api.pagarCuota(compra.id, numero, cuota.montoCLP, clave)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pago) => {
          this.clavesIdempotencia.delete(numero);
          this.alerts.success(`Cuota ${numero} pagada. Se abrirá su comprobante.`);
          void this.router.navigate(['/tabs/comprobantes', pago.id]);
          this.cuotaEnPago.set(null);
        },
        error: (error: { status?: number }) => {
          if (error.status === 409) {
            this.clavesIdempotencia.delete(numero);
            this.alerts.info('La cuota ya fue pagada o la compra cambió. Actualiza el detalle para ver el saldo vigente.');
          }
          this.cuotaEnPago.set(null);
        },
      });
  }
}
