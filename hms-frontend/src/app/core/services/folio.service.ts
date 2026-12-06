import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { FolioStatus } from '../constants/status.const';
import {
  AddChargePayload,
  Folio,
  RecordPaymentPayload,
} from '../models/folio.model';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class FolioService {
  private readonly api = inject(ApiService);
  readonly folios = signal<Folio[]>([]);

  getFolios(status?: FolioStatus | ''): Observable<Folio[]> {
    return this.api.get<Folio[]>('/folios', { status }).pipe(
      tap((list) => this.folios.set(list)),
    );
  }

  getFolioById(id: string): Observable<Folio> {
    return this.api.get<Folio>(`/folios/${id}`);
  }

  addCharge(folioId: string, payload: AddChargePayload): Observable<Folio> {
    return this.api.post<Folio>(`/folios/${folioId}/charges`, payload).pipe(
      tap((updated) => this.replaceInSignal(updated)),
    );
  }

  voidCharge(folioId: string, chargeId: string, reason: string): Observable<Folio> {
    return this.api
      .post<Folio>(`/folios/${folioId}/charges/${chargeId}/void`, { reason })
      .pipe(tap((updated) => this.replaceInSignal(updated)));
  }

  recordPayment(folioId: string, payload: RecordPaymentPayload): Observable<Folio> {
    return this.api.post<Folio>(`/folios/${folioId}/payments`, payload).pipe(
      tap((updated) => this.replaceInSignal(updated)),
    );
  }

  private replaceInSignal(updated: Folio): void {
    this.folios.update((list) => list.map((f) => (f.id === updated.id ? updated : f)));
  }
}
