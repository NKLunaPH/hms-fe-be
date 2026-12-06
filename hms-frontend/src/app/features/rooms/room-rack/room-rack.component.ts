import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UserRole } from '../../../core/constants/roles.const';
import { RoomStatus } from '../../../core/constants/status.const';
import { Room } from '../../../core/models/room.model';
import { RoomService } from '../../../core/services/room.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { HasRoleDirective } from '../../../shared/directives/has-role.directive';
import { CurrencyPhpPipe } from '../../../shared/pipes/currency-php.pipe';

@Component({
  selector: 'app-room-rack',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
    CurrencyPhpPipe,
    HasRoleDirective,
  ],
  templateUrl: './room-rack.component.html',
  styleUrl: './room-rack.component.scss',
})
export class RoomRackComponent implements OnInit {
  private readonly roomService = inject(RoomService);

  readonly UserRole = UserRole;
  readonly RoomStatus = RoomStatus;
  readonly allStatuses = Object.values(RoomStatus);

  readonly rooms = this.roomService.rooms;
  readonly statusFilter = signal<string>('');
  readonly floorFilter = signal<string>('');
  readonly selectedRoom = signal<Room | null>(null);
  readonly statusNote = signal('');
  readonly feedback = signal<string | null>(null);

  readonly floors = computed(() => {
    const set = new Set(this.rooms().map((r) => r.floor));
    return Array.from(set).sort((a, b) => a - b);
  });

  readonly filteredRooms = computed(() => {
    const status = this.statusFilter();
    const floor = this.floorFilter();
    return this.rooms().filter((r) => {
      if (status && r.status !== status) return false;
      if (floor && String(r.floor) !== floor) return false;
      return true;
    });
  });

  readonly groupedByFloor = computed(() => {
    const map = new Map<number, Room[]>();
    for (const room of this.filteredRooms()) {
      const list = map.get(room.floor) ?? [];
      list.push(room);
      map.set(room.floor, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([floor, list]) => ({ floor, rooms: list }));
  });

  readonly statusCounts = computed(() => {
    const all = this.rooms();
    return {
      total: all.length,
      available: all.filter((r) => r.status === RoomStatus.Available || r.status === RoomStatus.Inspected).length,
      occupied: all.filter((r) => r.status === RoomStatus.Occupied).length,
      dirty: all.filter((r) => r.status === RoomStatus.Dirty || r.status === RoomStatus.Cleaning).length,
      oos: all.filter((r) => r.status === RoomStatus.OutOfService).length,
    };
  });

  ngOnInit(): void {
    this.roomService.getRooms().subscribe();
  }

  openRoom(room: Room): void {
    this.selectedRoom.set(room);
    this.statusNote.set(room.notes ?? '');
  }

  closeDrawer(): void {
    this.selectedRoom.set(null);
  }

  changeStatus(room: Room, newStatus: RoomStatus): void {
    if (room.status === RoomStatus.Occupied && newStatus !== RoomStatus.Occupied) {
      this.feedback.set('Occupied rooms can only be vacated via Reservation Check-Out or Room Move.');
      return;
    }
    this.roomService.updateRoomStatus(room.id, newStatus, this.statusNote()).subscribe((updated) => {
      this.selectedRoom.set(updated);
      this.feedback.set(`Room ${updated.roomNumber} updated to ${updated.status}.`);
    });
  }

  cardAccentClass(status: RoomStatus): string {
    switch (status) {
      case RoomStatus.Available:
      case RoomStatus.Inspected:
        return 'accent-green';
      case RoomStatus.Occupied:
        return 'accent-blue';
      case RoomStatus.Dirty:
      case RoomStatus.Cleaning:
        return 'accent-amber';
      case RoomStatus.OutOfService:
        return 'accent-red';
      default:
        return '';
    }
  }
}
