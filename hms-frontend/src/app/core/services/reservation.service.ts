import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ReservationStatus } from '../constants/status.const';
import {
  CreateReservationPayload,
  Reservation,
  RoomMovePayload,
} from '../models/reservation.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly api = inject(ApiService);
  readonly reservations = signal<Reservation[]>([]);

  getReservations(filters?: {
    status?: ReservationStatus | '';
    search?: string;
  }): Observable<Reservation[]> {
    return this.api
      .get<Reservation[]>('/reservations', {
        status: filters?.status,
        search: filters?.search,
      })
      .pipe(tap((list) => this.reservations.set(list)));
  }

  getReservationById(id: string): Observable<Reservation> {
    return this.api.get<Reservation>(`/reservations/${id}`);
  }

  createReservation(payload: CreateReservationPayload): Observable<Reservation> {
    return this.api.post<Reservation>('/reservations', payload).pipe(
      tap((created) => this.reservations.update((list) => [created, ...list])),
    );
  }

  checkIn(id: string): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/check-in`, {}).pipe(
      tap((updated) => this.replaceInSignal(updated)),
    );
  }

  checkOut(id: string): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/check-out`, {}).pipe(
      tap((updated) => this.replaceInSignal(updated)),
    );
  }

  cancel(id: string): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/cancel`, {}).pipe(
      tap((updated) => this.replaceInSignal(updated)),
    );
  }

  moveRoom(id: string, payload: RoomMovePayload): Observable<Reservation> {
    return this.api.post<Reservation>(`/reservations/${id}/room-move`, payload).pipe(
      tap((updated) => this.replaceInSignal(updated)),
    );
  }

  private replaceInSignal(updated: Reservation): void {
    this.reservations.update((list) => list.map((r) => (r.id === updated.id ? updated : r)));
  }
}
