import type { Request, Response } from 'express';
import { AppError } from '../errors/app-error';
import { compraIdSchema } from '../schemas/compras.schema';
import { ComprobanteService } from '../services/comprobante.service';
import type { UsuarioAutenticado } from '../types/usuario-autenticado';

export class ComprobantesController {
  constructor(private readonly service: ComprobanteService) {}

  obtener = async (req: Request, res: Response) => {
    const id = this.pagoId(req);
    res.json(await this.service.armar(id, this.user(req)));
  };

  pdf = async (req: Request, res: Response) => {
    const id = this.pagoId(req);
    const { comprobante, pdf } = await this.service.generarPdf(id, this.user(req));
    const nombre = `comprobante-${comprobante.folio.replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`;
    res.status(200).set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${nombre}"` }).send(pdf);
  };

  historial = async (req: Request, res: Response) => {
    const parsed = compraIdSchema.safeParse(req.params);
    if (!parsed.success) throw new AppError(400, 'El identificador de compra no es válido.', parsed.error.issues);
    res.json(await this.service.listarCompra(parsed.data.id, this.user(req)));
  };

  private pagoId(req: Request): number {
    const parsed = compraIdSchema.safeParse({ id: req.params.pagoId });
    if (!parsed.success) throw new AppError(400, 'El identificador de pago no es válido.', parsed.error.issues);
    return parsed.data.id;
  }

  private user(req: Request): UsuarioAutenticado {
    if (!req.usuario) throw new AppError(401, 'Se requiere autenticación.');
    return req.usuario;
  }
}
