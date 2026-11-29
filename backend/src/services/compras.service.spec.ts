import { EstadoCompra, ModalidadPago } from '@prisma/client';
import { AppError } from '../errors/app-error';
import { LogService } from './log.service';
import { ComprasService } from './compras.service';

const user = { id: 7, correo: 'maria@example.cl', rol: 'CLIENTE' as const, clienteId: 1, municipalidadId: 1 };
const input = { clienteId: 1, vehiculoIds: [1], periodo: 2026, modalidad: ModalidadPago.TOTAL };

function vehicle(id: number, tipo = 'auto') {
  return { id, patente: `ABCD${id}`, tipo, marca: 'Marca', modelo: 'Modelo', anio: 2022, municipalidadId: 1 };
}

function setup(options: { vehicles?: any[]; values?: any[]; validator?: jest.Mock } = {}) {
  const vehicles = options.vehicles ?? [vehicle(1)];
  const values = options.values ?? vehicles.map((v) => ({
    vehiculoId: v.id, patente: v.patente, tipo: v.tipo, marca: v.marca, modelo: v.modelo, anio: v.anio,
    valorBaseCLP: 100, totalCargosCLP: 0, totalDescuentosCLP: 0, totalCLP: 100, cargos: [], descuentos: [],
  }));
  const compraCreada: any = {
    id: 90, clienteId: 1, municipalidadId: 1, periodo: 2026, modalidad: ModalidadPago.TOTAL,
    estado: EstadoCompra.PENDIENTE_DE_PAGO, totalCLP: values.reduce((s, v) => s + v.totalCLP, 0),
    montoPagadoCLP: 0, creadaEn: new Date(), detalles: values.map((v) => ({ ...v, compraId: 90, activo: true, vehiculo: { id: v.vehiculoId, patente: v.patente, tipo: v.tipo, marca: v.marca, modelo: v.modelo, anio: v.anio }, cargosAplicados: [] })), cuotas: [],
  };
  const tx: any = {
    compra: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue(compraCreada) },
    cliente: { findUnique: jest.fn().mockResolvedValue({ id: 1, municipalidadId: 1 }) },
    vehiculo: { findMany: jest.fn().mockResolvedValue(vehicles) },
  };
  const db: any = {
    ...tx,
    compra: { ...tx.compra, findMany: jest.fn().mockResolvedValue([]) },
    cliente: { findUnique: jest.fn().mockResolvedValue({ id: 1, municipalidadId: 1 }) },
    vehiculo: { findMany: jest.fn().mockResolvedValue(vehicles) },
    $transaction: jest.fn((fn: (transaction: any) => unknown) => fn(tx)),
  };
  const clientes = { validarVehiculosDelCliente: options.validator ?? jest.fn().mockResolvedValue(undefined) };
  const valores = { calcularValorVehiculo: jest.fn(async (v: any, _periodo?: number, _fecha?: Date, _db?: unknown) => values.find((item) => item.vehiculoId === v.id)) };
  return { db, tx, clientes, valores, compraCreada, service: new ComprasService(db, new LogService(), clientes as any, valores as any) };
}

