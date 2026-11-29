import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ComprasApiService } from '../../services/compras-api';
import { CotizacionApi, ModalidadPago } from '../../models/compras';
import { LoadingService } from '../../services/loading';
import { AlertService } from '../../services/alert';
import { LogService } from '../../services/log';

@Component({
  selector: 'app-cotizacion', standalone: true,
  imports: [RouterLink, ReactiveFormsModule, DatePipe],
  templateUrl: './cotizacion.html', styleUrl: './cotizacion.css'
})
export class CotizacionPage {
  private readonly router = inject(Router);
  private readonly api = inject(ComprasApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly alerts = inject(AlertService);
  private readonly logs = inject(LogService);
  readonly loading = inject(LoadingService);

  readonly cotizacion = signal<CotizacionApi | null>(this.router.getCurrentNavigation()?.extras.state?.['cotizacion'] ?? null);
  readonly form = new FormGroup({ modalidad: new FormControl<ModalidadPago>('TOTAL', { nonNullable: true }) });
  readonly confirmando = signal(false);
  private readonly idempotencyKey = globalThis.crypto.randomUUID();

  ngOnInit(): void {
    const state = history.state as { cotizacion?: CotizacionApi };
    if (state?.cotizacion) this.cotizacion.set(state.cotizacion);
    if (!this.cotizacion()) {
      void this.router.navigate(['/clientes']);
      return;
    }
  }

  modalidad(): ModalidadPago { return this.form.controls.modalidad.value; }
  primeraCuota(): number { return this.modalidad() === 'DOS_CUOTAS' ? Math.floor((this.cotizacion()?.totalCLP ?? 0) / 2) : this.cotizacion()?.totalCLP ?? 0; }
  segundaCuota(): number { const total = this.cotizacion()?.totalCLP ?? 0; return this.modalidad() === 'DOS_CUOTAS' ? total - Math.floor(total / 2) : 0; }

  confirmar(): void {
    const cotizacion = this.cotizacion();
    if (!cotizacion || this.confirmando()) return;
    this.confirmando.set(true);
    this.logs.info('compras.confirmar');
    this.api.comprar(cotizacion, this.form.controls.modalidad.value, this.idempotencyKey).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (compra) => {
        if (compra.totalCLP !== cotizacion.totalCLP) this.alerts.warning('Los valores vigentes cambiaron al confirmar. Se aplicó el nuevo total calculado por el servidor.');
        this.alerts.success('La compra se registró correctamente.');
        void this.router.navigate(['/compras', compra.id]);
      },
      error: () => {
        this.confirmando.set(false);
      },
    });
  }

  volverACotizar(): void {
    const cotizacion = this.cotizacion();
    if (cotizacion) void this.router.navigate(['/clientes', cotizacion.clienteId]);
  }

  clp(monto: number): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(monto).replace('CLP', '').trim();
  }
}
