import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  HousekeepingPriority,
  HousekeepingStatus,
} from '../../../core/constants/status.const';
import { CleaningTaskType, HousekeepingTask } from '../../../core/models/housekeeping.model';
import { HousekeepingService } from '../../../core/services/housekeeping.service';
import { RoomService } from '../../../core/services/room.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-housekeeping-board',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './housekeeping-board.component.html',
  styleUrl: './housekeeping-board.component.scss',
})
export class HousekeepingBoardComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly hkService = inject(HousekeepingService);
  private readonly roomService = inject(RoomService);

  readonly HousekeepingStatus = HousekeepingStatus;
  readonly tasks = this.hkService.tasks;
  readonly rooms = this.roomService.rooms;
  readonly statusFilter = signal<string>('');
  readonly showNewModal = signal(false);
  readonly feedback = signal<string | null>(null);

  readonly staffList = ['Clara Mendoza', 'Liza Navarro', 'Joel Villanueva', 'Unassigned'];
  readonly taskTypes: CleaningTaskType[] = [
    'CheckoutClean',
    'StayoverClean',
    'DeepClean',
    'Turndown',
  ];
  readonly priorities = Object.values(HousekeepingPriority);

  readonly filteredTasks = computed(() => {
    const f = this.statusFilter();
    return this.tasks().filter((t) => (!f ? true : t.status === f));
  });

  readonly counts = computed(() => {
    const all = this.tasks();
    return {
      pending: all.filter((t) => t.status === HousekeepingStatus.Pending).length,
      inProgress: all.filter((t) => t.status === HousekeepingStatus.InProgress).length,
      completed: all.filter((t) => t.status === HousekeepingStatus.Completed).length,
      inspected: all.filter((t) => t.status === HousekeepingStatus.Inspected).length,
    };
  });

  readonly form = this.fb.nonNullable.group({
    roomId: ['', [Validators.required]],
    taskType: ['CheckoutClean' as CleaningTaskType, [Validators.required]],
    priority: [HousekeepingPriority.Normal, [Validators.required]],
    assignedStaffName: ['Clara Mendoza'],
    notes: [''],
  });

  ngOnInit(): void {
    this.hkService.getTasks().subscribe();
    this.roomService.getRooms().subscribe((rooms) => {
      if (rooms.length > 0 && !this.form.controls.roomId.value) {
        this.form.patchValue({ roomId: rooms[0].id });
      }
    });
  }

  assignStaff(task: HousekeepingTask, staffName: string): void {
    this.hkService.updateTask(task.id, { assignedStaffName: staffName }).subscribe(() => {
      this.feedback.set(`Room ${task.roomNumber} assigned to ${staffName}.`);
    });
  }

  advanceStatus(task: HousekeepingTask, nextStatus: HousekeepingStatus): void {
    this.hkService.updateTask(task.id, { status: nextStatus }).subscribe(() => {
      this.feedback.set(`Room ${task.roomNumber} task marked ${nextStatus}.`);
    });
  }

  createTask(): void {
    if (this.form.invalid) return;
    this.hkService.createTask(this.form.getRawValue()).subscribe(() => {
      this.showNewModal.set(false);
      this.feedback.set('New housekeeping task scheduled.');
    });
  }
}
