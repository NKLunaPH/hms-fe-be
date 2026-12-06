import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { OccupancyReportSummary } from '../../../core/models/report.model';
import { ReportService } from '../../../core/services/report.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-occupancy-report',
  standalone: true,
  imports: [FormsModule, RouterLink, PageHeaderComponent, CurrencyPhpPipe],
  templateUrl: './occupancy-report.component.html',
  styleUrl: './occupancy-report.component.scss',
})
export class OccupancyReportComponent implements OnInit {
  private readonly reportService = inject(ReportService);

  readonly startDate = signal(isoOffset(-6));
  readonly endDate = signal(isoOffset(0));
  readonly report = signal<OccupancyReportSummary | null>(null);

  ngOnInit(): void {
    this.loadReport();
  }

  loadReport(): void {
    this.reportService
      .getOccupancyReport({ startDate: this.startDate(), endDate: this.endDate() })
      .subscribe((res) => this.report.set(res));
  }

  exportCsv(): void {
    const rep = this.report();
    if (!rep || typeof window === 'undefined') return;
    const header = 'Date,Occupied Rooms,Total Rooms,Occupancy %,Room Revenue,ADR,RevPAR';
    const rows = rep.dailyBreakdown.map(
      (d) =>
        `${d.date},${d.occupiedRooms},${d.totalRooms},${d.occupancyRate},${d.roomRevenue},${d.adr},${d.revPar}`,
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `occupancy-report-${rep.startDate}-to-${rep.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
