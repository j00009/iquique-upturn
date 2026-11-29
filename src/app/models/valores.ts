export interface MunicipalidadOpcion {
  id: number;
  nombre: string;
}

export interface TarifaApi {
  id: number;
  municipalidadId: number;
  municipalidad: { nombre: string };
  periodo: number;
  categoria: string;
  valorBaseCLP: number;
  activo: boolean;
}

export type NaturalezaCargo = 'CARGO' | 'DESCUENTO';
export type TipoCargo = 'MONTO_FIJO' | 'PORCENTAJE';

export interface CargoApi {
  id: number;
  municipalidadId: number;
  municipalidad?: { nombre: string };
  descripcion: string;
  naturaleza: NaturalezaCargo;
  tipo: TipoCargo;
  valor: number;
  vigenciaDesde: string;
  vigenciaHasta: string;
  activo: boolean;
}

export interface CalculoApi {
  clienteId: number;
  periodo: number;
  fechaCalculo: string;
  vehiculos: Array<{
    vehiculoId: number;
    patente: string;
    tipo: string;
    valorBaseCLP: number;
    cargos: Array<{ descripcion: string; montoCLP: number }>;
    descuentos: Array<{ descripcion: string; montoCLP: number }>;
    totalCargosCLP: number;
    totalDescuentosCLP: number;
    totalCLP: number;
  }>;
  totalCLP: number;
}
