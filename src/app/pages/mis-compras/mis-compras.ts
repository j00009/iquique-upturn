import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../services/auth';
import { ComprasApiService } from '../../services/compras-api';
import { LogService } from '../../services/log';
import { CompraApi } from '../../models/compras';

@Component({
  selector: 'app-mis-compras', standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe],
  templateUrl: './mis-compras.html',
  styleUrl: './mis-compras.css',
})
export class MisComprasPage {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ComprasApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logs = inject(LogService);
  readonly compras = signal<CompraApi[]>([]);
  readonly cargado = signal(false);
  readonly error = signal(false);
  readonly clienteId = this.auth.usuario()?.clienteId;

  ngOnInit(): void {
    const clienteId = this.auth.usuario()?.clienteId;
    if (clienteId === null || clienteId === undefined) {
      this.cargado.set(true);
      this.error.set(true);
      return;
    }
    this.logs.info('compras.listar_mis_compras');
    this.api.listarCliente(clienteId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (compras) => { this.compras.set(compras); this.cargado.set(true); },
      error: () => { this.error.set(true); this.cargado.set(true); },
    });
  }

  estado(estado: CompraApi['estado']): string {
    return ({ PENDIENTE_DE_PAGO: 'Pendiente de pago', PARCIALMENTE_PAGADO: 'Parcialmente pagado', PAGADO: 'Pagado', ANULADO: 'Anulado' })[estado];
  }

  patentes(compra: CompraApi): string { return compra.vehiculos.map((vehiculo) => vehiculo.patente).join(', '); }
}
