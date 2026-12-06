import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  DashboardSummary,
  OccupancyReportSummary,
  ReportDateRange,
  RevenueReportSummary,
} from '../models/report.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly api = inject(ApiService);

  getDashboardSummary(): Observable<DashboardSummary> {
    return this.api.get<DashboardSummary>('/reports/dashboard');
  }

  getOccupancyReport(range: ReportDateRange): Observable<OccupancyReportSummary> {
    return this.api.get<OccupancyReportSummary>('/reports/occupancy', {
      startDate: range.startDate,
      endDate: range.endDate,
    });
  }

  getRevenueReport(range: ReportDateRange): Observable<RevenueReportSummary> {
    return this.api.get<RevenueReportSummary>('/reports/revenue', {
      startDate: range.startDate,
      endDate: range.endDate,
    });
  }
}
