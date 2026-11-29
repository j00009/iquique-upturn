import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AlertService } from '../services/alert';
import { AuthService } from '../services/auth';

export const clienteFichaGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const usuario = auth.usuario();
  if (!auth.autenticado()) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  if (usuario?.rol === 'ADMIN' || usuario?.rol === 'FUNCIONARIO') return true;
  if (usuario?.rol === 'CLIENTE' && usuario.clienteId === Number(route.paramMap.get('id'))) return true;
  inject(AlertService).warning('Solo puedes consultar tu propia ficha de cliente.');
  return router.createUrlTree(['/acceso-denegado']);
};
