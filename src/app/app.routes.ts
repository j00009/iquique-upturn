import { Routes } from '@angular/router';
import { Inicio } from './pages/inicio/inicio';
import { Busqueda } from './pages/busqueda/busqueda';
import { Detalle } from './pages/detalle/detalle';
import { Formulario } from './pages/formulario/formulario';
import { Pagar } from './pages/pagar/pagar';
import { Comprobante } from './pages/comprobante/comprobante';
import { Historial } from './pages/historial/historial';
import { LoginPage } from './pages/login/login';
import { ClientesPage } from './pages/clientes/clientes';
import { ClienteDetallePage } from './pages/cliente-detalle/cliente-detalle';
import { authGuard } from './guards/auth.guard';
import { clienteFichaGuard } from './guards/cliente-ficha.guard';
import { CotizacionPage } from './pages/cotizacion/cotizacion';
import { CompraPage } from './pages/compra/compra';
import { AccesoDenegadoPage } from './pages/acceso-denegado/acceso-denegado';
import { NoEncontradoPage } from './pages/no-encontrado/no-encontrado';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  { path: '', component: Inicio, title: 'Inicio' },
  { path: 'busqueda', component: Busqueda, title: 'Buscar permiso' },
  { path: 'permiso/:patente', component: Detalle, title: 'Detalle del permiso' },
  { path: 'permiso/:patente/datos', component: Formulario, title: 'Completar datos' },
  { path: 'pago/:permisoId', component: Pagar, title: 'Pago' },
  { path: 'comprobante/:pagoId', component: Comprobante, title: 'Comprobante' },
  { path: 'historial', component: Historial, title: 'Historial de pagos' },
  { path: 'login', component: LoginPage, title: 'Iniciar sesión' },
  { path: 'clientes', component: ClientesPage, canActivate: [roleGuard], data: { roles: ['ADMIN', 'FUNCIONARIO'] }, title: 'Clientes' },
  { path: 'clientes/:id', component: ClienteDetallePage, canActivate: [clienteFichaGuard], title: 'Ficha de cliente' },
  { path: 'cotizacion', component: CotizacionPage, canActivate: [authGuard], title: 'Cotización' },
  { path: 'compras/:id', component: CompraPage, canActivate: [authGuard], title: 'Detalle de compra' },
  { path: 'mis-compras', loadComponent: () => import('./pages/mis-compras/mis-compras').then((page) => page.MisComprasPage), canActivate: [roleGuard], data: { roles: ['CLIENTE'] }, title: 'Mis compras' },
  { path: 'administracion/tarifas', loadComponent: () => import('./pages/tarifas/tarifas').then((page) => page.TarifasPage), canActivate: [roleGuard], data: { roles: ['ADMIN', 'FUNCIONARIO'] }, title: 'Tarifas' },
  { path: 'administracion/cargos', loadComponent: () => import('./pages/cargos/cargos').then((page) => page.CargosPage), canActivate: [roleGuard], data: { roles: ['ADMIN', 'FUNCIONARIO'] }, title: 'Cargos adicionales' },
  { path: 'administracion/calculo', loadComponent: () => import('./pages/calculo/calculo').then((page) => page.CalculoPage), canActivate: [roleGuard], data: { roles: ['ADMIN', 'FUNCIONARIO'] }, title: 'Vista previa de cálculo' },
  { path: 'acceso-denegado', component: AccesoDenegadoPage, title: 'Acceso denegado' },
  { path: '**', component: NoEncontradoPage, title: 'Página no encontrada' },
];
