import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ReservationStatus, RoomStatus } from '../../../core/constants/status.const';
import { Reservation } from '../../../core/models/reservation.model';
import { Room } from '../../../core/models/room.model';
import { ReservationService } from '../../../core/services/reservation.service';
import { RoomService } from '../../../core/services/room.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-reservation-detail',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    ConfirmDialogComponent,
    CurrencyPhpPipe,
  ],
  templateUrl: './reservation-detail.component.html',
  styleUrl: './reservation-detail.component.scss',
})
export class ReservationDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly reservationService = inject(ReservationService);
  private readonly roomService = inject(RoomService);

  readonly ReservationStatus = ReservationStatus;
  readonly reservation = signal<Reservation | null>(null);
  readonly availableMoveRooms = signal<Room[]>([]);
  readonly selectedMoveRoomId = signal('');
  readonly moveReason = signal('Guest upgrade / room preference');
  readonly showMovePanel = signal(false);
  readonly confirmAction = signal<'checkout' | 'cancel' | null>(null);
  readonly feedback = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadReservation(id);
    }
  }

  loadReservation(id: string): void {
    this.reservationService.getReservationById(id).subscribe((res) => {
      this.reservation.set(res);
    });
  }

  checkIn(): void {
    const res = this.reservation();
    if (!res) return;
    this.errorMsg.set(null);
    this.reservationService.checkIn(res.id).subscribe({
      next: (updated) => {
        this.reservation.set(updated);
        this.feedback.set(`Guest checked in to Room ${updated.roomNumber}.`);
      },
      error: (err: { message?: string }) => this.errorMsg.set(err?.message || 'Check-in failed.'),
    });
  }

  openMovePanel(): void {
    this.showMovePanel.set(true);
    this.roomService.getRooms().subscribe((rooms) => {
      const candidates = rooms.filter(
        (r) =>
          (r.status === RoomStatus.Available || r.status === RoomStatus.Inspected) &&
          r.id !== this.reservation()?.roomId,
      );
      this.availableMoveRooms.set(candidates);
      if (candidates.length > 0) {
        this.selectedMoveRoomId.set(candidates[0].id);
      }
    });
  }

  submitRoomMove(): void {
    const res = this.reservation();
    const newRoomId = this.selectedMoveRoomId();
    if (!res || !newRoomId) return;

    this.reservationService
      .moveRoom(res.id, { newRoomId, reason: this.moveReason() })
      .subscribe({
        next: (updated) => {
          this.reservation.set(updated);
          this.showMovePanel.set(false);
          this.feedback.set(`Stay moved to Room ${updated.roomNumber}.`);
        },
        error: (err: { message?: string }) => this.errorMsg.set(err?.message || 'Room move failed.'),
      });
  }

  executeConfirmedAction(): void {
    const res = this.reservation();
    const action = this.confirmAction();
    if (!res || !action) return;

    this.confirmAction.set(null);

    if (action === 'checkout') {
      this.reservationService.checkOut(res.id).subscribe((updated) => {
        this.reservation.set(updated);
        this.feedback.set(`Checked out Room ${updated.roomNumber}. Housekeeping turnover queued.`);
      });
    } else if (action === 'cancel') {
      this.reservationService.cancel(res.id).subscribe((updated) => {
        this.reservation.set(updated);
        this.feedback.set(`Reservation ${updated.confirmationCode} has been cancelled.`);
      });
    }
  }
}
