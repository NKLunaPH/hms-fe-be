import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  CreatePosOrderPayload,
  MenuItem,
  MenuItemPayload,
  PosOrder,
} from '../models/pos.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class PosService {
  private readonly api = inject(ApiService);

  readonly menuItems = signal<MenuItem[]>([]);
  readonly orders = signal<PosOrder[]>([]);

  getMenuItems(): Observable<MenuItem[]> {
    return this.api.get<MenuItem[]>('/pos/menu').pipe(
      tap((items) => this.menuItems.set(items)),
    );
  }

  createMenuItem(payload: MenuItemPayload): Observable<MenuItem> {
    return this.api.post<MenuItem>('/pos/menu', payload).pipe(
      tap((created) => this.menuItems.update((list) => [created, ...list])),
    );
  }

  updateMenuItem(id: string, payload: MenuItemPayload): Observable<MenuItem> {
    return this.api.put<MenuItem>(`/pos/menu/${id}`, payload).pipe(
      tap((updated) =>
        this.menuItems.update((list) => list.map((m) => (m.id === id ? updated : m))),
      ),
    );
  }

  deleteMenuItem(id: string): Observable<{ deleted: boolean }> {
    return this.api.delete<{ deleted: boolean }>(`/pos/menu/${id}`).pipe(
      tap(() => this.menuItems.update((list) => list.filter((m) => m.id !== id))),
    );
  }

  getOrders(): Observable<PosOrder[]> {
    return this.api.get<PosOrder[]>('/pos/orders').pipe(
      tap((orders) => this.orders.set(orders)),
    );
  }

  createOrder(payload: CreatePosOrderPayload): Observable<PosOrder> {
    return this.api.post<PosOrder>('/pos/orders', payload).pipe(
      tap((created) => this.orders.update((list) => [created, ...list])),
    );
  }
}
