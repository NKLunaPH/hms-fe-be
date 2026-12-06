import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BookingSource } from '../../../core/models/reservation.model';
import { Room } from '../../../core/models/room.model';
import { GuestService } from '../../../core/services/guest.service';
import { ReservationService } from '../../../core/services/reservation.service';
import { RoomService } from '../../../core/services/room.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

function todayIso(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-reservation-create',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    CurrencyPhpPipe,
  ],
  templateUrl: './reservation-create.component.html',
  styleUrl: './reservation-create.component.scss',
})
export class ReservationCreateComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly roomService = inject(RoomService);
  private readonly guestService = inject(GuestService);
  private readonly reservationService = inject(ReservationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly roomTypes = this.roomService.roomTypes;
  readonly guests = this.guestService.guests;
  readonly availableRooms = signal<Room[]>([]);
  readonly selectedRoom = signal<Room | null>(null);
  readonly searching = signal(false);
  readonly submitting = signal(false);
  readonly showQuickGuest = signal(false);
  readonly errorMsg = signal<string | null>(null);

  readonly sources: BookingSource[] = ['WalkIn', 'DirectPhone', 'Website', 'OTA', 'Corporate'];

  readonly searchForm = this.fb.nonNullable.group({
    checkInDate: [todayIso(0), [Validators.required]],
    checkOutDate: [todayIso(2), [Validators.required]],
    roomTypeId: [''],
    guestsCount: [1, [Validators.required, Validators.min(1)]],
  });

  readonly bookingForm = this.fb.nonNullable.group({
    guestId: ['', [Validators.required]],
    adults: [1, [Validators.required, Validators.min(1)]],
    children: [0, [Validators.required, Validators.min(0)]],
    nightlyRate: [0, [Validators.required, Validators.min(100)]],
    source: ['DirectPhone' as BookingSource, [Validators.required]],
    specialRequests: [''],
  });

  readonly quickGuestForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required]],
    lastName: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required]],
    idNumber: ['', [Validators.required]],
  });

  readonly nights = computed(() => {
    const start = new Date(this.searchForm.controls.checkInDate.value).getTime();
    const end = new Date(this.searchForm.controls.checkOutDate.value).getTime();
    const diff = Math.round((end - start) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  });

  ngOnInit(): void {
    this.roomService.getRoomTypes().subscribe();
    this.guestService.getGuests().subscribe((list) => {
      const preselectedGuestId = this.route.snapshot.queryParamMap.get('guestId');
      if (preselectedGuestId) {
        this.bookingForm.patchValue({ guestId: preselectedGuestId });
      } else if (list.length > 0) {
        this.bookingForm.patchValue({ guestId: list[0].id });
      }
    });

    this.searchAvailability();
  }

  searchAvailability(): void {
    const raw = this.searchForm.getRawValue();
    if (raw.checkOutDate <= raw.checkInDate) {
      this.errorMsg.set('Check-out date must be after check-in date.');
      return;
    }
    this.errorMsg.set(null);
    this.searching.set(true);

    this.roomService
      .searchAvailableRooms({
        checkInDate: raw.checkInDate,
        checkOutDate: raw.checkOutDate,
        guestsCount: raw.guestsCount,
        roomTypeId: raw.roomTypeId || undefined,
      })
      .subscribe((rooms) => {
        this.availableRooms.set(rooms);
        this.searching.set(false);

        const preselectedRoomId = this.route.snapshot.queryParamMap.get('roomId');
        const match =
          (preselectedRoomId && rooms.find((r) => r.id === preselectedRoomId)) ||
          rooms[0] ||
          null;
        if (match) {
          this.selectRoom(match);
        } else {
          this.selectedRoom.set(null);
        }
      });
  }

  selectRoom(room: Room): void {
    this.selectedRoom.set(room);
    this.bookingForm.patchValue({
      nightlyRate: room.baseRate ?? 4500,
    });
  }

  createQuickGuest(): void {
    if (this.quickGuestForm.invalid) return;
    const val = this.quickGuestForm.getRawValue();
    this.guestService
      .createGuest({
        ...val,
        nationality: 'Filipino',
        idType: 'Passport',
        vipTier: 'Standard',
      })
      .subscribe((created) => {
        this.bookingForm.patchValue({ guestId: created.id });
        this.showQuickGuest.set(false);
        this.quickGuestForm.reset();
      });
  }

  confirmBooking(): void {
    const room = this.selectedRoom();
    if (!room || this.bookingForm.invalid || this.submitting()) return;

    this.submitting.set(true);
    const searchVal = this.searchForm.getRawValue();
    const bookVal = this.bookingForm.getRawValue();

    this.reservationService
      .createReservation({
        guestId: bookVal.guestId,
        roomId: room.id,
        checkInDate: searchVal.checkInDate,
        checkOutDate: searchVal.checkOutDate,
        adults: Number(bookVal.adults),
        children: Number(bookVal.children),
        nightlyRate: Number(bookVal.nightlyRate),
        source: bookVal.source,
        specialRequests: bookVal.specialRequests,
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.router.navigate(['/reservations', created.id]);
        },
        error: (err: { message?: string }) => {
          this.submitting.set(false);
          this.errorMsg.set(err?.message || 'Unable to create reservation.');
        },
      });
  }
}
