import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IonTabBar, IonTabButton, IonTabs, IonLabel, IonRouterOutlet } from '@ionic/angular';

@Component({
  selector: 'app-tabs', standalone: true,
  imports: [RouterLink, RouterLinkActive, IonTabs, IonTabBar, IonTabButton, IonLabel, IonRouterOutlet],
  template: `
    <ion-tabs>
      <ion-router-outlet></ion-router-outlet>
      <ion-tab-bar slot="bottom" color="light">
        <ion-tab-button tab="vehiculos" routerLink="/tabs/vehiculos" routerLinkActive="tab-selected"><ion-label>Vehículos</ion-label></ion-tab-button>
        <ion-tab-button tab="compras" routerLink="/tabs/compras" routerLinkActive="tab-selected"><ion-label>Compras</ion-label></ion-tab-button>
        <ion-tab-button tab="cuenta" routerLink="/tabs/cuenta" routerLinkActive="tab-selected"><ion-label>Cuenta</ion-label></ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: [`
    ion-tab-bar { min-height: 56px; padding-bottom: env(safe-area-inset-bottom); }
    ion-tab-button { min-height: 56px; --color-selected: #123c5a; }
  `],
})
export class TabsPage {}
