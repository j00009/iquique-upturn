import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientesApiService } from '../../services/clientes-api';
import { ValoresApiService } from '../../services/valores-api';
import { AlertService } from '../../services/alert';
import { LoadingService } from '../../services/loading';
import { LogService } from '../../services/log';
import { MunicipalidadOpcion, TarifaApi } from '../../models/valores';
import { montoClpValidators } from '../../utils/validators';

const entero: ValidatorFn = (control): ValidationErrors | null => Number.isInteger(Number(control.value)) ? null : { entero: true };
const periodoValido: ValidatorFn = (control): ValidationErrors | null => {
  const value = Number(control.value);
  return Number.isInteger(value) && value >= 2000 && value <= new Date().getFullYear() + 1 ? null : { periodo: true };
};

@Component({
  selector: 'app-tarifas', standalone: true,
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './tarifas.html',
  styleUrl: './valores-admin.css',
})
export class TarifasPage {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ValoresApiService);
  private readonly clientesApi = inject(ClientesApiService);
  private readonly alerts = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logs = inject(LogService);
  readonly loading = inject(LoadingService);
  readonly municipalidades = signal<MunicipalidadOpcion[]>([]);
  readonly tarifas = signal<TarifaApi[]>([]);
  readonly cargado = signal(false);
  readonly error = signal(false);
  readonly editando = signal<number | null>(null);
  readonly enviando = signal(false);
  readonly procesandoId = signal<number | null>(null);
  readonly filtroMunicipalidad = this.fb.nonNullable.control('');
  readonly filtroCategoria = this.fb.nonNullable.control('');
  readonly filtroPeriodo = this.fb.nonNullable.control('');
  readonly filtroEstado = this.fb.nonNullable.control('TODOS');
  readonly form = this.fb.nonNullable.group({
    municipalidadId: [0, [Validators.required, Validators.min(1)]],
    periodo: [new Date().getFullYear(), [Validators.required, periodoValido]],
    categoria: ['', [Validators.required, Validators.maxLength(40)]],
    valorBaseCLP: [0, [...montoClpValidators(), entero]],
    activo: [true],
  });

  ngOnInit(): void {
    this.cargarMunicipalidades();
    this.cargar();
  }

  visibleTarifas(): TarifaApi[] {
    const municipio = this.filtroMunicipalidad.value;
    const categoria = this.filtroCategoria.value.trim().toLocaleLowerCase('es');
    const periodo = this.filtroPeriodo.value ? Number(this.filtroPeriodo.value) : null;
    const estado = this.filtroEstado.value;
    return this.tarifas().filter((tarifa) =>
      (!municipio || tarifa.municipalidadId === Number(municipio))
      && (!categoria || tarifa.categoria.toLocaleLowerCase('es').includes(categoria))
      && (periodo === null || tarifa.periodo === periodo)
      && (estado === 'TODOS' || tarifa.activo === (estado === 'ACTIVAS')),
    );
  }

  cargar(): void {
    this.cargado.set(false);
    this.api.tarifas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (tarifas) => { this.tarifas.set(tarifas); this.cargado.set(true); this.error.set(false); },
      error: () => { this.cargado.set(true); this.error.set(true); },
    });
  }

  editar(tarifa: TarifaApi): void {
    this.editando.set(tarifa.id);
    this.form.setValue({ municipalidadId: tarifa.municipalidadId, periodo: tarifa.periodo, categoria: tarifa.categoria, valorBaseCLP: tarifa.valorBaseCLP, activo: tarifa.activo });
  }

  cancelarEdicion(): void { this.editando.set(null); this.form.reset({ municipalidadId: 0, periodo: new Date().getFullYear(), categoria: '', valorBaseCLP: 0, activo: true }); }

  guardar(): void {
    if (this.form.invalid || this.enviando()) { this.form.markAllAsTouched(); return; }
    const datos = this.form.getRawValue();
    this.enviando.set(true);
    this.logs.info(this.editando() ? 'tarifas.actualizar_ui' : 'tarifas.crear_ui');
    const solicitud = this.editando() === null ? this.api.crearTarifa(datos) : this.api.actualizarTarifa(this.editando()!, datos);
    solicitud.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.alerts.success(this.editando() ? 'Tarifa actualizada.' : 'Tarifa creada.'); this.enviando.set(false); this.cancelarEdicion(); this.cargar(); },
      error: () => { this.enviando.set(false); },
    });
  }

  cambiarEstado(tarifa: TarifaApi): void {
    if (this.procesandoId() !== null) return;
    this.procesandoId.set(tarifa.id);
    this.api.estadoTarifa(tarifa.id, !tarifa.activo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.alerts.success(tarifa.activo ? 'Tarifa desactivada.' : 'Tarifa activada.'); this.procesandoId.set(null); this.cargar(); },
      error: () => this.procesandoId.set(null),
    });
  }

  touchedError(campo: 'municipalidadId' | 'periodo' | 'categoria' | 'valorBaseCLP'): boolean {
    const control = this.form.controls[campo];
    return control.invalid && control.touched;
  }

  private cargarMunicipalidades(): void {
    this.clientesApi.catalogoMunicipalidades().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => {
        this.municipalidades.set(items);
        if (items.length === 1 && !this.form.controls.municipalidadId.value) this.form.controls.municipalidadId.setValue(items[0]!.id);
      },
      error: () => this.error.set(true),
    });
  }
}
