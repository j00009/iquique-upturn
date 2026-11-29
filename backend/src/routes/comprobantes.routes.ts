import { Router } from 'express';
import { ComprobantesController } from '../controllers/comprobantes.controller';
import { authRequired } from '../middlewares/autenticar';

export function crearRutasComprobantes(controller: ComprobantesController): Router {
  const router = Router();
  router.use(authRequired);
  router.get('/pagos/:pagoId/comprobante', controller.obtener);
  router.get('/pagos/:pagoId/comprobante/pdf', controller.pdf);
  router.get('/compras/:id/comprobantes', controller.historial);
  return router;
}
