import { Routes } from '@angular/router';
import { UserRole } from '../../core/constants/roles.const';
import { roleGuard } from '../../core/guards/role.guard';
import { MenuManagementComponent } from './menu-management/menu-management.component';
import { PosTerminalComponent } from './pos-terminal/pos-terminal.component';

export const POS_ROUTES: Routes = [
  { path: '', redirectTo: 'terminal', pathMatch: 'full' },
  { path: 'terminal', component: PosTerminalComponent },
  {
    path: 'menu',
    component: MenuManagementComponent,
    canActivate: [roleGuard],
    data: { roles: [UserRole.Admin, UserRole.POS_Cashier] },
  },
];
