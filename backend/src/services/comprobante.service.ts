import { ModalidadPago, Prisma, PrismaClient } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { AppError } from '../errors/app-error';
import { LogService } from './log.service';
import type { UsuarioAutenticado } from '../types/usuario-autenticado';

const comprobanteInclude = {
  compra: {
    include: {
      municipalidad: { select: { nombre: true } },
      cliente: { select: { nombre: true, rut: true } },
      detalles: {
        orderBy: { id: 'asc' as const },
        include: { cargosAplicados: { orderBy: { id: 'asc' as const } } },
      },
      cuotas: { orderBy: { numero: 'asc' as const } },
      pagos: { select: { id: true, cuotaId: true, montoCLP: true, fechaPago: true }, orderBy: [{ fechaPago: 'asc' as const }, { id: 'asc' as const }] },
    },
  },
  cuota: true,
} satisfies Prisma.PagoInclude;

export type Comprobante = Awaited<ReturnType<ComprobanteService['armar']>>;

export class ComprobanteService {
  constructor(private readonly db: PrismaClient, private readonly logs: LogService) {}

  async armar(pagoId: number, user: UsuarioAutenticado) {
    const pago = await this.db.pago.findUnique({ where: { id: pagoId }, include: comprobanteInclude });
    if (!pago) throw new AppError(404, 'No se encontró el pago.');
    this.validarAcceso(pago.compra, user);

    const compra = pago.compra;
    const vehiculos = compra.detalles.map((detalle) => ({
      patente: detalle.patente,
      tipo: detalle.tipo,
      periodo: detalle.periodo,
      valorBaseCLP: detalle.valorBaseCLP,
      cargos: detalle.cargosAplicados.filter((cargo) => cargo.naturaleza === 'CARGO').map((cargo) => ({ descripcion: cargo.descripcion, montoCLP: cargo.montoCLP })),
      descuentos: detalle.cargosAplicados.filter((cargo) => cargo.naturaleza === 'DESCUENTO').map((cargo) => ({ descripcion: cargo.descripcion, montoCLP: cargo.montoCLP })),
      totalCargosCLP: detalle.totalCargosCLP,
      totalDescuentosCLP: detalle.totalDescuentosCLP,
      totalCLP: detalle.totalCLP,
    }));
    const base = {
      pagoId: pago.id,
      folio: pago.folio,
      municipalidad: compra.municipalidad.nombre,
      fecha: pago.fechaPago,
      cliente: { nombre: compra.cliente.nombre, rut: compra.cliente.rut },
      vehiculos,
      periodo: compra.periodo,
      totalCompraCLP: compra.totalCLP,
      modalidad: compra.modalidad,
      montoPagadoCLP: pago.montoCLP,
    };
    const pagosAlMomento = compra.pagos.filter((item) => item.fechaPago <= pago.fechaPago || item.id === pago.id);
    const pagadoAlMomento = pagosAlMomento.reduce((total, item) => total + item.montoCLP, 0);
    const cuotasPagadasAlMomento = new Set(pagosAlMomento.map((item) => item.cuotaId));
    const cuotasPendientes = compra.cuotas.filter((cuota) => !cuotasPagadasAlMomento.has(cuota.id));
    return compra.modalidad === ModalidadPago.DOS_CUOTAS
      ? {
        ...base,
        cuota: { numero: pago.cuota.numero, total: 2 },
        saldoCLP: compra.totalCLP - pagadoAlMomento,
        montoPagadoAcumuladoCLP: pagadoAlMomento,
        cuotasPendientes: cuotasPendientes.map((cuota) => ({ numero: cuota.numero, montoCLP: cuota.montoCLP })),
      }
      : { ...base, saldoCLP: compra.totalCLP - pagadoAlMomento, montoPagadoAcumuladoCLP: pagadoAlMomento, cuotasPendientes: [] };
  }

  async generarPdf(pagoId: number, user: UsuarioAutenticado): Promise<{ comprobante: Comprobante; pdf: Buffer }> {
    try {
      const comprobante = await this.armar(pagoId, user);
      const pdf = await this.renderizar(comprobante);
      this.logs.info('comprobantes.pdf', user.id, `pagoId=${pagoId}; resultado=exito`);
      return { comprobante, pdf };
    } catch (error) {
      this.logs.error('comprobantes.pdf', user.id, `pagoId=${pagoId}; resultado=error`);
      throw error;
    }
  }

