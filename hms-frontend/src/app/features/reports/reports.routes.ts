import { Routes } from '@angular/router';
import { OccupancyReportComponent } from './occupancy-report/occupancy-report.component';
import { RevenueReportComponent } from './revenue-report/revenue-report.component';

export const REPORTS_ROUTES: Routes = [
  { path: '', redirectTo: 'occupancy', pathMatch: 'full' },
  { path: 'occupancy', component: OccupancyReportComponent },
  { path: 'revenue', component: RevenueReportComponent },
];
