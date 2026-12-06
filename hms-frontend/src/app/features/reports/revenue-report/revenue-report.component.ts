import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RevenueReportSummary } from '../../../core/models/report.model';
import { ReportService } from '../../../core/services/report.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-revenue-report',
  standalone: true,
  imports: [FormsModule, RouterLink, PageHeaderComponent, CurrencyPhpPipe],
  templateUrl: './revenue-report.component.html',
  styleUrl: './revenue-report.component.scss',
})
export class RevenueReportComponent implements OnInit {
  private readonly reportService = inject(ReportService);

  readonly startDate = signal(isoOffset(-6));
  readonly endDate = signal(isoOffset(0));
  readonly report = signal<RevenueReportSummary | null>(null);

  ngOnInit(): void {
    this.loadReport();
  }

  loadReport(): void {
    this.reportService
      .getRevenueReport({ startDate: this.startDate(), endDate: this.endDate() })
      .subscribe((res) => this.report.set(res));
  }

  exportCsv(): void {
    const rep = this.report();
    if (!rep || typeof window === 'undefined') return;
    const header = 'Category,Amount,Share %,Transactions';
    const rows = rep.byCategory.map(
      (c) => `${c.category},${c.amount},${c.percentage},${c.transactionCount}`,
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `revenue-report-${rep.startDate}-to-${rep.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
