import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { ComprasApiService } from '../../services/compras-api';
import { CompraApi, ComprobanteApi } from '../../models/compras';
import { AlertService } from '../../services/alert';
import { ComprobantesApiService } from '../../services/comprobantes-api';
import { LogService } from '../../services/log';
import { ClientesApiService } from '../../services/clientes-api';

@Component({
  selector: 'app-compra', standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './compra.html', styleUrl: './compra.css'
})
export class CompraPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ComprasApiService);
  private readonly clientesApi = inject(ClientesApiService);
  private readonly comprobantesApi = inject(ComprobantesApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly alerts = inject(AlertService);
  private readonly logs = inject(LogService);
  readonly compra = signal<CompraApi | null>(null);
  readonly comprobantes = signal<ComprobanteApi[]>([]);
  readonly cargado = signal(false);
  readonly cuotaEnPago = signal<number | null>(null);
  readonly municipalidad = signal('');

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.recargar(id);
  }

  puedePagar(numero: number): boolean {
    const compra = this.compra();
    const cuota = compra?.cuotas.find((item) => item.numero === numero);
    return !!compra && compra.estado !== 'ANULADO' && cuota?.estado === 'PENDIENTE'
      && compra.cuotas.filter((item) => item.numero < numero).every((item) => item.estado === 'PAGADA');
  }

  estadoLabel(estado: CompraApi['estado']): string {
    switch (estado) {
      case 'PENDIENTE_DE_PAGO': return 'Pendiente de pago';
      case 'PARCIALMENTE_PAGADO': return 'Parcialmente pagado';
      case 'PAGADO': return 'Pagado';
      default: return 'Anulado';
    }
  }

  pagar(numero: number): void {
    const compra = this.compra();
    const cuota = compra?.cuotas.find((item) => item.numero === numero);
    if (!compra || !cuota || !this.puedePagar(numero) || this.cuotaEnPago() !== null) return;
    this.cuotaEnPago.set(numero);
    this.logs.info('pagos.confirmar');
    this.api.pagarCuota(compra.id, numero, cuota.montoCLP, globalThis.crypto.randomUUID())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.alerts.success(`La cuota ${numero} se pagó correctamente.`);
          this.cuotaEnPago.set(null);
          this.recargar(compra.id);
        },
        error: () => this.cuotaEnPago.set(null),
      });
  }

  clp(monto: number): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(monto).replace('CLP', '').trim();
  }

  private recargar(id: number): void {
    this.api.obtenerCompra(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (compra) => {
        this.compra.set(compra);
        this.cargado.set(true);
        if (compra.estado === 'PARCIALMENTE_PAGADO') this.alerts.info('La compra tiene un saldo pendiente; paga la cuota habilitada para completarla.');
        this.clientesApi.ficha(compra.clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (cliente) => this.municipalidad.set(cliente.municipalidad.nombre),
          error: () => this.municipalidad.set(''),
        });
        this.comprobantesApi.listarCompra(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: (items) => this.comprobantes.set(items),
          error: () => this.comprobantes.set([]),
        });
      },
      error: () => this.cargado.set(true),
    });
  }
}
