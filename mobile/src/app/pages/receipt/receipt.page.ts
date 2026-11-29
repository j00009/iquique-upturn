import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonBackButton, IonButton, IonButtons, IonCard, IonCardContent, IonCardHeader, IonCardTitle, IonContent, IonHeader, IonItem, IonLabel, IonList, IonNote, IonTitle, IonToolbar } from '@ionic/angular';
import { AlertService } from '../../core/alert.service';
import { ApiService } from '../../core/api.service';
import { ComprobanteApi } from '../../core/models';

@Component({
  selector: 'app-receipt-page', standalone: true,
  imports: [CurrencyPipe, DatePipe, IonHeader, IonToolbar, IonButtons, IonBackButton, IonTitle, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonList, IonItem, IonLabel, IonNote, IonButton],
  templateUrl: './receipt.page.html', styleUrl: './receipt.page.scss',
})
export class ReceiptPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly alerts = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);
  readonly comprobante = signal<ComprobanteApi | null>(null);
  readonly cargado = signal(false);
  readonly abriendoPdf = signal(false);

  ionViewWillEnter(): void {
    const id = Number(this.route.snapshot.paramMap.get('pagoId'));
    if (!Number.isSafeInteger(id) || id < 1) { this.cargado.set(true); return; }
    this.api.comprobante(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (comprobante) => { this.comprobante.set(comprobante); this.cargado.set(true); },
      error: () => this.cargado.set(true),
    });
  }

  abrirPdf(): void {
    const comprobante = this.comprobante();
    if (!comprobante || this.abriendoPdf()) return;
    this.abriendoPdf.set(true);
    this.api.pdf(comprobante.pagoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const opened = window.open(url, '_blank', 'noopener,noreferrer');
        if (!opened) {
          const link = document.createElement('a');
          link.href = url;
          link.download = `comprobante-${comprobante.folio}.pdf`;
          link.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 120_000);
        this.alerts.success('Comprobante PDF abierto o descargado.');
        this.abriendoPdf.set(false);
      },
      error: () => this.abriendoPdf.set(false),
    });
  }
}
