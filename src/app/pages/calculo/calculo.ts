import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientesApiService } from '../../services/clientes-api';
import { ValoresApiService } from '../../services/valores-api';
import { AlertService } from '../../services/alert';
import { LoadingService } from '../../services/loading';
import { LogService } from '../../services/log';
import { ClienteListaApi, VehiculoApi } from '../../models/api';
import { CalculoApi } from '../../models/valores';
import { montoClpValidators } from '../../utils/validators';

const periodoValido: ValidatorFn = (control): ValidationErrors | null => {
  const periodo = Number(control.value);
  return Number.isInteger(periodo) && periodo >= 2000 && periodo <= new Date().getFullYear() + 1 ? null : { periodo: true };
};

@Component({
  selector: 'app-calculo', standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './calculo.html',
  styleUrl: '../tarifas/valores-admin.css',
})
export class CalculoPage {
  private readonly fb = inject(FormBuilder);
  private readonly clientesApi = inject(ClientesApiService);
  private readonly valoresApi = inject(ValoresApiService);
  private readonly alerts = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logs = inject(LogService);
  readonly loading = inject(LoadingService);
  readonly clientes = signal<ClienteListaApi[]>([]);
  readonly vehiculos = signal<VehiculoApi[]>([]);
  readonly calculo = signal<CalculoApi | null>(null);
  readonly cargado = signal(false);
  readonly error = signal(false);
  readonly tarifaFaltante = signal(false);
  readonly consultandoVehiculos = signal(false);
  readonly form = this.fb.nonNullable.group({
    clienteId: [0, [Validators.required, Validators.min(1)]],
    vehiculoId: [0, [Validators.required, Validators.min(1)]],
    periodo: [new Date().getFullYear(), [Validators.required, Validators.pattern(/^\d{4}$/), periodoValido]],
  });

  ngOnInit(): void {
    this.clientesApi.catalogoClientes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (clientes) => { this.clientes.set(clientes); this.cargado.set(true); },
      error: () => { this.error.set(true); this.cargado.set(true); },
    });
  }

  cambioCliente(): void {
    const id = this.form.controls.clienteId.value;
    this.vehiculos.set([]);
    this.form.controls.vehiculoId.setValue(0);
    this.calculo.set(null);
    this.tarifaFaltante.set(false);
    if (!id) return;
    this.consultandoVehiculos.set(true);
    this.clientesApi.vehiculos(id, this.form.controls.periodo.value).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (vehiculos) => { this.vehiculos.set(vehiculos.filter((vehiculo) => vehiculo.estadoPermiso === 'sin_permiso')); this.consultandoVehiculos.set(false); },
      error: () => this.consultandoVehiculos.set(false),
    });
  }

  calcular(): void {
    if (this.form.invalid || this.loading.cargando() > 0) { this.form.markAllAsTouched(); return; }
    const { clienteId, vehiculoId, periodo } = this.form.getRawValue();
    this.logs.info('tarifas.calcular_ui');
    this.calculo.set(null);
    this.tarifaFaltante.set(false);
    this.valoresApi.calcular(clienteId, vehiculoId, periodo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resultado) => { this.calculo.set(resultado); this.error.set(false); this.alerts.success('Vista previa calculada por la API.'); },
      error: (error: unknown) => {
        this.error.set(true);
        this.tarifaFaltante.set(error instanceof HttpErrorResponse && error.status === 409);
      },
    });
  }

  clp(monto: number): string { return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(monto); }
}
