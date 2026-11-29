import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';

@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly toasts = inject(ToastController);

  success(message: string): void { void this.present(message, 'success'); }
  warning(message: string): void { void this.present(message, 'warning'); }
  error(message: string): void { void this.present(message, 'danger'); }
  info(message: string): void { void this.present(message, 'primary'); }

  private async present(message: string, color: 'success' | 'warning' | 'danger' | 'primary'): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration: 4200, position: 'bottom', buttons: [{ text: 'Cerrar', role: 'cancel' }] });
    await toast.present();
  }
}
