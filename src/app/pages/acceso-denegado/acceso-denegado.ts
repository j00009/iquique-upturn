import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-acceso-denegado', standalone: true, imports: [RouterLink],
  template: `<section class="pagina"><p class="eyebrow">Acceso restringido</p><h1>No tienes permiso para ver esta sección</h1><p class="pagina__intro">Tu cuenta no tiene el rol o el vínculo municipal requerido.</p><a class="boton" routerLink="/">Volver al inicio</a></section>`,
  styles: [`.eyebrow{color:var(--vehicle);font-weight:700}`],
})
export class AccesoDenegadoPage {}
