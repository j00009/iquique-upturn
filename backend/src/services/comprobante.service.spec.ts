import { EstadoCuota, ModalidadPago } from '@prisma/client';
import { ComprobanteService } from './comprobante.service';
import { LogService } from './log.service';

describe('ComprobanteService', () => {
  test('el folio, vehículos, importes y saldo del JSON aparecen en el texto del PDF', async () => {
    const pago = {
      id: 7,
      folio: 'MUN-2026-000042',
      montoCLP: 5000,
      fechaPago: new Date('2026-11-29T12:00:00Z'),
      cuota: { numero: 1 },
      compra: {
        clienteId: 2,
        municipalidadId: 1,
        municipalidad: { nombre: 'Municipalidad de Iquique' },
        cliente: { nombre: 'María Soto', rut: '12345678-5' },
        periodo: 2026,
        modalidad: ModalidadPago.DOS_CUOTAS,
        totalCLP: 10000,
        montoPagadoCLP: 5000,
        detalles: [{
          patente: 'ABCD12', tipo: 'auto', periodo: 2026, valorBaseCLP: 4000,
          totalCargosCLP: 1500, totalDescuentosCLP: 500, totalCLP: 5000,
          cargosAplicados: [
            { id: 1, naturaleza: 'CARGO', descripcion: 'Derecho', montoCLP: 1500 },
            { id: 2, naturaleza: 'DESCUENTO', descripcion: 'Rebaja', montoCLP: 500 },
          ],
        }, {
          patente: 'EFGH34', tipo: 'moto', periodo: 2026, valorBaseCLP: 5000,
          totalCargosCLP: 0, totalDescuentosCLP: 0, totalCLP: 5000, cargosAplicados: [],
        }],
        cuotas: [{ id: 11, numero: 1, estado: EstadoCuota.PAGADA, montoCLP: 5000 }, { id: 12, numero: 2, estado: EstadoCuota.PENDIENTE, montoCLP: 5000 }],
        pagos: [{ id: 7, cuotaId: 11, montoCLP: 5000, fechaPago: new Date('2026-11-29T12:00:00Z') }],
      },
    };
    const db = { pago: { findUnique: jest.fn().mockResolvedValue(pago) } } as any;
    const service = new ComprobanteService(db, new LogService());
    const json = await service.armar(7, { id: 3, correo: 'cliente@example.cl', rol: 'CLIENTE', clienteId: 2, municipalidadId: 1 });
    const { pdf } = await service.generarPdf(7, { id: 3, correo: 'cliente@example.cl', rol: 'CLIENTE', clienteId: 2, municipalidadId: 1 });
    const textoPdf = extraerTexto(pdf);

    const importesVehiculos = json.vehiculos.flatMap((vehiculo) => [
      vehiculo.patente,
      pesos(vehiculo.valorBaseCLP),
      pesos(vehiculo.totalCLP),
      ...vehiculo.cargos.map((cargo) => pesos(cargo.montoCLP)),
      ...vehiculo.descuentos.map((descuento) => pesos(-descuento.montoCLP)),
    ]);
    for (const texto of [json.folio, ...importesVehiculos, pesos(json.totalCompraCLP), pesos(json.montoPagadoCLP), pesos(json.saldoCLP), 'Cuota 1 de 2']) {
      expect(textoPdf).toContain(texto);
    }
    expect(textoPdf).not.toMatch(/password|token|eyJhbGci/i);
    expect(json.saldoCLP).toBe(5000);
    expect(json.vehiculos[0]!.totalCLP).toBe(5000);
    expect(textoPdf).toContain('Saldo');
  });

  test('deniega JSON, historial y PDF a un cliente que no es dueño de la compra', async () => {
    const db: any = {
      pago: { findUnique: jest.fn().mockResolvedValue({ id: 7, compra: { clienteId: 1, municipalidadId: 1 } }) },
      compra: { findUnique: jest.fn().mockResolvedValue({ id: 90, clienteId: 1, municipalidadId: 1, pagos: [{ id: 7 }] }) },
    };
    const service = new ComprobanteService(db, new LogService());
    const otroCliente = { id: 4, correo: 'otro@example.cl', rol: 'CLIENTE' as const, clienteId: 2, municipalidadId: 1 };

    await expect(service.armar(7, otroCliente)).rejects.toMatchObject({ codigo: 403 });
    await expect(service.listarCompra(90, otroCliente)).rejects.toMatchObject({ codigo: 403 });
    await expect(service.generarPdf(7, otroCliente)).rejects.toMatchObject({ codigo: 403 });
  });
});

function extraerTexto(pdf: Buffer): string {
  const contenido = pdf.toString('latin1');
  return [...contenido.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
    .flatMap(([, stream]) => [...(stream ?? '').matchAll(/<([\da-f]+)>/gi)].map(([, hex]) => Buffer.from(hex ?? '', 'hex').toString('latin1')))
    .join('');
}

function pesos(monto: number): string {
  return `$${new Intl.NumberFormat('es-CL').format(monto)}`;
}
