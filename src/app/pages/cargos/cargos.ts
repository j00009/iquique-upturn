import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClientesApiService } from '../../services/clientes-api';
import { ValoresApiService } from '../../services/valores-api';
import { AlertService } from '../../services/alert';
import { LoadingService } from '../../services/loading';
import { LogService } from '../../services/log';
import { CargoApi, MunicipalidadOpcion } from '../../models/valores';
import { montoClpValidators } from '../../utils/validators';

const entero: ValidatorFn = (control): ValidationErrors | null => Number.isInteger(Number(control.value)) ? null : { entero: true };
const validarCargo: ValidatorFn = (control): ValidationErrors | null => {
  const { tipo, valor, vigenciaDesde, vigenciaHasta } = control.value as { tipo: string; valor: number; vigenciaDesde: string; vigenciaHasta: string };
  const errores: ValidationErrors = {};
  if (tipo === 'PORCENTAJE' && Number(valor) > 100) errores['porcentaje'] = true;
  if (vigenciaDesde && vigenciaHasta && vigenciaDesde > vigenciaHasta) errores['vigencia'] = true;
  return Object.keys(errores).length ? errores : null;
};

@Component({
  selector: 'app-cargos', standalone: true,
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe],
  templateUrl: './cargos.html',
  styleUrl: '../tarifas/valores-admin.css',
})
export class CargosPage {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ValoresApiService);
  private readonly clientesApi = inject(ClientesApiService);
  private readonly alerts = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly logs = inject(LogService);
  readonly loading = inject(LoadingService);
  readonly municipalidades = signal<MunicipalidadOpcion[]>([]);
  readonly cargos = signal<CargoApi[]>([]);
  readonly cargado = signal(false);
  readonly error = signal(false);
  readonly editando = signal<number | null>(null);
  readonly enviando = signal(false);
  readonly procesandoId = signal<number | null>(null);
  readonly filtroMunicipalidad = this.fb.nonNullable.control('');
  readonly filtroEstado = this.fb.nonNullable.control('TODOS');
  readonly filtroNaturaleza = this.fb.nonNullable.control('TODOS');
  readonly form = this.fb.nonNullable.group({
    municipalidadId: [0, [Validators.required, Validators.min(1)]],
    descripcion: ['', [Validators.required, Validators.maxLength(200)]],
    naturaleza: this.fb.nonNullable.control<'CARGO' | 'DESCUENTO'>('CARGO', Validators.required),
    tipo: this.fb.nonNullable.control<'MONTO_FIJO' | 'PORCENTAJE'>('MONTO_FIJO', Validators.required),
    valor: [0, [...montoClpValidators(), entero]],
    vigenciaDesde: ['', Validators.required],
    vigenciaHasta: ['', Validators.required],
    activo: [true],
  }, { validators: validarCargo });

  ngOnInit(): void { this.cargarMunicipalidades(); this.cargar(); }

  visibleCargos(): CargoApi[] {
    const municipio = this.filtroMunicipalidad.value;
    const estado = this.filtroEstado.value;
    const naturaleza = this.filtroNaturaleza.value;
    return this.cargos().filter((cargo) =>
      (!municipio || cargo.municipalidadId === Number(municipio))
      && (estado === 'TODOS' || cargo.activo === (estado === 'ACTIVOS'))
      && (naturaleza === 'TODOS' || cargo.naturaleza === naturaleza),
    );
  }

  cargar(): void {
    this.cargado.set(false);
    this.api.cargos().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (cargos) => { this.cargos.set(cargos); this.cargado.set(true); this.error.set(false); },
      error: () => { this.cargado.set(true); this.error.set(true); },
    });
  }

  editar(cargo: CargoApi): void {
    this.editando.set(cargo.id);
    this.form.setValue({
      municipalidadId: cargo.municipalidadId,
      descripcion: cargo.descripcion,
      naturaleza: cargo.naturaleza,
      tipo: cargo.tipo,
      valor: cargo.valor,
      vigenciaDesde: cargo.vigenciaDesde.slice(0, 10),
      vigenciaHasta: cargo.vigenciaHasta.slice(0, 10),
      activo: cargo.activo,
    });
  }

  cancelarEdicion(): void {
    this.editando.set(null);
    this.form.reset({ municipalidadId: 0, descripcion: '', naturaleza: 'CARGO', tipo: 'MONTO_FIJO', valor: 0, vigenciaDesde: '', vigenciaHasta: '', activo: true });
  }

  guardar(): void {
    if (this.form.invalid || this.enviando()) { this.form.markAllAsTouched(); return; }
    const datos = this.form.getRawValue();
    this.enviando.set(true);
    this.logs.info(this.editando() ? 'cargos.actualizar_ui' : 'cargos.crear_ui');
    const solicitud = this.editando() === null ? this.api.crearCargo(datos) : this.api.actualizarCargo(this.editando()!, datos);
    solicitud.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.alerts.success(this.editando() ? 'Cargo actualizado.' : 'Cargo creado.'); this.enviando.set(false); this.cancelarEdicion(); this.cargar(); },
      error: () => this.enviando.set(false),
    });
  }

  cambiarEstado(cargo: CargoApi): void {
    if (this.procesandoId() !== null) return;
    this.procesandoId.set(cargo.id);
    this.api.estadoCargo(cargo.id, !cargo.activo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.alerts.success(cargo.activo ? 'Cargo desactivado.' : 'Cargo activado.'); this.procesandoId.set(null); this.cargar(); },
      error: () => this.procesandoId.set(null),
    });
  }

  invalido(campo: 'municipalidadId' | 'descripcion' | 'valor' | 'vigenciaDesde' | 'vigenciaHasta'): boolean {
    const control = this.form.controls[campo];
    return control.invalid && control.touched;
  }

  errorPorcentaje(): boolean { return this.form.hasError('porcentaje') && this.form.controls.valor.touched; }
  errorVigencia(): boolean { return this.form.hasError('vigencia') && (this.form.controls.vigenciaDesde.touched || this.form.controls.vigenciaHasta.touched); }
  nombreMunicipalidad(id: number): string { return this.municipalidades().find((municipio) => municipio.id === id)?.nombre ?? `Municipalidad ${id}`; }
  private cargarMunicipalidades(): void {
    this.clientesApi.catalogoMunicipalidades().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => { this.municipalidades.set(items); if (items.length === 1 && !this.form.controls.municipalidadId.value) this.form.controls.municipalidadId.setValue(items[0]!.id); },
      error: () => this.error.set(true),
    });
  }
}
