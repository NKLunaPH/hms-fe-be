import { RoomStatus } from '../constants/status.const';

export interface RoomType {
  id: string;
  code: string;
  name: string;
  description: string;
  baseRate: number;
  maxOccupancy: number;
  bedConfiguration: string;
  areaSqm: number;
  amenities: string[];
}

export interface Room {
  id: string;
  roomNumber: string;
  floor: number;
  roomTypeId: string;
  roomTypeName?: string;
  roomTypeCode?: string;
  baseRate?: number;
  maxOccupancy?: number;
  status: RoomStatus;
  isSmoking: boolean;
  notes?: string;
  currentReservationId?: string;
  currentGuestName?: string;
}

export interface RoomAvailabilityQuery {
  checkInDate: string;
  checkOutDate: string;
  guestsCount?: number;
  roomTypeId?: string;
}

export type RoomTypePayload = Omit<RoomType, 'id'>;
export type RoomPayload = Omit<Room, 'id' | 'roomTypeName' | 'roomTypeCode' | 'baseRate' | 'maxOccupancy'>;
