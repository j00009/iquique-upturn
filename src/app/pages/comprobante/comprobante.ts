import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ComprobanteApi } from '../../models/compras';
import { Pago } from '../../models/pago';
import { AlertService } from '../../services/alert';
import { ComprobantesApiService } from '../../services/comprobantes-api';
import { Pagos } from '../../services/pagos';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-comprobante',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe],
  templateUrl: './comprobante.html',
  styleUrl: './comprobante.css',
})
export class Comprobante {
  private readonly route = inject(ActivatedRoute);
  private readonly pagosLocal = inject(Pagos);
  private readonly api = inject(ComprobantesApiService);
  private readonly alerts = inject(AlertService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly pagoId = this.route.snapshot.paramMap.get('pagoId') ?? '';
  readonly comprobanteApi = signal<ComprobanteApi | null>(null);
  readonly pagoLocal = signal<Pago | undefined>(undefined);
  readonly cargando = signal(true);
  readonly descargando = signal(false);
  readonly compraId = signal<number | null>(Number.isSafeInteger(Number(history.state?.compraId)) && Number(history.state?.compraId) > 0 ? Number(history.state.compraId) : null);
  readonly destino = this.auth.usuario()?.rol === 'CLIENTE' ? '/mis-compras' : '/clientes';

  ngOnInit(): void {
    const id = Number(this.pagoId);
    if (Number.isSafeInteger(id) && id > 0) {
      this.api.obtener(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (comprobante) => { this.comprobanteApi.set(comprobante); this.cargando.set(false); },
        error: () => this.cargando.set(false),
      });
      return;
    }
    this.pagoLocal.set(this.pagosLocal.obtener(this.pagoId));
    this.cargando.set(false);
  }

  descargar(): void {
    const comprobante = this.comprobanteApi();
    if (!comprobante || this.descargando()) return;
    this.descargando.set(true);
    this.api.descargarPdf(comprobante.pagoId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (blob) => {
        this.api.guardarPdf(comprobante.pagoId, comprobante.folio, blob);
        this.alerts.success('El comprobante PDF se descargó correctamente.');
        this.descargando.set(false);
      },
      error: () => this.descargando.set(false),
    });
  }

  imprimir(): void { window.print(); }

  clp(monto: number): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(monto);
  }
}
