import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { RoomStatus } from '../constants/status.const';
import {
  Room,
  RoomAvailabilityQuery,
  RoomPayload,
  RoomType,
  RoomTypePayload,
} from '../models/room.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class RoomService {
  private readonly api = inject(ApiService);

  readonly rooms = signal<Room[]>([]);
  readonly roomTypes = signal<RoomType[]>([]);

  getRoomTypes(): Observable<RoomType[]> {
    return this.api.get<RoomType[]>('/room-types').pipe(
      tap((types) => this.roomTypes.set(types)),
    );
  }

  createRoomType(payload: RoomTypePayload): Observable<RoomType> {
    return this.api.post<RoomType>('/room-types', payload).pipe(
      tap((created) => this.roomTypes.update((list) => [...list, created])),
    );
  }

  updateRoomType(id: string, payload: RoomTypePayload): Observable<RoomType> {
    return this.api.put<RoomType>(`/room-types/${id}`, payload).pipe(
      tap((updated) =>
        this.roomTypes.update((list) => list.map((t) => (t.id === id ? updated : t))),
      ),
    );
  }

  deleteRoomType(id: string): Observable<{ deleted: boolean }> {
    return this.api.delete<{ deleted: boolean }>(`/room-types/${id}`).pipe(
      tap(() => this.roomTypes.update((list) => list.filter((t) => t.id !== id))),
    );
  }

  getRooms(filters?: { status?: RoomStatus | ''; floor?: number | '' }): Observable<Room[]> {
    return this.api
      .get<Room[]>('/rooms', {
        status: filters?.status,
        floor: filters?.floor,
      })
      .pipe(tap((list) => this.rooms.set(list)));
  }

  searchAvailableRooms(query: RoomAvailabilityQuery): Observable<Room[]> {
    return this.api.get<Room[]>('/rooms/available', {
      checkInDate: query.checkInDate,
      checkOutDate: query.checkOutDate,
      guestsCount: query.guestsCount,
      roomTypeId: query.roomTypeId,
    });
  }

  createRoom(payload: RoomPayload): Observable<Room> {
    return this.api.post<Room>('/rooms', payload).pipe(
      tap((created) => this.rooms.update((list) => [...list, created])),
    );
  }

  updateRoom(id: string, payload: Partial<Room>): Observable<Room> {
    return this.api.put<Room>(`/rooms/${id}`, payload).pipe(
      tap((updated) =>
        this.rooms.update((list) => list.map((r) => (r.id === id ? updated : r))),
      ),
    );
  }

  updateRoomStatus(id: string, status: RoomStatus, notes?: string): Observable<Room> {
    return this.api.patch<Room>(`/rooms/${id}/status`, { status, notes }).pipe(
      tap((updated) =>
        this.rooms.update((list) => list.map((r) => (r.id === id ? updated : r))),
      ),
    );
  }

  deleteRoom(id: string): Observable<{ deleted: boolean }> {
    return this.api.delete<{ deleted: boolean }>(`/rooms/${id}`).pipe(
      tap(() => this.rooms.update((list) => list.filter((r) => r.id !== id))),
    );
  }
}
