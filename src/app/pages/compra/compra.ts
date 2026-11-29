import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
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
  private readonly router = inject(Router);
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
  private readonly clavesIdempotencia = new Map<number, string>();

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
    const clave = this.clavesIdempotencia.get(numero) ?? globalThis.crypto.randomUUID();
    this.clavesIdempotencia.set(numero, clave);
    this.api.pagarCuota(compra.id, numero, cuota.montoCLP, clave)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (pago) => {
          this.clavesIdempotencia.delete(numero);
          this.alerts.success(`La cuota ${numero} se pagó correctamente.`);
          this.cuotaEnPago.set(null);
          void this.router.navigate(['/comprobante', pago.id], { state: { compraId: compra.id } });
        },
        error: (error: { status?: number }) => {
          this.cuotaEnPago.set(null);
          if (error.status === 409) {
            this.clavesIdempotencia.delete(numero);
            this.recargar(compra.id);
            this.alerts.info('La cuota ya fue procesada o la compra cambió. Actualizamos su estado.');
          }
        },
      });
  }

  clp(monto: number): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(monto).replace('CLP', '').trim();
  }

  private recargar(id: number): void {
    forkJoin({ compra: this.api.obtenerCompra(id), estado: this.api.estadoCompra(id) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ compra, estado }) => {
        compra = { ...compra, estado: estado.estado, totalCLP: estado.total, montoPagadoCLP: estado.pagado, saldoCLP: estado.saldo, cuotas: estado.cuotas };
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
