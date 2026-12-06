import { ReservationStatus } from '../constants/status.const';

export type BookingSource = 'WalkIn' | 'DirectPhone' | 'Website' | 'OTA' | 'Corporate';

export interface Reservation {
  id: string;
  confirmationCode: string;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomId: string;
  roomNumber: string;
  roomTypeId: string;
  roomTypeName: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  adults: number;
  children: number;
  nightlyRate: number;
  totalRoomCharge: number;
  status: ReservationStatus;
  source: BookingSource;
  specialRequests?: string;
  folioId?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  createdAt: string;
}

export interface CreateReservationPayload {
  guestId: string;
  roomId: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  nightlyRate?: number;
  source: BookingSource;
  specialRequests?: string;
}

export interface RoomMovePayload {
  newRoomId: string;
  reason: string;
}
