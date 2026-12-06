import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserRole } from '../../core/constants/roles.const';
import { ReservationStatus } from '../../core/constants/status.const';
import { DashboardSummary } from '../../core/models/report.model';
import { Reservation } from '../../core/models/reservation.model';
import { ReportService } from '../../core/services/report.service';
import { ReservationService } from '../../core/services/reservation.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { HasRoleDirective } from '../../shared/directives/has-role.directive';
import { CurrencyPhpPipe } from '../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    CurrencyPhpPipe,
    HasRoleDirective,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly reservationService = inject(ReservationService);

  readonly UserRole = UserRole;
  readonly summary = signal<DashboardSummary | null>(null);
  readonly reservations = signal<Reservation[]>([]);
  readonly loading = signal(true);
  readonly actionMessage = signal<string | null>(null);

  private readonly today = new Date().toISOString().slice(0, 10);

  readonly todaysArrivals = computed(() =>
    this.reservations().filter(
      (r) =>
        r.checkInDate === this.today &&
        (r.status === ReservationStatus.Confirmed || r.status === ReservationStatus.Pending),
    ),
  );

  readonly todaysDepartures = computed(() =>
    this.reservations().filter(
      (r) => r.checkOutDate === this.today && r.status === ReservationStatus.CheckedIn,
    ),
  );

  readonly inHouseStays = computed(() =>
    this.reservations().filter((r) => r.status === ReservationStatus.CheckedIn),
  );

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading.set(true);
    this.reportService.getDashboardSummary().subscribe((sum) => {
      this.summary.set(sum);
      this.loading.set(false);
    });
    this.reservationService.getReservations().subscribe((list) => {
      this.reservations.set(list);
    });
  }

  quickCheckIn(res: Reservation): void {
    this.reservationService.checkIn(res.id).subscribe({
      next: () => {
        this.actionMessage.set(`Checked in ${res.guestName} to Room ${res.roomNumber}.`);
        this.loadData();
      },
      error: (err: { message?: string }) => {
        this.actionMessage.set(err?.message || 'Check-in failed.');
      },
    });
  }
}
