import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  HousekeepingPriority,
  MaintenanceStatus,
} from '../../../core/constants/status.const';
import { MaintenanceTicket } from '../../../core/models/housekeeping.model';
import { HousekeepingService } from '../../../core/services/housekeeping.service';
import { RoomService } from '../../../core/services/room.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-maintenance-logs',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './maintenance-logs.component.html',
  styleUrl: './maintenance-logs.component.scss',
})
export class MaintenanceLogsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly hkService = inject(HousekeepingService);
  private readonly roomService = inject(RoomService);

  readonly MaintenanceStatus = MaintenanceStatus;
  readonly tickets = this.hkService.maintenanceTickets;
  readonly rooms = this.roomService.rooms;
  readonly feedback = signal<string | null>(null);

  readonly categories: MaintenanceTicket['category'][] = [
    'HVAC',
    'Plumbing',
    'Electrical',
    'Furniture',
    'Appliance',
    'Other',
  ];
  readonly priorities = Object.values(HousekeepingPriority);

  readonly form = this.fb.nonNullable.group({
    roomId: ['', [Validators.required]],
    title: ['', [Validators.required]],
    category: ['HVAC' as MaintenanceTicket['category'], [Validators.required]],
    priority: [HousekeepingPriority.Normal, [Validators.required]],
    assignedTechnician: ['Engr. Dante Ramos'],
    markOutOfService: [false],
    description: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.hkService.getMaintenanceTickets().subscribe();
    this.roomService.getRooms().subscribe((rooms) => {
      if (rooms.length > 0 && !this.form.controls.roomId.value) {
        this.form.patchValue({ roomId: rooms[0].id });
      }
    });
  }

  submitTicket(): void {
    if (this.form.invalid) return;
    this.hkService.createMaintenanceTicket(this.form.getRawValue()).subscribe((created) => {
      this.feedback.set(`Logged ticket ${created.ticketNumber} for Room ${created.roomNumber}.`);
      this.form.patchValue({ title: '', description: '', markOutOfService: false });
    });
  }

  updateStatus(ticket: MaintenanceTicket, status: MaintenanceStatus): void {
    this.hkService
      .updateMaintenanceTicket(ticket.id, {
        status,
        resolutionNotes:
          status === MaintenanceStatus.Resolved ? 'Verified operational by engineering' : undefined,
      })
      .subscribe(() => {
        this.feedback.set(`Ticket ${ticket.ticketNumber} updated to ${status}.`);
      });
  }
}
