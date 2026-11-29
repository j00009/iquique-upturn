import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AlertService } from './alert.service';
import { AuthService } from './auth.service';

export const clienteGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.autenticado()) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  const usuario = auth.usuario();
  if (!usuario || usuario.rol !== 'CLIENTE' || usuario.clienteId === null) {
    inject(AlertService).warning('Esta aplicación está disponible para cuentas de cliente.');
    return router.createUrlTree(['/login']);
  }
  return true;
};
