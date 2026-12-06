import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  CreateHousekeepingPayload,
  CreateMaintenancePayload,
  HousekeepingTask,
  MaintenanceTicket,
} from '../models/housekeeping.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class HousekeepingService {
  private readonly api = inject(ApiService);

  readonly tasks = signal<HousekeepingTask[]>([]);
  readonly maintenanceTickets = signal<MaintenanceTicket[]>([]);

  getTasks(): Observable<HousekeepingTask[]> {
    return this.api.get<HousekeepingTask[]>('/housekeeping/tasks').pipe(
      tap((list) => this.tasks.set(list)),
    );
  }

  createTask(payload: CreateHousekeepingPayload): Observable<HousekeepingTask> {
    return this.api.post<HousekeepingTask>('/housekeeping/tasks', payload).pipe(
      tap((created) => this.tasks.update((list) => [created, ...list])),
    );
  }

  updateTask(id: string, patch: Partial<HousekeepingTask>): Observable<HousekeepingTask> {
    return this.api.patch<HousekeepingTask>(`/housekeeping/tasks/${id}`, patch).pipe(
      tap((updated) =>
        this.tasks.update((list) => list.map((t) => (t.id === id ? updated : t))),
      ),
    );
  }

  getMaintenanceTickets(): Observable<MaintenanceTicket[]> {
    return this.api.get<MaintenanceTicket[]>('/housekeeping/maintenance').pipe(
      tap((list) => this.maintenanceTickets.set(list)),
    );
  }

  createMaintenanceTicket(payload: CreateMaintenancePayload): Observable<MaintenanceTicket> {
    return this.api.post<MaintenanceTicket>('/housekeeping/maintenance', payload).pipe(
      tap((created) => this.maintenanceTickets.update((list) => [created, ...list])),
    );
  }

  updateMaintenanceTicket(
    id: string,
    patch: Partial<MaintenanceTicket>,
  ): Observable<MaintenanceTicket> {
    return this.api.patch<MaintenanceTicket>(`/housekeeping/maintenance/${id}`, patch).pipe(
      tap((updated) =>
        this.maintenanceTickets.update((list) =>
          list.map((m) => (m.id === id ? updated : m)),
        ),
      ),
    );
  }
}
