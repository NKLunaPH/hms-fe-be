import { Routes } from '@angular/router';
import { HousekeepingBoardComponent } from './housekeeping-board/housekeeping-board.component';
import { MaintenanceLogsComponent } from './maintenance-logs/maintenance-logs.component';

export const HOUSEKEEPING_ROUTES: Routes = [
  { path: '', redirectTo: 'board', pathMatch: 'full' },
  { path: 'board', component: HousekeepingBoardComponent },
  { path: 'maintenance', component: MaintenanceLogsComponent },
];
