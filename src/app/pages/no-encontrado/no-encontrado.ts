import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-no-encontrado', standalone: true, imports: [RouterLink],
  template: `<section class="pagina"><p class="eyebrow">Página no disponible</p><h1>No encontramos esa pantalla</h1><p class="pagina__intro">Revisa el enlace o vuelve a una sección disponible desde el menú.</p><a class="boton" routerLink="/">Volver al inicio</a></section>`,
  styles: [`.eyebrow{color:var(--vehicle);font-weight:700}`],
})
export class NoEncontradoPage {}
