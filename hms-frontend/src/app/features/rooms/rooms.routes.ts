import { Routes } from '@angular/router';
import { UserRole } from '../../core/constants/roles.const';
import { roleGuard } from '../../core/guards/role.guard';
import { RoomRackComponent } from './room-rack/room-rack.component';
import { RoomSetupComponent } from './room-setup/room-setup.component';

export const ROOMS_ROUTES: Routes = [
  { path: '', redirectTo: 'rack', pathMatch: 'full' },
  {
    path: 'rack',
    component: RoomRackComponent,
    canActivate: [roleGuard],
    data: { roles: [UserRole.Admin, UserRole.FrontDesk, UserRole.Housekeeping] },
  },
  {
    path: 'setup',
    component: RoomSetupComponent,
    canActivate: [roleGuard],
    data: { roles: [UserRole.Admin] },
  },
];
