import { Routes } from '@angular/router';
import { clienteGuard } from './core/auth.guard';
import { TabsPage } from './pages/tabs/tabs.page';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login/login.page').then((page) => page.LoginPage) },
  {
    path: 'tabs', component: TabsPage, canActivate: [clienteGuard], children: [
      { path: 'vehiculos', loadComponent: () => import('./pages/vehicles/vehicles.page').then((page) => page.VehiclesPage) },
      { path: 'compras', loadComponent: () => import('./pages/purchases/purchases.page').then((page) => page.PurchasesPage) },
      { path: 'compras/:id', loadComponent: () => import('./pages/purchase-detail/purchase-detail.page').then((page) => page.PurchaseDetailPage) },
      { path: 'comprobantes/:pagoId', loadComponent: () => import('./pages/receipt/receipt.page').then((page) => page.ReceiptPage) },
      { path: 'cuenta', loadComponent: () => import('./pages/account/account.page').then((page) => page.AccountPage) },
      { path: '', pathMatch: 'full', redirectTo: 'vehiculos' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'tabs/vehiculos' },
  { path: '**', redirectTo: 'tabs/vehiculos' },
];
