import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RoomStatus } from '../../../core/constants/status.const';
import { Room, RoomType } from '../../../core/models/room.model';
import { RoomService } from '../../../core/services/room.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-room-setup',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    CurrencyPhpPipe,
  ],
  templateUrl: './room-setup.component.html',
  styleUrl: './room-setup.component.scss',
})
export class RoomSetupComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly roomService = inject(RoomService);

  readonly activeTab = signal<'rooms' | 'types'>('rooms');
  readonly rooms = this.roomService.rooms;
  readonly roomTypes = this.roomService.roomTypes;
  readonly message = signal<string | null>(null);
  readonly editingRoomId = signal<string | null>(null);
  readonly editingTypeId = signal<string | null>(null);

  readonly roomForm = this.fb.nonNullable.group({
    roomNumber: ['', [Validators.required]],
    floor: [2, [Validators.required, Validators.min(1)]],
    roomTypeId: ['', [Validators.required]],
    status: [RoomStatus.Available],
    isSmoking: [false],
    notes: [''],
  });

  readonly typeForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(5)]],
    name: ['', [Validators.required]],
    description: ['', [Validators.required]],
    baseRate: [4500, [Validators.required, Validators.min(500)]],
    maxOccupancy: [2, [Validators.required, Validators.min(1)]],
    bedConfiguration: ['1 Queen Bed', [Validators.required]],
    areaSqm: [28, [Validators.required, Validators.min(10)]],
    amenitiesCsv: ['High-Speed Wi-Fi, Smart TV, Rain Shower'],
  });

  readonly statuses = Object.values(RoomStatus).filter((s) => s !== RoomStatus.Occupied);

  ngOnInit(): void {
    this.roomService.getRoomTypes().subscribe((types) => {
      if (types.length > 0 && !this.roomForm.controls.roomTypeId.value) {
        this.roomForm.patchValue({ roomTypeId: types[0].id });
      }
    });
    this.roomService.getRooms().subscribe();
  }

  saveRoom(): void {
    if (this.roomForm.invalid) return;
    const val = this.roomForm.getRawValue();
    const editingId = this.editingRoomId();

    if (editingId) {
      this.roomService.updateRoom(editingId, val).subscribe({
        next: () => {
          this.message.set(`Updated Room ${val.roomNumber}.`);
          this.resetRoomForm();
        },
        error: (err: { message?: string }) => this.message.set(err?.message || 'Update failed'),
      });
    } else {
      this.roomService.createRoom(val).subscribe({
        next: () => {
          this.message.set(`Created Room ${val.roomNumber}.`);
          this.resetRoomForm();
        },
        error: (err: { message?: string }) => this.message.set(err?.message || 'Creation failed'),
      });
    }
  }

  editRoom(room: Room): void {
    this.editingRoomId.set(room.id);
    this.roomForm.patchValue({
      roomNumber: room.roomNumber,
      floor: room.floor,
      roomTypeId: room.roomTypeId,
      status: room.status,
      isSmoking: room.isSmoking,
      notes: room.notes ?? '',
    });
  }

  deleteRoom(room: Room): void {
    this.roomService.deleteRoom(room.id).subscribe(() => {
      this.message.set(`Removed Room ${room.roomNumber}.`);
    });
  }

  resetRoomForm(): void {
    this.editingRoomId.set(null);
    this.roomForm.reset({
      roomNumber: '',
      floor: 2,
      roomTypeId: this.roomTypes()[0]?.id ?? '',
      status: RoomStatus.Available,
      isSmoking: false,
      notes: '',
    });
  }

  saveRoomType(): void {
    if (this.typeForm.invalid) return;
    const raw = this.typeForm.getRawValue();
    const payload = {
      code: raw.code.toUpperCase(),
      name: raw.name,
      description: raw.description,
      baseRate: Number(raw.baseRate),
      maxOccupancy: Number(raw.maxOccupancy),
      bedConfiguration: raw.bedConfiguration,
      areaSqm: Number(raw.areaSqm),
      amenities: raw.amenitiesCsv
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    };

    const editingId = this.editingTypeId();
    if (editingId) {
      this.roomService.updateRoomType(editingId, payload).subscribe(() => {
        this.message.set(`Updated room category ${payload.name}.`);
        this.resetTypeForm();
        this.roomService.getRooms().subscribe();
      });
    } else {
      this.roomService.createRoomType(payload).subscribe(() => {
        this.message.set(`Created room category ${payload.name}.`);
        this.resetTypeForm();
      });
    }
  }

  editRoomType(rt: RoomType): void {
    this.editingTypeId.set(rt.id);
    this.typeForm.patchValue({
      code: rt.code,
      name: rt.name,
      description: rt.description,
      baseRate: rt.baseRate,
      maxOccupancy: rt.maxOccupancy,
      bedConfiguration: rt.bedConfiguration,
      areaSqm: rt.areaSqm,
      amenitiesCsv: rt.amenities.join(', '),
    });
  }

  deleteRoomType(rt: RoomType): void {
    this.roomService.deleteRoomType(rt.id).subscribe(() => {
      this.message.set(`Deleted room type ${rt.name}.`);
    });
  }

  resetTypeForm(): void {
    this.editingTypeId.set(null);
    this.typeForm.reset({
      code: '',
      name: '',
      description: '',
      baseRate: 4500,
      maxOccupancy: 2,
      bedConfiguration: '1 Queen Bed',
      areaSqm: 28,
      amenitiesCsv: 'High-Speed Wi-Fi, Smart TV, Rain Shower',
    });
  }
}
