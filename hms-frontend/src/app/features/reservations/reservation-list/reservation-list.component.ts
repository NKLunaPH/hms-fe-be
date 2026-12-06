import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReservationStatus } from '../../../core/constants/status.const';
import { Reservation } from '../../../core/models/reservation.model';
import { ReservationService } from '../../../core/services/reservation.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

type ReservationTab = 'all' | 'arrivals' | 'departures' | 'inhouse' | 'upcoming';

@Component({
  selector: 'app-reservation-list',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    CurrencyPhpPipe,
  ],
  templateUrl: './reservation-list.component.html',
  styleUrl: './reservation-list.component.scss',
})
export class ReservationListComponent implements OnInit {
  private readonly reservationService = inject(ReservationService);

  readonly ReservationStatus = ReservationStatus;
  readonly reservations = this.reservationService.reservations;
  readonly activeTab = signal<ReservationTab>('all');
  readonly statusFilter = signal<string>('');
  readonly searchQuery = signal('');
  readonly feedback = signal<string | null>(null);

  private readonly today = new Date().toISOString().slice(0, 10);

  readonly filteredReservations = computed(() => {
    const tab = this.activeTab();
    const status = this.statusFilter();
    const q = this.searchQuery().trim().toLowerCase();

    return this.reservations().filter((r) => {
      if (tab === 'arrivals') {
        if (
          r.checkInDate !== this.today ||
          (r.status !== ReservationStatus.Confirmed && r.status !== ReservationStatus.Pending)
        ) {
          return false;
        }
      } else if (tab === 'departures') {
        if (r.checkOutDate !== this.today || r.status !== ReservationStatus.CheckedIn) {
          return false;
        }
      } else if (tab === 'inhouse') {
        if (r.status !== ReservationStatus.CheckedIn) return false;
      } else if (tab === 'upcoming') {
        if (r.status !== ReservationStatus.Confirmed && r.status !== ReservationStatus.Pending) {
          return false;
        }
      }

      if (status && r.status !== status) return false;

      if (q) {
        return (
          r.confirmationCode.toLowerCase().includes(q) ||
          r.guestName.toLowerCase().includes(q) ||
          r.roomNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.reservationService.getReservations().subscribe();
  }

  quickCheckIn(res: Reservation): void {
    this.reservationService.checkIn(res.id).subscribe({
      next: () => this.feedback.set(`Checked in ${res.guestName} to Room ${res.roomNumber}.`),
      error: (err: { message?: string }) =>
        this.feedback.set(err?.message || 'Unable to check in reservation.'),
    });
  }
}
