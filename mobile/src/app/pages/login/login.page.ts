import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton, IonCard, IonCardContent, IonCardHeader, IonCardSubtitle, IonCardTitle, IonContent, IonInput, IonItem, IonList, IonNote } from '@ionic/angular';
import { validarCorreo } from '../../../../../shared/validators';
import { AlertService } from '../../core/alert.service';
import { AuthService } from '../../core/auth.service';
import { LogService } from '../../core/log.service';

@Component({
  selector: 'app-login-page', standalone: true,
  imports: [ReactiveFormsModule, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, IonList, IonItem, IonInput, IonNote, IonButton],
  templateUrl: './login.page.html', styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly alerts = inject(AlertService);
  private readonly logs = inject(LogService);
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, (control: AbstractControl) => validarCorreo(String(control.value ?? '')) ? null : { email: true }]],
    password: ['', Validators.required],
  });

  controlInvalido(nombre: 'correo' | 'password'): boolean {
    const control = this.form.controls[nombre];
    return control.invalid && (control.touched || this.enviado());
  }

  ingresar(): void {
    this.enviado.set(true);
    if (this.form.invalid || this.enviando()) { this.form.markAllAsTouched(); return; }
    this.enviando.set(true);
    this.logs.info('mobile.login.intento');
    const { correo, password } = this.form.getRawValue();
    this.auth.login(correo.trim(), password).subscribe({
      next: ({ usuario }) => {
        this.enviando.set(false);
        if (usuario.rol !== 'CLIENTE' || usuario.clienteId === null) {
          this.auth.cerrarSesion(false);
          this.alerts.warning('Inicia sesión con una cuenta de cliente para usar la app móvil.');
          return;
        }
        this.logs.info('mobile.login.exitoso');
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl?.startsWith('/tabs') ? returnUrl : '/tabs/vehiculos');
      },
      error: () => {
        this.enviando.set(false);
        this.logs.warning('mobile.login.fallido');
        this.alerts.error('Correo o contraseña incorrectos.');
      },
    });
  }
}
