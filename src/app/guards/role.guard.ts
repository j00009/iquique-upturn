import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';
import { AlertService } from '../services/alert';
import { UsuarioSesion } from '../models/api';

export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const usuario = auth.usuario();
  if (!auth.autenticado()) return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  const roles = route.data['roles'] as UsuarioSesion['rol'][] | undefined;
  if (!usuario || (roles?.length && !roles.includes(usuario.rol))) {
    inject(AlertService).warning('No tienes permiso para acceder a esta sección.');
    return router.createUrlTree(['/acceso-denegado']);
  }
  return true;
};
