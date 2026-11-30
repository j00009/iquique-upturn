import { Injectable, inject } from '@angular/core';
import { LoadingController } from '@ionic/angular';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly controller = inject(LoadingController);
  private count = 0;
  private overlay?: HTMLIonLoadingElement;
  private creating?: Promise<void>;

  iniciar(): void {
    this.count += 1;
    if (this.count === 1) this.creating = this.mostrar();
  }

  terminar(): void {
    this.count = Math.max(0, this.count - 1);
    if (this.count === 0) void this.ocultar();
  }

  private async mostrar(): Promise<void> {
    const overlay = await this.controller.create({ message: 'Cargando…', spinner: 'crescent', backdropDismiss: false });
    this.overlay = overlay;
    if (this.count > 0) await overlay.present();
    else await overlay.dismiss();
  }

  private async ocultar(): Promise<void> {
    await this.creating;
    const overlay = this.overlay;
    this.overlay = undefined;
    this.creating = undefined;
    if (overlay) await overlay.dismiss();
  }
}
