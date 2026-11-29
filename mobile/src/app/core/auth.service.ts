import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { UsuarioSesion } from './models';

interface LoginResponse { token: string; usuario: UsuarioSesion }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenKey = 'muni-iquique.mobile.jwt';
  private readonly usuarioActual = signal<UsuarioSesion | null>(null);
  readonly usuario = this.usuarioActual.asReadonly();

  login(correo: string, password: string) {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, { correo, password }).pipe(
      tap(({ token, usuario }) => {
        localStorage.setItem(this.tokenKey, token);
        this.usuarioActual.set(usuario);
      }),
    );
  }

  token(): string | null { return localStorage.getItem(this.tokenKey); }
  autenticado(): boolean { return !!this.token(); }

  async restaurarSesion(): Promise<void> {
    if (!this.token()) return;
    try {
      const respuesta = await firstValueFrom(this.http.get<{ usuario: UsuarioSesion }>(`${environment.apiUrl}/auth/me`));
      this.usuarioActual.set(respuesta.usuario);
    } catch {
      this.cerrarSesion(false);
    }
  }

  cerrarSesion(redirigir = true): void {
    localStorage.removeItem(this.tokenKey);
    this.usuarioActual.set(null);
    if (redirigir) void this.router.navigateByUrl('/login');
  }
}
