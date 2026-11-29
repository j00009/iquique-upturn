import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonCard, IonCardContent, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-account-page', standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardContent, IonButton],
  template: `
    
      <ion-header><ion-toolbar color="primary"><ion-title>Mi cuenta</ion-title></ion-toolbar></ion-header>
      <ion-content><div class="page-space">
        @if (auth.usuario(); as usuario) {
          <ion-card><ion-card-content><p class="muted">Sesión iniciada como cliente</p><h2>{{ usuario.correo }}</h2><p>Cuenta vinculada a tu perfil municipal.</p></ion-card-content></ion-card>
          <ion-button expand="block" fill="outline" color="danger" (click)="salir()">Cerrar sesión</ion-button>
        }
      </div></ion-content>
    
  `,
})
export class AccountPage {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  salir(): void { this.auth.cerrarSesion(false); void this.router.navigateByUrl('/login'); }
}
