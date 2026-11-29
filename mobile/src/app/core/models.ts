export interface UsuarioSesion {
  id: number;
  correo: string;
  rol: 'CLIENTE' | 'FUNCIONARIO' | 'ADMIN';
  clienteId: number | null;
  municipalidadId: number | null;
}

export interface ClienteFicha {
  id: number;
  nombre: string;
  rut: string;
  municipalidad: { id: number; nombre: string };
}

export interface VehiculoApi {
  id: number;
  patente: string;
  tipo: string;
  marca: string | null;
  modelo: string | null;
  anio: number;
  municipalidad: { id: number; nombre: string };
  estadoPermiso: 'sin_permiso' | 'pendiente_de_pago' | 'parcialmente_pagado' | 'pagado';
}

export interface CompraApi {
  id: number;
  clienteId: number;
  periodo: number;
  modalidad: 'TOTAL' | 'DOS_CUOTAS';
  estado: 'PENDIENTE_DE_PAGO' | 'PARCIALMENTE_PAGADO' | 'PAGADO' | 'ANULADO';
  totalCLP: number;
  montoPagadoCLP: number;
  saldoCLP: number;
  creadaEn: string;
  vehiculos: Array<{ vehiculoId: number; patente: string; tipo: string; marca: string | null; modelo: string | null; anio: number; valorBaseCLP: number; totalCLP: number; cargosAplicados?: Array<{ id: number; descripcion: string; naturaleza: 'CARGO' | 'DESCUENTO'; montoCLP: number }> }>;
  cuotas: Array<{ id: number; numero: number; montoCLP: number; estado: 'PENDIENTE' | 'PAGADA'; fechaPago: string | null; fechaVencimiento: string | null }>;
}

export interface PagoApi { id: number; compraId: number; cuotaId: number; montoCLP: number; fechaPago: string; folio: string }

export interface ComprobanteApi {
  pagoId: number;
  folio: string;
  municipalidad: string;
  fecha: string;
  cliente: { nombre: string; rut: string };
  vehiculos: Array<{ patente: string; tipo: string; periodo: number; valorBaseCLP: number; cargos: Array<{ descripcion: string; montoCLP: number }>; descuentos: Array<{ descripcion: string; montoCLP: number }>; totalCLP: number }>;
  periodo: number;
  totalCompraCLP: number;
  modalidad: 'TOTAL' | 'DOS_CUOTAS';
  montoPagadoCLP: number;
  montoPagadoAcumuladoCLP: number;
  saldoCLP: number;
  cuota?: { numero: number; total: 2 };
  cuotasPendientes: Array<{ numero: number; montoCLP: number }>;
}
