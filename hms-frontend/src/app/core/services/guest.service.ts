import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Guest, GuestPayload } from '../models/guest.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class GuestService {
  private readonly api = inject(ApiService);
  readonly guests = signal<Guest[]>([]);

  getGuests(search?: string): Observable<Guest[]> {
    return this.api.get<Guest[]>('/guests', { search }).pipe(
      tap((list) => this.guests.set(list)),
    );
  }

  getGuestById(id: string): Observable<Guest> {
    return this.api.get<Guest>(`/guests/${id}`);
  }

  createGuest(payload: GuestPayload): Observable<Guest> {
    return this.api.post<Guest>('/guests', payload).pipe(
      tap((created) => this.guests.update((list) => [created, ...list])),
    );
  }

  updateGuest(id: string, payload: GuestPayload): Observable<Guest> {
    return this.api.put<Guest>(`/guests/${id}`, payload).pipe(
      tap((updated) =>
        this.guests.update((list) => list.map((g) => (g.id === id ? updated : g))),
      ),
    );
  }
}
