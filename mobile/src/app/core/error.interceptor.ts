import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AlertService } from './alert.service';
import { AuthService } from './auth.service';

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const alerts = inject(AlertService);
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(request).pipe(catchError((error: unknown) => {
    if (error instanceof HttpErrorResponse) {
      const enLogin = request.url.endsWith('/auth/login');
      if (error.status === 401) {
        if (!enLogin) auth.cerrarSesion(false);
        if (!enLogin) void router.navigateByUrl('/login');
        if (!enLogin) alerts.warning('La sesión terminó. Vuelve a iniciar sesión.');
      } else if (error.status === 403) {
        alerts.warning(error.error?.mensaje || 'No tienes permiso para consultar estos datos.');
      } else if (error.status === 0) {
        alerts.error('No se pudo conectar con el servidor.');
      } else if (!enLogin) {
        alerts.error(error.error?.mensaje || 'Ocurrió un error al consultar la API.');
      }
    } else {
      alerts.error('Ocurrió un error inesperado.');
    }
    return throwError(() => error);
  }));
};
