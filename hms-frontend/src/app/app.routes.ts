import { Routes } from '@angular/router';
import { UserRole } from './core/constants/roles.const';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { AuthLayoutComponent } from './core/layout/auth-layout/auth-layout.component';
import { MainLayoutComponent } from './core/layout/main-layout/main-layout.component';

export const routes: Routes = [
  {
    path: 'auth',
    component: AuthLayoutComponent,
    children: [
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/login/login.component').then((m) => m.LoginComponent),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Accountant] },
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'reservations',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.FrontDesk] },
        loadChildren: () =>
          import('./features/reservations/reservations.routes').then((m) => m.RESERVATIONS_ROUTES),
      },
      {
        path: 'rooms',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Housekeeping] },
        loadChildren: () =>
          import('./features/rooms/rooms.routes').then((m) => m.ROOMS_ROUTES),
      },
      {
        path: 'guests',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.FrontDesk] },
        loadChildren: () =>
          import('./features/guests/guests.routes').then((m) => m.GUESTS_ROUTES),
      },
      {
        path: 'housekeeping',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Housekeeping] },
        loadChildren: () =>
          import('./features/housekeeping/housekeeping.routes').then((m) => m.HOUSEKEEPING_ROUTES),
      },
      {
        path: 'folios',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Accountant] },
        loadChildren: () =>
          import('./features/folios/folios.routes').then((m) => m.FOLIOS_ROUTES),
      },
      {
        path: 'pos',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.POS_Cashier, UserRole.FrontDesk] },
        loadChildren: () =>
          import('./features/pos/pos.routes').then((m) => m.POS_ROUTES),
      },
      {
        path: 'reports',
        canActivate: [roleGuard],
        data: { roles: [UserRole.Admin, UserRole.Accountant] },
        loadChildren: () =>
          import('./features/reports/reports.routes').then((m) => m.REPORTS_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