  async listarCompra(compraId: number, user: UsuarioAutenticado) {
    const compra = await this.db.compra.findUnique({ where: { id: compraId }, select: { id: true, clienteId: true, municipalidadId: true, pagos: { select: { id: true }, orderBy: [{ fechaPago: 'desc' }, { id: 'desc' }] } } });
    if (!compra) throw new AppError(404, 'No se encontró la compra.');
    this.validarAcceso(compra, user);
    const comprobantes = await Promise.all(compra.pagos.map(({ id }) => this.armar(id, user)));
    this.logs.info('comprobantes.historial', user.id);
    return comprobantes;
  }

  private validarAcceso(compra: { clienteId: number; municipalidadId: number }, user: UsuarioAutenticado): void {
    if (user.rol === 'CLIENTE' && user.clienteId !== compra.clienteId) throw new AppError(403, 'No tiene permiso para acceder a esta compra.');
    if (user.rol === 'FUNCIONARIO' && user.municipalidadId !== compra.municipalidadId) throw new AppError(403, 'Solo puede acceder a compras de su municipalidad.');
  }

  private renderizar(comprobante: Comprobante): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48, compress: false });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('error', reject);
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      doc.font('Helvetica-Bold').fontSize(17).text(comprobante.municipalidad, { align: 'center' });
      doc.fontSize(14).text('Comprobante de pago', { align: 'center' });
      doc.moveDown(0.7).font('Helvetica').fontSize(10);
      doc.text(`Folio: ${comprobante.folio}`);
      doc.text(`Fecha: ${fechaLegible(comprobante.fecha)}`);
      doc.text(`Cliente: ${comprobante.cliente.nombre} (${comprobante.cliente.rut})`);
      doc.text(`Período: ${comprobante.periodo}`);
      doc.moveDown();

      for (const vehiculo of comprobante.vehiculos) {
        if (doc.y > 680) doc.addPage();
        doc.font('Helvetica-Bold').fontSize(10).text(`Vehículo ${vehiculo.patente} · ${vehiculo.tipo}`);
        doc.font('Helvetica').fontSize(9);
        const y = doc.y + 4;
        doc.text('Concepto', 54, y, { width: 300 });
        doc.text('Monto', 400, y, { width: 140, align: 'right' });
        doc.moveDown(1.3);
        this.fila(doc, 'Valor base', vehiculo.valorBaseCLP);
        for (const cargo of vehiculo.cargos) this.fila(doc, `Cargo: ${cargo.descripcion}`, cargo.montoCLP);
        for (const descuento of vehiculo.descuentos) this.fila(doc, `Descuento: ${descuento.descripcion}`, -descuento.montoCLP);
        this.fila(doc, `Total vehículo ${vehiculo.patente}`, vehiculo.totalCLP, true);
        doc.moveDown(0.7);
      }

      if (doc.y > 690) doc.addPage();
      doc.moveDown(0.4);
      this.fila(doc, 'Total de la compra', comprobante.totalCompraCLP, true);
      doc.font('Helvetica').fontSize(9).text(`Modalidad: ${comprobante.modalidad === ModalidadPago.DOS_CUOTAS ? '2 cuotas' : 'pago total'}`, 54, doc.y, { width: 330 });
      doc.moveDown(0.75);
      this.fila(doc, 'Monto pagado', comprobante.montoPagadoCLP, true);
      this.fila(doc, 'Saldo', comprobante.saldoCLP, true);
      if ('cuota' in comprobante) {
        doc.moveDown(0.2).font('Helvetica-Bold').text(`Cuota ${comprobante.cuota.numero} de ${comprobante.cuota.total}`);
        const pendientes = comprobante.cuotasPendientes.length
          ? comprobante.cuotasPendientes.map((cuota) => `${cuota.numero}: ${pesos(cuota.montoCLP)}`).join(', ')
          : 'ninguna';
        doc.font('Helvetica').text(`Cuotas pendientes: ${pendientes}`);
      }
      doc.moveDown(1.2).fontSize(8).fillColor('#555').text(`Folio ${comprobante.folio} · ${fechaLegible(comprobante.fecha)}`, { align: 'center' });
      doc.end();
    });
  }

  private fila(doc: PDFKit.PDFDocument, concepto: string, monto: number, bold = false): void {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    const y = doc.y;
    doc.text(concepto, 54, y, { width: 330 });
    doc.text(pesos(monto), 400, y, { width: 140, align: 'right' });
    doc.moveDown(0.75);
  }
}

function pesos(monto: number): string {
  return `$${new Intl.NumberFormat('es-CL').format(monto)}`;
}

function fechaLegible(fecha: Date): string {
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' }).format(fecha);
}