describe('ComprasService', () => {
  test('lista las compras del cliente autenticado', async () => {
    const { db, service } = setup();
    await expect(service.listarComprasCliente(1, user)).resolves.toEqual([]);
    expect(db.compra.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { clienteId: 1 } }));
  });

  test('impide al cliente consultar las compras de otro cliente', async () => {
    const { db, service } = setup();
    db.cliente.findUnique.mockResolvedValue({ id: 2, municipalidadId: 1 });
    await expect(service.listarComprasCliente(2, user)).rejects.toMatchObject({ codigo: 403 });
    expect(db.compra.findMany).not.toHaveBeenCalled();
  });

  test('impide al cliente leer el detalle de una compra ajena', async () => {
    const { db, service } = setup();
    db.compra.findUnique.mockResolvedValue({ id: 90, clienteId: 2, municipalidadId: 1 });
    db.cliente.findUnique.mockResolvedValue({ id: 2, municipalidadId: 1 });
    await expect(service.obtenerCompra(90, user)).rejects.toMatchObject({ codigo: 403 });
  });

  test('cotiza vehículos como vista previa sin persistir una cotización', async () => {
    const { db, service, valores } = setup({ vehicles: [vehicle(1), vehicle(2, 'moto')], values: [
      { vehiculoId: 1, patente: 'ABCD1', tipo: 'auto', marca: 'A', modelo: 'Uno', anio: 2020, valorBaseCLP: 80, cargos: [], descuentos: [], totalCargosCLP: 0, totalDescuentosCLP: 0, totalCLP: 80 },
      { vehiculoId: 2, patente: 'ABCD2', tipo: 'moto', marca: 'B', modelo: 'Dos', anio: 2021, valorBaseCLP: 120, cargos: [], descuentos: [], totalCargosCLP: 0, totalDescuentosCLP: 0, totalCLP: 120 },
    ] });
    const result = await service.crearCotizacion({ clienteId: 1, vehiculoIds: [1, 2], periodo: 2026 }, user);
    expect(result.totalCLP).toBe(200);
    expect(result.vehiculos).toHaveLength(2);
    expect(valores.calcularValorVehiculo).toHaveBeenCalledTimes(2);
    expect(db.cotizacion).toBeUndefined();
  });

  test('recalcula dos vehículos dentro de la transacción y crea compra con desglose y cuotas exactas', async () => {
    const { service, tx, valores } = setup({ vehicles: [vehicle(1), vehicle(2, 'moto')], values: [
      { vehiculoId: 1, patente: 'ABCD1', tipo: 'auto', marca: 'A', modelo: 'Uno', anio: 2020, valorBaseCLP: 80, cargos: [{ descripcion: 'Cargo', naturaleza: 'CARGO', tipo: 'MONTO_FIJO', valor: 10, montoCLP: 10 }], descuentos: [], totalCargosCLP: 10, totalDescuentosCLP: 0, totalCLP: 90 },
      { vehiculoId: 2, patente: 'ABCD2', tipo: 'moto', marca: 'B', modelo: 'Dos', anio: 2021, valorBaseCLP: 10, cargos: [], descuentos: [], totalCargosCLP: 0, totalDescuentosCLP: 0, totalCLP: 10 },
    ] });
    await service.crearCompra({ ...input, vehiculoIds: [1, 2], modalidad: ModalidadPago.DOS_CUOTAS }, 'test-key-0001', user);
    const data = tx.compra.create.mock.calls[0]?.[0].data;
    expect(valores.calcularValorVehiculo).toHaveBeenCalledTimes(2);
    expect(valores.calcularValorVehiculo.mock.calls[0]?.[3]).toBe(tx);
    expect(data.totalCLP).toBe(100);
    expect(data.detalles.create.map((d: any) => d.totalCLP)).toEqual([90, 10]);
    expect(data.detalles.create[0].cargosAplicados.create).toEqual([
      { descripcion: 'Cargo', naturaleza: 'CARGO', tipo: 'MONTO_FIJO', valor: 10, montoCLP: 10 },
    ]);
    expect(data.cuotas.create).toEqual([{ numero: 1, montoCLP: 50 }, { numero: 2, montoCLP: 50 }]);
  });

  test('divide un total impar sin perder pesos', async () => {
    const { service, tx } = setup({ values: [{ vehiculoId: 1, patente: 'ABCD1', tipo: 'auto', marca: null, modelo: null, anio: 2022, valorBaseCLP: 101, cargos: [], descuentos: [], totalCargosCLP: 0, totalDescuentosCLP: 0, totalCLP: 101 }] });
    await service.crearCompra({ ...input, modalidad: ModalidadPago.DOS_CUOTAS }, 'test-key-0002', user);
    expect(tx.compra.create.mock.calls[0]?.[0].data.cuotas.create).toEqual([{ numero: 1, montoCLP: 50 }, { numero: 2, montoCLP: 51 }]);
  });

  test('rechaza vehículos ya no elegibles y no escribe compra', async () => {
    const validator = jest.fn().mockRejectedValue(new AppError(409, 'Uno o más vehículos no están disponibles para la compra.'));
    const { service, tx } = setup({ validator });
    await expect(service.crearCompra(input, 'test-key-0003', user)).rejects.toMatchObject({ codigo: 409 });
    expect(tx.compra.create).not.toHaveBeenCalled();
  });

  test('no reutiliza una clave de compra para otro contenido', async () => {
    const { service, tx } = setup();
    tx.compra.findUnique.mockResolvedValue({ id: 90, clienteId: 1, municipalidadId: 1, periodo: 2026, modalidad: ModalidadPago.TOTAL, detalles: [{ vehiculoId: 1 }] });
    await expect(service.crearCompra({ ...input, modalidad: ModalidadPago.DOS_CUOTAS }, 'test-key-0004', user)).rejects.toMatchObject({ codigo: 409 });
    expect(tx.compra.create).not.toHaveBeenCalled();
  });
});
