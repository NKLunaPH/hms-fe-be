import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Observable, of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { UserRole } from '../constants/roles.const';
import {
  FolioStatus,
  HousekeepingPriority,
  HousekeepingStatus,
  MaintenanceStatus,
  PaymentMethod,
  PosOrderStatus,
  ReservationStatus,
  RoomStatus,
} from '../constants/status.const';
import { User } from '../models/user.model';
import { Guest, GuestPayload } from '../models/guest.model';
import { Room, RoomPayload, RoomType, RoomTypePayload } from '../models/room.model';
import { CreateReservationPayload, Reservation, RoomMovePayload } from '../models/reservation.model';
import { AddChargePayload, Folio, FolioCharge, FolioPayment, RecordPaymentPayload } from '../models/folio.model';
import {
  CreateHousekeepingPayload,
  CreateMaintenancePayload,
  HousekeepingTask,
  MaintenanceTicket,
} from '../models/housekeeping.model';
import { CreatePosOrderPayload, MenuItem, MenuItemPayload, PosOrder } from '../models/pos.model';
import {
  DailyOccupancyPoint,
  DashboardSummary,
  OccupancyReportSummary,
  RevenueReportSummary,
} from '../models/report.model';

interface MockPmsDatabase {
  users: (User & { password: string })[];
  roomTypes: RoomType[];
  rooms: Room[];
  guests: Guest[];
  reservations: Reservation[];
  folios: Folio[];
  housekeepingTasks: HousekeepingTask[];
  maintenanceTickets: MaintenanceTicket[];
  menuItems: MenuItem[];
  posOrders: PosOrder[];
}

const STORAGE_KEY = 'aurelia_pms_mock_db_v1';

function isoDateOffset(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

function daysBetween(start: string, end: string): number {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const diff = Math.round((e - s) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function recalculateFolio(folio: Folio): Folio {
  const activeCharges = folio.charges.filter((c) => !c.isVoided);
  const subtotalCharges = roundMoney(
    activeCharges.reduce((sum, c) => sum + c.unitPrice * c.quantity, 0),
  );
  const totalTaxes = roundMoney(activeCharges.reduce((sum, c) => sum + c.taxAmount, 0));
  const totalServiceCharges = roundMoney(
    activeCharges.reduce((sum, c) => sum + c.serviceChargeAmount, 0),
  );
  const totalCharges = roundMoney(activeCharges.reduce((sum, c) => sum + c.totalAmount, 0));
  const totalPayments = roundMoney(folio.payments.reduce((sum, p) => sum + p.amount, 0));
  const balanceDue = roundMoney(Math.max(0, totalCharges - totalPayments));

  const status =
    folio.status === FolioStatus.Voided
      ? FolioStatus.Voided
      : balanceDue <= 0.01 && totalCharges > 0
        ? FolioStatus.Settled
        : FolioStatus.Open;

  return {
    ...folio,
    subtotalCharges,
    totalTaxes,
    totalServiceCharges,
    totalCharges,
    totalPayments,
    balanceDue,
    status,
    settledAt: status === FolioStatus.Settled ? folio.settledAt ?? new Date().toISOString() : undefined,
  };
}

function createCharge(
  folioId: string,
  payload: AddChargePayload,
  postedBy: string,
  date?: string,
  referenceId?: string,
): FolioCharge {
  const base = roundMoney(payload.unitPrice * payload.quantity);
  const applyTaxes = payload.applyTaxes !== false;
  const serviceChargeAmount = applyTaxes ? roundMoney(base * environment.serviceChargeRate) : 0;
  const taxAmount = applyTaxes ? roundMoney(base * environment.taxRate) : 0;
  const totalAmount = roundMoney(base + serviceChargeAmount + taxAmount);

  return {
    id: uid('chg'),
    folioId,
    date: date ?? new Date().toISOString(),
    category: payload.category,
    description: payload.description,
    quantity: payload.quantity,
    unitPrice: payload.unitPrice,
    taxAmount,
    serviceChargeAmount,
    totalAmount,
    referenceId,
    postedBy,
  };
}

function buildSeedDatabase(): MockPmsDatabase {
  const today = isoDateOffset(0);
  const yesterday = isoDateOffset(-1);
  const twoDaysAgo = isoDateOffset(-2);
  const tomorrow = isoDateOffset(1);
  const inTwoDays = isoDateOffset(2);
  const inThreeDays = isoDateOffset(3);

  const users: (User & { password: string })[] = [
    {
      id: 'usr-admin',
      username: 'admin',
      password: 'password123',
      fullName: 'Elena Vance',
      email: 'elena.vance@aureliagrand.ph',
      role: UserRole.Admin,
      department: 'Executive Management',
      shift: 'Day Shift (08:00 - 17:00)',
      avatarInitials: 'EV',
      isActive: true,
    },
    {
      id: 'usr-frontdesk',
      username: 'frontdesk',
      password: 'password123',
      fullName: 'Marco Santos',
      email: 'marco.santos@aureliagrand.ph',
      role: UserRole.FrontDesk,
      department: 'Front Office',
      shift: 'AM Shift (07:00 - 15:00)',
      avatarInitials: 'MS',
      isActive: true,
    },
    {
      id: 'usr-housekeeping',
      username: 'housekeeping',
      password: 'password123',
      fullName: 'Clara Mendoza',
      email: 'clara.mendoza@aureliagrand.ph',
      role: UserRole.Housekeeping,
      department: 'Housekeeping & Engineering',
      shift: 'Morning Shift (06:00 - 14:00)',
      avatarInitials: 'CM',
      isActive: true,
    },
    {
      id: 'usr-cashier',
      username: 'cashier',
      password: 'password123',
      fullName: 'Rafael Cruz',
      email: 'rafael.cruz@aureliagrand.ph',
      role: UserRole.POS_Cashier,
      department: 'Food & Beverage',
      shift: 'Day Shift (09:00 - 18:00)',
      avatarInitials: 'RC',
      isActive: true,
    },
    {
      id: 'usr-accountant',
      username: 'accountant',
      password: 'password123',
      fullName: 'Beatriz Lim',
      email: 'beatriz.lim@aureliagrand.ph',
      role: UserRole.Accountant,
      department: 'Finance & Audit',
      shift: 'Office Hours (09:00 - 18:00)',
      avatarInitials: 'BL',
      isActive: true,
    },
  ];

  const roomTypes: RoomType[] = [
    {
      id: 'rt-std',
      code: 'STD',
      name: 'Standard Deluxe',
      description: 'Refined city-view room with ergonomic workspace and rain shower.',
      baseRate: 4500,
      maxOccupancy: 2,
      bedConfiguration: '1 Queen Bed',
      areaSqm: 28,
      amenities: ['High-Speed Wi-Fi', 'Smart TV 50"', 'Rain Shower', 'Espresso Maker', 'In-Room Safe'],
    },
    {
      id: 'rt-sup',
      code: 'SUP',
      name: 'Superior Twin / King',
      description: 'Spacious corner room overlooking the Makati skyline with lounge seating.',
      baseRate: 6200,
      maxOccupancy: 3,
      bedConfiguration: '1 King or 2 Double Beds',
      areaSqm: 36,
      amenities: ['High-Speed Wi-Fi', 'Smart TV 55"', 'Soaking Tub', 'Minibar', 'Workstation'],
    },
    {
      id: 'rt-exe',
      code: 'EXE',
      name: 'Executive Suite',
      description: 'Separate living salon, dining nook, and Executive Club Lounge privileges.',
      baseRate: 9800,
      maxOccupancy: 4,
      bedConfiguration: '1 King Bed + Sofa Bed',
      areaSqm: 58,
      amenities: ['Club Lounge Access', 'Separate Living Room', 'Bathtub', 'Nespresso Bar', 'Complimentary Pressing'],
    },
    {
      id: 'rt-pre',
      code: 'PRE',
      name: 'Presidential Suite',
      description: 'Top-floor panoramic sanctuary with private dining room and butler pantry.',
      baseRate: 18500,
      maxOccupancy: 4,
      bedConfiguration: '1 California King Bed',
      areaSqm: 112,
      amenities: ['Butler Service', 'Private Dining', 'Jacuzzi Spa', 'Airport Limousine', 'Panoramic Terrace'],
    },
  ];

  const rooms: Room[] = [
    { id: 'rm-201', roomNumber: '201', floor: 2, roomTypeId: 'rt-std', status: RoomStatus.Occupied, isSmoking: false, currentReservationId: 'res-1001', currentGuestName: 'Isabella Reyes' },
    { id: 'rm-202', roomNumber: '202', floor: 2, roomTypeId: 'rt-std', status: RoomStatus.Available, isSmoking: false },
    { id: 'rm-203', roomNumber: '203', floor: 2, roomTypeId: 'rt-std', status: RoomStatus.Dirty, isSmoking: false, notes: 'Guest checked out early morning' },
    { id: 'rm-204', roomNumber: '204', floor: 2, roomTypeId: 'rt-std', status: RoomStatus.Cleaning, isSmoking: true },
    { id: 'rm-301', roomNumber: '301', floor: 3, roomTypeId: 'rt-sup', status: RoomStatus.Occupied, isSmoking: false, currentReservationId: 'res-1002', currentGuestName: 'Kenji Takahashi' },
    { id: 'rm-302', roomNumber: '302', floor: 3, roomTypeId: 'rt-sup', status: RoomStatus.Available, isSmoking: false },
    { id: 'rm-303', roomNumber: '303', floor: 3, roomTypeId: 'rt-sup', status: RoomStatus.Inspected, isSmoking: false },
    { id: 'rm-304', roomNumber: '304', floor: 3, roomTypeId: 'rt-sup', status: RoomStatus.OutOfService, isSmoking: false, notes: 'AC compressor maintenance' },
    { id: 'rm-401', roomNumber: '401', floor: 4, roomTypeId: 'rt-exe', status: RoomStatus.Occupied, isSmoking: false, currentReservationId: 'res-1003', currentGuestName: 'Sophia Alcaraz' },
    { id: 'rm-402', roomNumber: '402', floor: 4, roomTypeId: 'rt-exe', status: RoomStatus.Available, isSmoking: false },
    { id: 'rm-403', roomNumber: '403', floor: 4, roomTypeId: 'rt-exe', status: RoomStatus.Dirty, isSmoking: false },
    { id: 'rm-501', roomNumber: '501', floor: 5, roomTypeId: 'rt-pre', status: RoomStatus.Occupied, isSmoking: false, currentReservationId: 'res-1004', currentGuestName: 'Alexander Sterling' },
    { id: 'rm-502', roomNumber: '502', floor: 5, roomTypeId: 'rt-pre', status: RoomStatus.Available, isSmoking: false },
  ];

  const guests: Guest[] = [
    {
      id: 'gst-1',
      firstName: 'Isabella',
      lastName: 'Reyes',
      email: 'isabella.reyes@gmail.com',
      phone: '+63 917 555 0101',
      nationality: 'Filipino',
      idType: 'Passport',
      idNumber: 'P4829103A',
      address: '14 Rockwell Center, Makati City',
      vipTier: 'Gold',
      preferences: 'High floor, hypoallergenic pillows',
      totalStays: 6,
      createdAt: twoDaysAgo,
    },
    {
      id: 'gst-2',
      firstName: 'Kenji',
      lastName: 'Takahashi',
      email: 'k.takahashi@nikko-corp.jp',
      phone: '+81 90 4123 8890',
      nationality: 'Japanese',
      idType: 'Passport',
      idNumber: 'TK9021844',
      address: 'Minato-ku, Tokyo, Japan',
      vipTier: 'Platinum',
      preferences: 'Quiet room away from elevator, green tea setup',
      totalStays: 12,
      createdAt: twoDaysAgo,
    },
    {
      id: 'gst-3',
      firstName: 'Sophia',
      lastName: 'Alcaraz',
      email: 'sophia.alcaraz@outlook.com',
      phone: '+63 918 772 3409',
      nationality: 'Filipino',
      idType: 'DriversLicense',
      idNumber: 'N02-14-098211',
      address: 'BGC, Taguig City',
      vipTier: 'Silver',
      preferences: 'Late checkout when available',
      totalStays: 3,
      createdAt: twoDaysAgo,
    },
    {
      id: 'gst-4',
      firstName: 'Alexander',
      lastName: 'Sterling',
      email: 'a.sterling@sterlingcapital.uk',
      phone: '+44 7700 900412',
      nationality: 'British',
      idType: 'Passport',
      idNumber: 'UK55109238',
      address: 'Mayfair, London, UK',
      vipTier: 'Platinum',
      preferences: 'Airport chauffeur, sparkling water on arrival',
      totalStays: 9,
      createdAt: twoDaysAgo,
    },
    {
      id: 'gst-5',
      firstName: 'Mateo',
      lastName: 'Villanueva',
      email: 'mateo.v@cebuventures.ph',
      phone: '+63 917 889 1204',
      nationality: 'Filipino',
      idType: 'NationalID',
      idNumber: 'PHL-8839-2210-4410',
      address: 'Lahug, Cebu City',
      vipTier: 'Standard',
      preferences: 'Twin beds preferred',
      totalStays: 2,
      createdAt: yesterday,
    },
    {
      id: 'gst-6',
      firstName: 'Claire',
      lastName: 'Beaumont',
      email: 'claire.beaumont@atelier.fr',
      phone: '+33 6 44 19 82 10',
      nationality: 'French',
      idType: 'Passport',
      idNumber: 'FR20938112',
      address: 'Lyon, France',
      vipTier: 'Gold',
      preferences: 'Extra towels, vegan breakfast option',
      totalStays: 4,
      createdAt: yesterday,
    },
  ];

  const reservations: Reservation[] = [
    {
      id: 'res-1001',
      confirmationCode: 'AUR-2601',
      guestId: 'gst-1',
      guestName: 'Isabella Reyes',
      guestEmail: 'isabella.reyes@gmail.com',
      guestPhone: '+63 917 555 0101',
      roomId: 'rm-201',
      roomNumber: '201',
      roomTypeId: 'rt-std',
      roomTypeName: 'Standard Deluxe',
      checkInDate: yesterday,
      checkOutDate: tomorrow,
      nights: 2,
      adults: 1,
      children: 0,
      nightlyRate: 4500,
      totalRoomCharge: 9000,
      status: ReservationStatus.CheckedIn,
      source: 'DirectPhone',
      specialRequests: 'Hypoallergenic pillows',
      folioId: 'fol-1001',
      checkedInAt: `${yesterday}T14:15:00.000Z`,
      createdAt: twoDaysAgo,
    },
    {
      id: 'res-1002',
      confirmationCode: 'AUR-2602',
      guestId: 'gst-2',
      guestName: 'Kenji Takahashi',
      guestEmail: 'k.takahashi@nikko-corp.jp',
      guestPhone: '+81 90 4123 8890',
      roomId: 'rm-301',
      roomNumber: '301',
      roomTypeId: 'rt-sup',
      roomTypeName: 'Superior Twin / King',
      checkInDate: twoDaysAgo,
      checkOutDate: today,
      nights: 2,
      adults: 1,
      children: 0,
      nightlyRate: 6200,
      totalRoomCharge: 12400,
      status: ReservationStatus.CheckedIn,
      source: 'Corporate',
      specialRequests: 'Departing today, prepare airport transfer',
      folioId: 'fol-1002',
      checkedInAt: `${twoDaysAgo}T15:00:00.000Z`,
      createdAt: twoDaysAgo,
    },
    {
      id: 'res-1003',
      confirmationCode: 'AUR-2603',
      guestId: 'gst-3',
      guestName: 'Sophia Alcaraz',
      guestEmail: 'sophia.alcaraz@outlook.com',
      guestPhone: '+63 918 772 3409',
      roomId: 'rm-401',
      roomNumber: '401',
      roomTypeId: 'rt-exe',
      roomTypeName: 'Executive Suite',
      checkInDate: yesterday,
      checkOutDate: inTwoDays,
      nights: 3,
      adults: 2,
      children: 0,
      nightlyRate: 9800,
      totalRoomCharge: 29400,
      status: ReservationStatus.CheckedIn,
      source: 'Website',
      specialRequests: 'Club Lounge access requested',
      folioId: 'fol-1003',
      checkedInAt: `${yesterday}T13:45:00.000Z`,
      createdAt: twoDaysAgo,
    },
    {
      id: 'res-1004',
      confirmationCode: 'AUR-2604',
      guestId: 'gst-4',
      guestName: 'Alexander Sterling',
      guestEmail: 'a.sterling@sterlingcapital.uk',
      phone: '+44 7700 900412',
      guestPhone: '+44 7700 900412',
      roomId: 'rm-501',
      roomNumber: '501',
      roomTypeId: 'rt-pre',
      roomTypeName: 'Presidential Suite',
      checkInDate: yesterday,
      checkOutDate: today,
      nights: 1,
      adults: 2,
      children: 0,
      nightlyRate: 18500,
      totalRoomCharge: 18500,
      status: ReservationStatus.CheckedIn,
      source: 'Corporate',
      specialRequests: 'VIP executive checkout at 12:00 PM',
      folioId: 'fol-1004',
      checkedInAt: `${yesterday}T16:10:00.000Z`,
      createdAt: twoDaysAgo,
    } as Reservation,
    {
      id: 'res-1005',
      confirmationCode: 'AUR-2605',
      guestId: 'gst-5',
      guestName: 'Mateo Villanueva',
      guestEmail: 'mateo.v@cebuventures.ph',
      guestPhone: '+63 917 889 1204',
      roomId: 'rm-202',
      roomNumber: '202',
      roomTypeId: 'rt-std',
      roomTypeName: 'Standard Deluxe',
      checkInDate: today,
      checkOutDate: inTwoDays,
      nights: 2,
      adults: 2,
      children: 0,
      nightlyRate: 4500,
      totalRoomCharge: 9000,
      status: ReservationStatus.Confirmed,
      source: 'OTA',
      specialRequests: 'Arriving around 14:30',
      folioId: 'fol-1005',
      createdAt: yesterday,
    },
    {
      id: 'res-1006',
      confirmationCode: 'AUR-2606',
      guestId: 'gst-6',
      guestName: 'Claire Beaumont',
      guestEmail: 'claire.beaumont@atelier.fr',
      guestPhone: '+33 6 44 19 82 10',
      roomId: 'rm-402',
      roomNumber: '402',
      roomTypeId: 'rt-exe',
      roomTypeName: 'Executive Suite',
      checkInDate: today,
      checkOutDate: inThreeDays,
      nights: 3,
      adults: 1,
      children: 0,
      nightlyRate: 9800,
      totalRoomCharge: 29400,
      status: ReservationStatus.Confirmed,
      source: 'Website',
      specialRequests: 'Vegan welcome fruit platter',
      folioId: 'fol-1006',
      createdAt: yesterday,
    },
    {
      id: 'res-1007',
      confirmationCode: 'AUR-2598',
      guestId: 'gst-5',
      guestName: 'Mateo Villanueva',
      guestEmail: 'mateo.v@cebuventures.ph',
      guestPhone: '+63 917 889 1204',
      roomId: 'rm-303',
      roomNumber: '303',
      roomTypeId: 'rt-sup',
      roomTypeName: 'Superior Twin / King',
      checkInDate: twoDaysAgo,
      checkOutDate: yesterday,
      nights: 1,
      adults: 1,
      children: 0,
      nightlyRate: 6200,
      totalRoomCharge: 6200,
      status: ReservationStatus.CheckedOut,
      source: 'WalkIn',
      folioId: 'fol-1007',
      checkedInAt: `${twoDaysAgo}T14:00:00.000Z`,
      checkedOutAt: `${yesterday}T11:30:00.000Z`,
      createdAt: twoDaysAgo,
    },
  ];

  const foliosRaw: Folio[] = [
    {
      id: 'fol-1001',
      folioNumber: 'INV-2026-1001',
      reservationId: 'res-1001',
      confirmationCode: 'AUR-2601',
      guestId: 'gst-1',
      guestName: 'Isabella Reyes',
      guestEmail: 'isabella.reyes@gmail.com',
      guestPhone: '+63 917 555 0101',
      roomId: 'rm-201',
      roomNumber: '201',
      checkInDate: yesterday,
      checkOutDate: tomorrow,
      status: FolioStatus.Open,
      charges: [
        createCharge('fol-1001', { category: 'Room', description: 'Standard Deluxe (Room 201) - 2 Nights', quantity: 2, unitPrice: 4500 }, 'Marco Santos', yesterday),
        createCharge('fol-1001', { category: 'POS', description: 'Aurelia Café - Order #POS-101', quantity: 1, unitPrice: 680 }, 'Rafael Cruz', today, 'ord-101'),
      ],
      payments: [
        { id: 'pay-1', folioId: 'fol-1001', date: yesterday, method: PaymentMethod.Card, amount: 5000, referenceNumber: 'VISA-4491', receivedBy: 'Marco Santos', notes: 'Advance deposit' },
      ],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: yesterday,
    },
    {
      id: 'fol-1002',
      folioNumber: 'INV-2026-1002',
      reservationId: 'res-1002',
      confirmationCode: 'AUR-2602',
      guestId: 'gst-2',
      guestName: 'Kenji Takahashi',
      guestEmail: 'k.takahashi@nikko-corp.jp',
      guestPhone: '+81 90 4123 8890',
      roomId: 'rm-301',
      roomNumber: '301',
      checkInDate: twoDaysAgo,
      checkOutDate: today,
      status: FolioStatus.Open,
      charges: [
        createCharge('fol-1002', { category: 'Room', description: 'Superior Twin / King (Room 301) - 2 Nights', quantity: 2, unitPrice: 6200 }, 'Marco Santos', twoDaysAgo),
        createCharge('fol-1002', { category: 'Laundry', description: 'Express Suit Pressing', quantity: 1, unitPrice: 450 }, 'Marco Santos', yesterday),
        createCharge('fol-1002', { category: 'POS', description: 'Room Service - Order #POS-102', quantity: 1, unitPrice: 1120 }, 'Rafael Cruz', today, 'ord-102'),
      ],
      payments: [],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: twoDaysAgo,
    },
    {
      id: 'fol-1003',
      folioNumber: 'INV-2026-1003',
      reservationId: 'res-1003',
      confirmationCode: 'AUR-2603',
      guestId: 'gst-3',
      guestName: 'Sophia Alcaraz',
      guestEmail: 'sophia.alcaraz@outlook.com',
      guestPhone: '+63 918 772 3409',
      roomId: 'rm-401',
      roomNumber: '401',
      checkInDate: yesterday,
      checkOutDate: inTwoDays,
      status: FolioStatus.Open,
      charges: [
        createCharge('fol-1003', { category: 'Room', description: 'Executive Suite (Room 401) - 3 Nights', quantity: 3, unitPrice: 9800 }, 'Marco Santos', yesterday),
        createCharge('fol-1003', { category: 'Spa', description: 'Aurelia Signature Hilot Massage (90 min)', quantity: 1, unitPrice: 3200 }, 'Marco Santos', today),
      ],
      payments: [
        { id: 'pay-2', folioId: 'fol-1003', date: yesterday, method: PaymentMethod.EWallet, amount: 15000, referenceNumber: 'GCASH-992104', receivedBy: 'Marco Santos', notes: '50% partial settlement' },
      ],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: yesterday,
    },
    {
      id: 'fol-1004',
      folioNumber: 'INV-2026-1004',
      reservationId: 'res-1004',
      confirmationCode: 'AUR-2604',
      guestId: 'gst-4',
      guestName: 'Alexander Sterling',
      guestEmail: 'a.sterling@sterlingcapital.uk',
      guestPhone: '+44 7700 900412',
      roomId: 'rm-501',
      roomNumber: '501',
      checkInDate: yesterday,
      checkOutDate: today,
      status: FolioStatus.Open,
      charges: [
        createCharge('fol-1004', { category: 'Room', description: 'Presidential Suite (Room 501) - 1 Night', quantity: 1, unitPrice: 18500 }, 'Marco Santos', yesterday),
        createCharge('fol-1004', { category: 'Transport', description: 'Chauffeured Mercedes S-Class Airport Transfer', quantity: 1, unitPrice: 4500 }, 'Marco Santos', yesterday),
      ],
      payments: [
        { id: 'pay-3', folioId: 'fol-1004', date: yesterday, method: PaymentMethod.BankTransfer, amount: 28060, referenceNumber: 'BPI-884120', receivedBy: 'Beatriz Lim', notes: 'Corporate pre-settlement' },
      ],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: yesterday,
    },
    {
      id: 'fol-1005',
      folioNumber: 'INV-2026-1005',
      reservationId: 'res-1005',
      confirmationCode: 'AUR-2605',
      guestId: 'gst-5',
      guestName: 'Mateo Villanueva',
      guestEmail: 'mateo.v@cebuventures.ph',
      guestPhone: '+63 917 889 1204',
      roomId: 'rm-202',
      roomNumber: '202',
      checkInDate: today,
      checkOutDate: inTwoDays,
      status: FolioStatus.Open,
      charges: [
        createCharge('fol-1005', { category: 'Room', description: 'Standard Deluxe (Room 202) - 2 Nights', quantity: 2, unitPrice: 4500 }, 'System', today),
      ],
      payments: [],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: today,
    },
    {
      id: 'fol-1006',
      folioNumber: 'INV-2026-1006',
      reservationId: 'res-1006',
      confirmationCode: 'AUR-2606',
      guestId: 'gst-6',
      guestName: 'Claire Beaumont',
      guestEmail: 'claire.beaumont@atelier.fr',
      guestPhone: '+33 6 44 19 82 10',
      roomId: 'rm-402',
      roomNumber: '402',
      checkInDate: today,
      checkOutDate: inThreeDays,
      status: FolioStatus.Open,
      charges: [
        createCharge('fol-1006', { category: 'Room', description: 'Executive Suite (Room 402) - 3 Nights', quantity: 3, unitPrice: 9800 }, 'System', today),
      ],
      payments: [],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: today,
    },
    {
      id: 'fol-1007',
      folioNumber: 'INV-2026-1007',
      reservationId: 'res-1007',
      confirmationCode: 'AUR-2598',
      guestId: 'gst-5',
      guestName: 'Mateo Villanueva',
      guestEmail: 'mateo.v@cebuventures.ph',
      guestPhone: '+63 917 889 1204',
      roomId: 'rm-303',
      roomNumber: '303',
      checkInDate: twoDaysAgo,
      checkOutDate: yesterday,
      status: FolioStatus.Settled,
      charges: [
        createCharge('fol-1007', { category: 'Room', description: 'Superior Twin / King (Room 303) - 1 Night', quantity: 1, unitPrice: 6200 }, 'Marco Santos', twoDaysAgo),
      ],
      payments: [
        { id: 'pay-4', folioId: 'fol-1007', date: yesterday, method: PaymentMethod.Cash, amount: 7564, referenceNumber: 'CASH-0091', receivedBy: 'Marco Santos', notes: 'Full settlement on checkout' },
      ],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: twoDaysAgo,
      settledAt: yesterday,
    },
  ];

  const folios = foliosRaw.map(recalculateFolio);

  const housekeepingTasks: HousekeepingTask[] = [
    {
      id: 'hk-1',
      roomId: 'rm-203',
      roomNumber: '203',
      floor: 2,
      roomTypeName: 'Standard Deluxe',
      taskType: 'CheckoutClean',
      status: HousekeepingStatus.Pending,
      priority: HousekeepingPriority.High,
      assignedStaffName: 'Clara Mendoza',
      notes: 'Prioritize for 14:00 check-in',
      scheduledDate: today,
    },
    {
      id: 'hk-2',
      roomId: 'rm-204',
      roomNumber: '204',
      floor: 2,
      roomTypeName: 'Standard Deluxe',
      taskType: 'DeepClean',
      status: HousekeepingStatus.InProgress,
      priority: HousekeepingPriority.Normal,
      assignedStaffName: 'Liza Navarro',
      notes: 'Ozone treatment after smoking stay',
      scheduledDate: today,
      startedAt: new Date().toISOString(),
    },
    {
      id: 'hk-3',
      roomId: 'rm-403',
      roomNumber: '403',
      floor: 4,
      roomTypeName: 'Executive Suite',
      taskType: 'CheckoutClean',
      status: HousekeepingStatus.Pending,
      priority: HousekeepingPriority.Urgent,
      assignedStaffName: 'Unassigned',
      notes: 'Executive VIP turnover',
      scheduledDate: today,
    },
    {
      id: 'hk-4',
      roomId: 'rm-303',
      roomNumber: '303',
      floor: 3,
      roomTypeName: 'Superior Twin / King',
      taskType: 'CheckoutClean',
      status: HousekeepingStatus.Inspected,
      priority: HousekeepingPriority.Normal,
      assignedStaffName: 'Clara Mendoza',
      scheduledDate: today,
      completedAt: new Date().toISOString(),
      inspectedAt: new Date().toISOString(),
    },
  ];

  const maintenanceTickets: MaintenanceTicket[] = [
    {
      id: 'mnt-1',
      ticketNumber: 'MNT-2041',
      roomId: 'rm-304',
      roomNumber: '304',
      title: 'Split-type AC compressor noisy & low cooling',
      category: 'HVAC',
      priority: HousekeepingPriority.Urgent,
      status: MaintenanceStatus.InProgress,
      reportedBy: 'Clara Mendoza',
      assignedTechnician: 'Engr. Dante Ramos',
      markOutOfService: true,
      description: 'Guest reported rattling vibration on fan coil unit; refrigerant pressure check required.',
      createdAt: yesterday,
    },
    {
      id: 'mnt-2',
      ticketNumber: 'MNT-2042',
      roomId: 'rm-203',
      roomNumber: '203',
      title: 'Bathroom vanity LED dimmer flicker',
      category: 'Electrical',
      priority: HousekeepingPriority.Low,
      status: MaintenanceStatus.Open,
      reportedBy: 'Marco Santos',
      assignedTechnician: 'Unassigned',
      markOutOfService: false,
      description: 'Minor flicker when dimmed below 30%.',
      createdAt: today,
    },
  ];

  const menuItems: MenuItem[] = [
    { id: 'mnu-1', sku: 'CAF-01', name: 'Artisanal Flat White', category: 'Coffee & Pastry', price: 220, description: 'Double ristretto with velvety steamed milk', isAvailable: true, prepTimeMinutes: 5 },
    { id: 'mnu-2', sku: 'CAF-02', name: 'Butter Croissant & Jam', category: 'Coffee & Pastry', price: 195, description: 'French Normandy butter croissant served warm', isAvailable: true, prepTimeMinutes: 4 },
    { id: 'mnu-3', sku: 'BRK-01', name: 'Filipino Longganisa & Garlic Rice', category: 'Breakfast', price: 460, description: 'Vigan sausage, sunny eggs, atchara & sinangag', isAvailable: true, prepTimeMinutes: 14 },
    { id: 'mnu-4', sku: 'BRK-02', name: 'Eggs Benedict Royale', category: 'Breakfast', price: 540, description: 'Poached eggs, smoked salmon, brioche, hollandaise', isAvailable: true, prepTimeMinutes: 15 },
    { id: 'mnu-5', sku: 'MNS-01', name: 'Wagyu Beef Tapa Bowl', category: 'Mains', price: 780, description: 'Marinated Wagyu slices, truffle rice, sous-vide egg', isAvailable: true, prepTimeMinutes: 18 },
    { id: 'mnu-6', sku: 'MNS-02', name: 'Pan-Seared Salmon Fillet', category: 'Mains', price: 890, description: 'Asparagus, herb mashed potato, lemon beurre blanc', isAvailable: true, prepTimeMinutes: 20 },
    { id: 'mnu-7', sku: 'MNS-03', name: 'Truffle Wild Mushroom Pasta', category: 'Mains', price: 620, description: 'Tagliatelle, shiitake, parmesan cream, truffle oil', isAvailable: true, prepTimeMinutes: 15 },
    { id: 'mnu-8', sku: 'BEV-01', name: 'Fresh Calamansi & Mint Cooler', category: 'Beverages', price: 180, description: 'Sparkling soda, organic honey, crushed ice', isAvailable: true, prepTimeMinutes: 3 },
    { id: 'mnu-9', sku: 'BEV-02', name: 'San Pellegrino 750ml', category: 'Beverages', price: 290, description: 'Sparkling natural mineral water', isAvailable: true, prepTimeMinutes: 2 },
    { id: 'mnu-10', sku: 'DES-01', name: 'Tablea Chocolate Lava Cake', category: 'Desserts', price: 360, description: 'Davao dark chocolate with vanilla bean gelato', isAvailable: true, prepTimeMinutes: 12 },
    { id: 'mnu-11', sku: 'MIN-01', name: 'Craft IPA Bottle', category: 'Minibar', price: 320, description: 'Chilled local craft pale ale', isAvailable: true, prepTimeMinutes: 1 },
  ];

  const posOrders: PosOrder[] = [
    {
      id: 'ord-101',
      orderNumber: 'POS-101',
      outlet: 'Aurelia Café',
      tableNumber: 'T-04',
      items: [
        { menuItemId: 'mnu-3', name: 'Filipino Longganisa & Garlic Rice', unitPrice: 460, quantity: 1, lineTotal: 460 },
        { menuItemId: 'mnu-1', name: 'Artisanal Flat White', unitPrice: 220, quantity: 1, lineTotal: 220 },
      ],
      subtotal: 680,
      serviceCharge: 68,
      tax: 81.6,
      totalAmount: 829.6,
      status: PosOrderStatus.ChargedToRoom,
      chargedFolioId: 'fol-1001',
      chargedRoomNumber: '201',
      chargedGuestName: 'Isabella Reyes',
      cashierName: 'Rafael Cruz',
      createdAt: `${today}T08:15:00.000Z`,
    },
    {
      id: 'ord-102',
      orderNumber: 'POS-102',
      outlet: 'Room Service',
      items: [
        { menuItemId: 'mnu-6', name: 'Pan-Seared Salmon Fillet', unitPrice: 890, quantity: 1, lineTotal: 890 },
        { menuItemId: 'mnu-8', name: 'Fresh Calamansi & Mint Cooler', unitPrice: 180, quantity: 1, lineTotal: 180 },
      ],
      subtotal: 1070,
      serviceCharge: 107,
      tax: 128.4,
      totalAmount: 1305.4,
      status: PosOrderStatus.ChargedToRoom,
      chargedFolioId: 'fol-1002',
      chargedRoomNumber: '301',
      chargedGuestName: 'Kenji Takahashi',
      cashierName: 'Rafael Cruz',
      createdAt: `${today}T12:20:00.000Z`,
    },
    {
      id: 'ord-103',
      orderNumber: 'POS-103',
      outlet: 'Aurelia Café',
      tableNumber: 'T-02',
      items: [
        { menuItemId: 'mnu-1', name: 'Artisanal Flat White', unitPrice: 220, quantity: 2, lineTotal: 440 },
        { menuItemId: 'mnu-2', name: 'Butter Croissant & Jam', unitPrice: 195, quantity: 2, lineTotal: 390 },
      ],
      subtotal: 830,
      serviceCharge: 83,
      tax: 99.6,
      totalAmount: 1012.6,
      status: PosOrderStatus.Paid,
      paymentMethod: PaymentMethod.Card,
      cashierName: 'Rafael Cruz',
      createdAt: `${today}T09:40:00.000Z`,
    },
  ];

  return {
    users,
    roomTypes,
    rooms,
    guests,
    reservations,
    folios,
    housekeepingTasks,
    maintenanceTickets,
    menuItems,
    posOrders,
  };
}

let inMemoryDb: MockPmsDatabase | null = null;

function loadDb(isBrowser: boolean): MockPmsDatabase {
  if (isBrowser) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as MockPmsDatabase;
      }
    } catch {
      // Fallback to fresh seed
    }
    const seeded = buildSeedDatabase();
    saveDb(seeded, true);
    return seeded;
  }

  if (!inMemoryDb) {
    inMemoryDb = buildSeedDatabase();
  }
  return inMemoryDb;
}

function saveDb(db: MockPmsDatabase, isBrowser: boolean): void {
  if (isBrowser) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors
    }
  } else {
    inMemoryDb = db;
  }
}

function enrichRoom(room: Room, db: MockPmsDatabase): Room {
  const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
  return {
    ...room,
    roomTypeName: rt?.name ?? 'Standard',
    roomTypeCode: rt?.code ?? 'STD',
    baseRate: rt?.baseRate ?? 4500,
    maxOccupancy: rt?.maxOccupancy ?? 2,
  };
}

function ok<T>(body: T): Observable<HttpResponse<T>> {
  return of(new HttpResponse({ status: 200, body })).pipe(delay(90));
}

function fail(status: number, message: string): Observable<never> {
  return throwError(
    () =>
      new HttpErrorResponse({
        status,
        statusText: message,
        error: { message },
      }),
  );
}

export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!environment.useMockApi || !req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const platformId = inject(PLATFORM_ID);
  const isBrowser = isPlatformBrowser(platformId);
  const db = loadDb(isBrowser);

  const relativePath = req.url.slice(environment.apiUrl.length) || '/';
  const method = req.method.toUpperCase();

  // Helper to get current acting user name from Bearer token if present
  const authHeader = req.headers.get('Authorization') ?? '';
  const tokenUserId = authHeader.replace('Bearer mock-jwt-', '').split('.')[0];
  const actingUser = db.users.find((u) => u.id === tokenUserId) ?? db.users[0];

  // --- AUTH ---
  if (relativePath === '/auth/login' && method === 'POST') {
    const body = req.body as { username: string; password: string };
    const found = db.users.find(
      (u) => u.username.toLowerCase() === (body.username ?? '').trim().toLowerCase(),
    );
    if (!found || (body.password && body.password !== found.password && body.password !== 'demo')) {
      return fail(401, 'Invalid username or password.');
    }
    const { password: _pwd, ...safeUser } = found;
    return ok({
      accessToken: `mock-jwt-${found.id}.${Date.now()}`,
      expiresIn: 28800,
      user: safeUser,
    });
  }

  if (relativePath === '/auth/reset-demo' && method === 'POST') {
    const fresh = buildSeedDatabase();
    saveDb(fresh, isBrowser);
    return ok({ reset: true });
  }

  // --- ROOM TYPES ---
  if (relativePath === '/room-types' && method === 'GET') {
    return ok([...db.roomTypes]);
  }
  if (relativePath === '/room-types' && method === 'POST') {
    const payload = req.body as RoomTypePayload;
    const created: RoomType = { id: uid('rt'), ...payload };
    db.roomTypes.push(created);
    saveDb(db, isBrowser);
    return ok(created);
  }
  if (relativePath.startsWith('/room-types/') && method === 'PUT') {
    const id = relativePath.split('/')[2];
    const idx = db.roomTypes.findIndex((t) => t.id === id);
    if (idx === -1) return fail(404, 'Room type not found');
    db.roomTypes[idx] = { ...db.roomTypes[idx], ...(req.body as RoomTypePayload) };
    saveDb(db, isBrowser);
    return ok(db.roomTypes[idx]);
  }
  if (relativePath.startsWith('/room-types/') && method === 'DELETE') {
    const id = relativePath.split('/')[2];
    db.roomTypes = db.roomTypes.filter((t) => t.id !== id);
    saveDb(db, isBrowser);
    return ok({ deleted: true });
  }

  // --- ROOMS & AVAILABILITY ---
  if (relativePath === '/rooms/available' && method === 'GET') {
    const checkIn = req.params.get('checkInDate') ?? isoDateOffset(0);
    const checkOut = req.params.get('checkOutDate') ?? isoDateOffset(1);
    const guestsCount = Number(req.params.get('guestsCount') ?? 1);
    const roomTypeId = req.params.get('roomTypeId');

    const overlappingRoomIds = new Set(
      db.reservations
        .filter((r) => {
          if (
            r.status === ReservationStatus.Cancelled ||
            r.status === ReservationStatus.CheckedOut ||
            r.status === ReservationStatus.NoShow
          ) {
            return false;
          }
          return r.checkInDate < checkOut && r.checkOutDate > checkIn;
        })
        .map((r) => r.roomId),
    );

    const available = db.rooms
      .map((r) => enrichRoom(r, db))
      .filter((r) => {
        if (r.status === RoomStatus.OutOfService) return false;
        if (overlappingRoomIds.has(r.id)) return false;
        if (roomTypeId && r.roomTypeId !== roomTypeId) return false;
        if ((r.maxOccupancy ?? 2) < guestsCount) return false;
        return true;
      });

    return ok(available);
  }

  if (relativePath === '/rooms' && method === 'GET') {
    const statusFilter = req.params.get('status');
    const floorFilter = req.params.get('floor');
    const result = db.rooms
      .map((r) => enrichRoom(r, db))
      .filter((r) => {
        if (statusFilter && r.status !== statusFilter) return false;
        if (floorFilter && String(r.floor) !== floorFilter) return false;
        return true;
      })
      .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
    return ok(result);
  }

  if (relativePath === '/rooms' && method === 'POST') {
    const payload = req.body as RoomPayload;
    if (db.rooms.some((r) => r.roomNumber === payload.roomNumber)) {
      return fail(400, `Room ${payload.roomNumber} already exists.`);
    }
    const created: Room = { id: uid('rm'), ...payload };
    db.rooms.push(created);
    saveDb(db, isBrowser);
    return ok(enrichRoom(created, db));
  }

  if (relativePath.match(/^\/rooms\/[^/]+\/status$/) && method === 'PATCH') {
    const id = relativePath.split('/')[2];
    const body = req.body as { status: RoomStatus; notes?: string };
    const room = db.rooms.find((r) => r.id === id);
    if (!room) return fail(404, 'Room not found');
    room.status = body.status;
    if (body.notes !== undefined) room.notes = body.notes;
    saveDb(db, isBrowser);
    return ok(enrichRoom(room, db));
  }

  if (relativePath.startsWith('/rooms/') && method === 'PUT') {
    const id = relativePath.split('/')[2];
    const idx = db.rooms.findIndex((r) => r.id === id);
    if (idx === -1) return fail(404, 'Room not found');
    db.rooms[idx] = { ...db.rooms[idx], ...(req.body as Partial<Room>) };
    saveDb(db, isBrowser);
    return ok(enrichRoom(db.rooms[idx], db));
  }

  if (relativePath.startsWith('/rooms/') && method === 'DELETE') {
    const id = relativePath.split('/')[2];
    db.rooms = db.rooms.filter((r) => r.id !== id);
    saveDb(db, isBrowser);
    return ok({ deleted: true });
  }

  // --- GUESTS ---
  if (relativePath === '/guests' && method === 'GET') {
    const search = (req.params.get('search') ?? '').trim().toLowerCase();
    const list = db.guests.filter((g) => {
      if (!search) return true;
      return (
        `${g.firstName} ${g.lastName}`.toLowerCase().includes(search) ||
        g.email.toLowerCase().includes(search) ||
        g.phone.toLowerCase().includes(search) ||
        g.idNumber.toLowerCase().includes(search)
      );
    });
    return ok(list);
  }

  if (relativePath.startsWith('/guests/') && method === 'GET') {
    const id = relativePath.split('/')[2];
    const guest = db.guests.find((g) => g.id === id);
    return guest ? ok(guest) : fail(404, 'Guest not found');
  }

  if (relativePath === '/guests' && method === 'POST') {
    const payload = req.body as GuestPayload;
    const created: Guest = {
      id: uid('gst'),
      ...payload,
      totalStays: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    db.guests.unshift(created);
    saveDb(db, isBrowser);
    return ok(created);
  }

  if (relativePath.startsWith('/guests/') && method === 'PUT') {
    const id = relativePath.split('/')[2];
    const idx = db.guests.findIndex((g) => g.id === id);
    if (idx === -1) return fail(404, 'Guest not found');
    db.guests[idx] = { ...db.guests[idx], ...(req.body as GuestPayload) };
    saveDb(db, isBrowser);
    return ok(db.guests[idx]);
  }

  // --- RESERVATIONS ---
  if (relativePath === '/reservations' && method === 'GET') {
    const status = req.params.get('status');
    const search = (req.params.get('search') ?? '').trim().toLowerCase();
    const result = db.reservations
      .filter((r) => {
        if (status && r.status !== status) return false;
        if (search) {
          return (
            r.confirmationCode.toLowerCase().includes(search) ||
            r.guestName.toLowerCase().includes(search) ||
            r.roomNumber.toLowerCase().includes(search)
          );
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return ok(result);
  }

  if (relativePath.match(/^\/reservations\/[^/]+$/) && method === 'GET') {
    const id = relativePath.split('/')[2];
    const res = db.reservations.find((r) => r.id === id);
    return res ? ok(res) : fail(404, 'Reservation not found');
  }

  if (relativePath === '/reservations' && method === 'POST') {
    const payload = req.body as CreateReservationPayload;
    const guest = db.guests.find((g) => g.id === payload.guestId);
    const room = db.rooms.find((r) => r.id === payload.roomId);
    if (!guest || !room) return fail(400, 'Invalid guest or room selected.');

    const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
    const nights = daysBetween(payload.checkInDate, payload.checkOutDate);
    const nightlyRate = payload.nightlyRate ?? rt?.baseRate ?? 4500;
    const totalRoomCharge = roundMoney(nights * nightlyRate);
    const resId = uid('res');
    const folioId = uid('fol');
    const code = `AUR-${Math.floor(2610 + Math.random() * 7000)}`;

    const reservation: Reservation = {
      id: resId,
      confirmationCode: code,
      guestId: guest.id,
      guestName: `${guest.firstName} ${guest.lastName}`,
      guestEmail: guest.email,
      guestPhone: guest.phone,
      roomId: room.id,
      roomNumber: room.roomNumber,
      roomTypeId: room.roomTypeId,
      roomTypeName: rt?.name ?? 'Standard',
      checkInDate: payload.checkInDate,
      checkOutDate: payload.checkOutDate,
      nights,
      adults: payload.adults,
      children: payload.children,
      nightlyRate,
      totalRoomCharge,
      status: ReservationStatus.Confirmed,
      source: payload.source,
      specialRequests: payload.specialRequests,
      folioId,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    const newFolio = recalculateFolio({
      id: folioId,
      folioNumber: `INV-2026-${Math.floor(1100 + Math.random() * 8900)}`,
      reservationId: resId,
      confirmationCode: code,
      guestId: guest.id,
      guestName: reservation.guestName,
      guestEmail: guest.email,
      guestPhone: guest.phone,
      roomId: room.id,
      roomNumber: room.roomNumber,
      checkInDate: payload.checkInDate,
      checkOutDate: payload.checkOutDate,
      status: FolioStatus.Open,
      charges: [
        createCharge(
          folioId,
          {
            category: 'Room',
            description: `${reservation.roomTypeName} (Room ${room.roomNumber}) - ${nights} Night${nights > 1 ? 's' : ''}`,
            quantity: nights,
            unitPrice: nightlyRate,
          },
          actingUser.fullName,
        ),
      ],
      payments: [],
      subtotalCharges: 0,
      totalTaxes: 0,
      totalServiceCharges: 0,
      totalCharges: 0,
      totalPayments: 0,
      balanceDue: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    });

    db.reservations.unshift(reservation);
    db.folios.unshift(newFolio);
    saveDb(db, isBrowser);
    return ok(reservation);
  }

  if (relativePath.match(/^\/reservations\/[^/]+\/check-in$/) && method === 'POST') {
    const id = relativePath.split('/')[2];
    const res = db.reservations.find((r) => r.id === id);
    if (!res) return fail(404, 'Reservation not found');
    const room = db.rooms.find((r) => r.id === res.roomId);
    if (!room) return fail(404, 'Assigned room not found');
    if (room.status === RoomStatus.Dirty || room.status === RoomStatus.OutOfService) {
      return fail(400, `Room ${room.roomNumber} is currently ${room.status} and cannot be checked in.`);
    }

    res.status = ReservationStatus.CheckedIn;
    res.checkedInAt = new Date().toISOString();
    room.status = RoomStatus.Occupied;
    room.currentReservationId = res.id;
    room.currentGuestName = res.guestName;

    const guest = db.guests.find((g) => g.id === res.guestId);
    if (guest) guest.totalStays += 1;

    saveDb(db, isBrowser);
    return ok(res);
  }

  if (relativePath.match(/^\/reservations\/[^/]+\/check-out$/) && method === 'POST') {
    const id = relativePath.split('/')[2];
    const res = db.reservations.find((r) => r.id === id);
    if (!res) return fail(404, 'Reservation not found');
    const room = db.rooms.find((r) => r.id === res.roomId);

    res.status = ReservationStatus.CheckedOut;
    res.checkedOutAt = new Date().toISOString();

    if (room) {
      room.status = RoomStatus.Dirty;
      room.currentReservationId = undefined;
      room.currentGuestName = undefined;

      const existingTask = db.housekeepingTasks.find(
        (t) => t.roomId === room.id && t.status !== HousekeepingStatus.Inspected,
      );
      if (!existingTask) {
        const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
        db.housekeepingTasks.unshift({
          id: uid('hk'),
          roomId: room.id,
          roomNumber: room.roomNumber,
          floor: room.floor,
          roomTypeName: rt?.name ?? 'Standard',
          taskType: 'CheckoutClean',
          status: HousekeepingStatus.Pending,
          priority: HousekeepingPriority.High,
          assignedStaffName: 'Unassigned',
          notes: `Turnover after ${res.guestName} check-out`,
          scheduledDate: isoDateOffset(0),
        });
      }
    }

    saveDb(db, isBrowser);
    return ok(res);
  }

  if (relativePath.match(/^\/reservations\/[^/]+\/cancel$/) && method === 'POST') {
    const id = relativePath.split('/')[2];
    const res = db.reservations.find((r) => r.id === id);
    if (!res) return fail(404, 'Reservation not found');
    res.status = ReservationStatus.Cancelled;
    const folio = db.folios.find((f) => f.id === res.folioId);
    if (folio) {
      folio.status = FolioStatus.Voided;
    }
    saveDb(db, isBrowser);
    return ok(res);
  }

  if (relativePath.match(/^\/reservations\/[^/]+\/room-move$/) && method === 'POST') {
    const id = relativePath.split('/')[2];
    const payload = req.body as RoomMovePayload;
    const res = db.reservations.find((r) => r.id === id);
    if (!res) return fail(404, 'Reservation not found');

    const oldRoom = db.rooms.find((r) => r.id === res.roomId);
    const newRoom = db.rooms.find((r) => r.id === payload.newRoomId);
    if (!newRoom) return fail(404, 'Target room not found');
    if (newRoom.status === RoomStatus.Occupied || newRoom.status === RoomStatus.OutOfService) {
      return fail(400, `Room ${newRoom.roomNumber} is not available for move.`);
    }

    if (oldRoom) {
      oldRoom.status = RoomStatus.Dirty;
      oldRoom.currentReservationId = undefined;
      oldRoom.currentGuestName = undefined;
    }

    const newType = db.roomTypes.find((t) => t.id === newRoom.roomTypeId);
    newRoom.status = res.status === ReservationStatus.CheckedIn ? RoomStatus.Occupied : newRoom.status;
    if (res.status === ReservationStatus.CheckedIn) {
      newRoom.currentReservationId = res.id;
      newRoom.currentGuestName = res.guestName;
    }

    res.roomId = newRoom.id;
    res.roomNumber = newRoom.roomNumber;
    res.roomTypeId = newRoom.roomTypeId;
    res.roomTypeName = newType?.name ?? res.roomTypeName;
    res.specialRequests = `${res.specialRequests ? res.specialRequests + ' | ' : ''}Moved to ${newRoom.roomNumber}: ${payload.reason}`;

    const folio = db.folios.find((f) => f.id === res.folioId);
    if (folio) {
      folio.roomId = newRoom.id;
      folio.roomNumber = newRoom.roomNumber;
    }

    saveDb(db, isBrowser);
    return ok(res);
  }

  // --- FOLIOS ---
  if (relativePath === '/folios' && method === 'GET') {
    const status = req.params.get('status');
    const result = db.folios.filter((f) => (!status ? true : f.status === status));
    return ok(result);
  }

  if (relativePath.match(/^\/folios\/[^/]+$/) && method === 'GET') {
    const id = relativePath.split('/')[2];
    const folio = db.folios.find((f) => f.id === id);
    return folio ? ok(folio) : fail(404, 'Folio not found');
  }

  if (relativePath.match(/^\/folios\/[^/]+\/charges$/) && method === 'POST') {
    const id = relativePath.split('/')[2];
    const idx = db.folios.findIndex((f) => f.id === id);
    if (idx === -1) return fail(404, 'Folio not found');
    const payload = req.body as AddChargePayload;
    const chg = createCharge(id, payload, actingUser.fullName);
    db.folios[idx].charges.push(chg);
    db.folios[idx] = recalculateFolio(db.folios[idx]);
    saveDb(db, isBrowser);
    return ok(db.folios[idx]);
  }

  if (relativePath.match(/^\/folios\/[^/]+\/charges\/[^/]+\/void$/) && method === 'POST') {
    const parts = relativePath.split('/');
    const folioId = parts[2];
    const chargeId = parts[4];
    const idx = db.folios.findIndex((f) => f.id === folioId);
    if (idx === -1) return fail(404, 'Folio not found');
    const charge = db.folios[idx].charges.find((c) => c.id === chargeId);
    if (!charge) return fail(404, 'Charge item not found');
    charge.isVoided = true;
    charge.voidReason = (req.body as { reason?: string })?.reason ?? 'Voided by staff';
    db.folios[idx] = recalculateFolio(db.folios[idx]);
    saveDb(db, isBrowser);
    return ok(db.folios[idx]);
  }

  if (relativePath.match(/^\/folios\/[^/]+\/payments$/) && method === 'POST') {
    const id = relativePath.split('/')[2];
    const idx = db.folios.findIndex((f) => f.id === id);
    if (idx === -1) return fail(404, 'Folio not found');
    const payload = req.body as RecordPaymentPayload;
    if (!payload.amount || payload.amount <= 0) {
      return fail(400, 'Payment amount must be greater than zero.');
    }
    const payment: FolioPayment = {
      id: uid('pay'),
      folioId: id,
      date: new Date().toISOString(),
      method: payload.method,
      amount: roundMoney(payload.amount),
      referenceNumber: payload.referenceNumber,
      receivedBy: actingUser.fullName,
      notes: payload.notes,
    };
    db.folios[idx].payments.push(payment);
    db.folios[idx] = recalculateFolio(db.folios[idx]);
    saveDb(db, isBrowser);
    return ok(db.folios[idx]);
  }

  // --- HOUSEKEEPING ---
  if (relativePath === '/housekeeping/tasks' && method === 'GET') {
    return ok([...db.housekeepingTasks]);
  }

  if (relativePath === '/housekeeping/tasks' && method === 'POST') {
    const payload = req.body as CreateHousekeepingPayload;
    const room = db.rooms.find((r) => r.id === payload.roomId);
    if (!room) return fail(404, 'Room not found');
    const rt = db.roomTypes.find((t) => t.id === room.roomTypeId);
    const task: HousekeepingTask = {
      id: uid('hk'),
      roomId: room.id,
      roomNumber: room.roomNumber,
      floor: room.floor,
      roomTypeName: rt?.name ?? 'Standard',
      taskType: payload.taskType,
      status: HousekeepingStatus.Pending,
      priority: payload.priority,
      assignedStaffName: payload.assignedStaffName || 'Unassigned',
      notes: payload.notes,
      scheduledDate: isoDateOffset(0),
    };
    db.housekeepingTasks.unshift(task);
    saveDb(db, isBrowser);
    return ok(task);
  }

  if (relativePath.match(/^\/housekeeping\/tasks\/[^/]+$/) && method === 'PATCH') {
    const id = relativePath.split('/')[3];
    const task = db.housekeepingTasks.find((t) => t.id === id);
    if (!task) return fail(404, 'Task not found');
    const patch = req.body as Partial<HousekeepingTask>;
    Object.assign(task, patch);

    const room = db.rooms.find((r) => r.id === task.roomId);
    if (patch.status === HousekeepingStatus.InProgress) {
      task.startedAt = task.startedAt ?? new Date().toISOString();
      if (room && room.status !== RoomStatus.Occupied) room.status = RoomStatus.Cleaning;
    } else if (patch.status === HousekeepingStatus.Completed) {
      task.completedAt = new Date().toISOString();
      if (room && room.status !== RoomStatus.Occupied) room.status = RoomStatus.Inspected;
    } else if (patch.status === HousekeepingStatus.Inspected) {
      task.inspectedAt = new Date().toISOString();
      if (room && room.status !== RoomStatus.Occupied) room.status = RoomStatus.Available;
    }

    saveDb(db, isBrowser);
    return ok(task);
  }

  if (relativePath === '/housekeeping/maintenance' && method === 'GET') {
    return ok([...db.maintenanceTickets]);
  }

  if (relativePath === '/housekeeping/maintenance' && method === 'POST') {
    const payload = req.body as CreateMaintenancePayload;
    const room = db.rooms.find((r) => r.id === payload.roomId);
    if (!room) return fail(404, 'Room not found');

    const ticket: MaintenanceTicket = {
      id: uid('mnt'),
      ticketNumber: `MNT-${Math.floor(2050 + Math.random() * 900)}`,
      roomId: room.id,
      roomNumber: room.roomNumber,
      title: payload.title,
      category: payload.category,
      priority: payload.priority,
      status: MaintenanceStatus.Open,
      reportedBy: actingUser.fullName,
      assignedTechnician: payload.assignedTechnician || 'Unassigned',
      markOutOfService: payload.markOutOfService,
      description: payload.description,
      createdAt: isoDateOffset(0),
    };

    if (payload.markOutOfService && room.status !== RoomStatus.Occupied) {
      room.status = RoomStatus.OutOfService;
      room.notes = payload.title;
    }

    db.maintenanceTickets.unshift(ticket);
    saveDb(db, isBrowser);
    return ok(ticket);
  }

  if (relativePath.match(/^\/housekeeping\/maintenance\/[^/]+$/) && method === 'PATCH') {
    const id = relativePath.split('/')[3];
    const ticket = db.maintenanceTickets.find((m) => m.id === id);
    if (!ticket) return fail(404, 'Maintenance ticket not found');
    const patch = req.body as Partial<MaintenanceTicket>;
    Object.assign(ticket, patch);
    if (patch.status === MaintenanceStatus.Resolved) {
      ticket.resolvedAt = new Date().toISOString();
      const room = db.rooms.find((r) => r.id === ticket.roomId);
      if (room && room.status === RoomStatus.OutOfService) {
        room.status = RoomStatus.Dirty;
        room.notes = 'Maintenance resolved - awaiting cleaning';
      }
    }
    saveDb(db, isBrowser);
    return ok(ticket);
  }

  // --- POS ---
  if (relativePath === '/pos/menu' && method === 'GET') {
    return ok([...db.menuItems]);
  }
  if (relativePath === '/pos/menu' && method === 'POST') {
    const created: MenuItem = { id: uid('mnu'), ...(req.body as MenuItemPayload) };
    db.menuItems.unshift(created);
    saveDb(db, isBrowser);
    return ok(created);
  }
  if (relativePath.startsWith('/pos/menu/') && method === 'PUT') {
    const id = relativePath.split('/')[3];
    const idx = db.menuItems.findIndex((m) => m.id === id);
    if (idx === -1) return fail(404, 'Menu item not found');
    db.menuItems[idx] = { ...db.menuItems[idx], ...(req.body as MenuItemPayload) };
    saveDb(db, isBrowser);
    return ok(db.menuItems[idx]);
  }
  if (relativePath.startsWith('/pos/menu/') && method === 'DELETE') {
    const id = relativePath.split('/')[3];
    db.menuItems = db.menuItems.filter((m) => m.id !== id);
    saveDb(db, isBrowser);
    return ok({ deleted: true });
  }

  if (relativePath === '/pos/orders' && method === 'GET') {
    return ok([...db.posOrders]);
  }

  if (relativePath === '/pos/orders' && method === 'POST') {
    const payload = req.body as CreatePosOrderPayload;
    if (!payload.items?.length) return fail(400, 'Order must contain at least one item.');

    const resolvedItems = payload.items.map((item) => {
      const menu = db.menuItems.find((m) => m.id === item.menuItemId);
      const unitPrice = menu?.price ?? 0;
      return {
        menuItemId: item.menuItemId,
        name: menu?.name ?? 'Menu Item',
        unitPrice,
        quantity: item.quantity,
        lineTotal: roundMoney(unitPrice * item.quantity),
        notes: item.notes,
      };
    });

    const subtotal = roundMoney(resolvedItems.reduce((s, i) => s + i.lineTotal, 0));
    const serviceCharge = roundMoney(subtotal * environment.serviceChargeRate);
    const tax = roundMoney(subtotal * environment.taxRate);
    const totalAmount = roundMoney(subtotal + serviceCharge + tax);
    const orderNumber = `POS-${Math.floor(104 + Math.random() * 890)}`;
    const orderId = uid('ord');

    let chargedRoomNumber: string | undefined;
    let chargedGuestName: string | undefined;

    if (payload.settlementType === 'ChargeToRoom') {
      const folioIdx = db.folios.findIndex((f) => f.id === payload.folioId);
      if (folioIdx === -1) return fail(404, 'Target guest folio not found.');
      const folio = db.folios[folioIdx];
      chargedRoomNumber = folio.roomNumber;
      chargedGuestName = folio.guestName;

      const charge = createCharge(
        folio.id,
        {
          category: 'POS',
          description: `${payload.outlet} - Order #${orderNumber}`,
          quantity: 1,
          unitPrice: subtotal,
          applyTaxes: true,
        },
        actingUser.fullName,
        new Date().toISOString(),
        orderId,
      );
      folio.charges.push(charge);
      db.folios[folioIdx] = recalculateFolio(folio);
    }

    const order: PosOrder = {
      id: orderId,
      orderNumber,
      outlet: payload.outlet,
      tableNumber: payload.tableNumber,
      items: resolvedItems,
      subtotal,
      serviceCharge,
      tax,
      totalAmount,
      status:
        payload.settlementType === 'ChargeToRoom'
          ? PosOrderStatus.ChargedToRoom
          : PosOrderStatus.Paid,
      paymentMethod: payload.settlementType === 'DirectPay' ? payload.paymentMethod : undefined,
      chargedFolioId: payload.folioId,
      chargedRoomNumber,
      chargedGuestName,
      cashierName: actingUser.fullName,
      createdAt: new Date().toISOString(),
    };

    db.posOrders.unshift(order);
    saveDb(db, isBrowser);
    return ok(order);
  }

  // --- REPORTS ---
  if (relativePath === '/reports/dashboard' && method === 'GET') {
    const today = isoDateOffset(0);
    const outOfServiceRooms = db.rooms.filter((r) => r.status === RoomStatus.OutOfService).length;
    const totalSellableRooms = Math.max(1, db.rooms.length - outOfServiceRooms);
    const occupiedRooms = db.rooms.filter((r) => r.status === RoomStatus.Occupied).length;
    const availableRooms = db.rooms.filter(
      (r) => r.status === RoomStatus.Available || r.status === RoomStatus.Inspected,
    ).length;
    const dirtyRooms = db.rooms.filter(
      (r) => r.status === RoomStatus.Dirty || r.status === RoomStatus.Cleaning,
    ).length;

    const arrivalsTodayCount = db.reservations.filter(
      (r) =>
        r.checkInDate === today &&
        (r.status === ReservationStatus.Confirmed || r.status === ReservationStatus.Pending),
    ).length;

    const departuresTodayCount = db.reservations.filter(
      (r) => r.checkOutDate === today && r.status === ReservationStatus.CheckedIn,
    ).length;

    const inHouseGuestsCount = db.reservations
      .filter((r) => r.status === ReservationStatus.CheckedIn)
      .reduce((sum, r) => sum + r.adults + r.children, 0);

    const activeStayRevenue = db.reservations
      .filter((r) => r.status === ReservationStatus.CheckedIn)
      .reduce((sum, r) => sum + r.nightlyRate, 0);
    const todayPosRevenue = db.posOrders
      .filter((o) => o.status !== PosOrderStatus.Voided)
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const occupancyRate = roundMoney((occupiedRooms / totalSellableRooms) * 100);
    const adr = occupiedRooms > 0 ? roundMoney(activeStayRevenue / occupiedRooms) : 0;
    const revPar = roundMoney(activeStayRevenue / totalSellableRooms);

    const summary: DashboardSummary = {
      occupancyRate,
      occupiedRooms,
      totalSellableRooms,
      availableRooms,
      dirtyRooms,
      outOfServiceRooms,
      arrivalsTodayCount,
      departuresTodayCount,
      inHouseGuestsCount,
      todayRevenue: roundMoney(activeStayRevenue + todayPosRevenue),
      adr,
      revPar,
    };
    return ok(summary);
  }

  if (relativePath === '/reports/occupancy' && method === 'GET') {
    const startDate = req.params.get('startDate') ?? isoDateOffset(-6);
    const endDate = req.params.get('endDate') ?? isoDateOffset(0);
    const totalRooms = db.rooms.length;
    const oos = db.rooms.filter((r) => r.status === RoomStatus.OutOfService).length;
    const sellable = Math.max(1, totalRooms - oos);

    const dailyBreakdown: DailyOccupancyPoint[] = [];
    const cursor = new Date(startDate);
    const end = new Date(endDate);
    let safety = 0;

    while (cursor <= end && safety < 60) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const activeOnDay = db.reservations.filter(
        (r) =>
          r.status !== ReservationStatus.Cancelled &&
          r.status !== ReservationStatus.NoShow &&
          r.checkInDate <= dateStr &&
          r.checkOutDate > dateStr,
      );

      // Add slight baseline occupancy for historical days in demo if none matched
      const occupiedRooms = activeOnDay.length > 0 ? activeOnDay.length : Math.min(sellable, 4 + (safety % 4));
      const roomRevenue =
        activeOnDay.length > 0
          ? roundMoney(activeOnDay.reduce((s, r) => s + r.nightlyRate, 0))
          : roundMoney(occupiedRooms * 7450);

      const occupancyRate = roundMoney((occupiedRooms / sellable) * 100);
      const adr = occupiedRooms > 0 ? roundMoney(roomRevenue / occupiedRooms) : 0;
      const revPar = roundMoney(roomRevenue / sellable);

      dailyBreakdown.push({
        date: dateStr,
        totalRooms,
        occupiedRooms,
        outOfServiceRooms: oos,
        occupancyRate,
        roomRevenue,
        adr,
        revPar,
      });

      cursor.setDate(cursor.getDate() + 1);
      safety++;
    }

    const totalRoomNightsSold = dailyBreakdown.reduce((s, d) => s + d.occupiedRooms, 0);
    const totalRoomRevenue = roundMoney(dailyBreakdown.reduce((s, d) => s + d.roomRevenue, 0));
    const avgOcc = dailyBreakdown.length
      ? roundMoney(dailyBreakdown.reduce((s, d) => s + d.occupancyRate, 0) / dailyBreakdown.length)
      : 0;
    const avgAdr = totalRoomNightsSold > 0 ? roundMoney(totalRoomRevenue / totalRoomNightsSold) : 0;
    const avgRevPar = dailyBreakdown.length
      ? roundMoney(dailyBreakdown.reduce((s, d) => s + d.revPar, 0) / dailyBreakdown.length)
      : 0;

    const report: OccupancyReportSummary = {
      startDate,
      endDate,
      averageOccupancyRate: avgOcc,
      averageAdr: avgAdr,
      averageRevPar: avgRevPar,
      totalRoomNightsSold,
      totalRoomRevenue,
      dailyBreakdown,
    };
    return ok(report);
  }

  if (relativePath === '/reports/revenue' && method === 'GET') {
    const startDate = req.params.get('startDate') ?? isoDateOffset(-6);
    const endDate = req.params.get('endDate') ?? isoDateOffset(0);

    const activeCharges = db.folios
      .filter((f) => f.status !== FolioStatus.Voided)
      .flatMap((f) => f.charges.filter((c) => !c.isVoided));

    const categoryTotals = new Map<string, { amount: number; count: number }>();
    let taxesCollected = 0;
    let serviceChargesCollected = 0;

    for (const chg of activeCharges) {
      const base = roundMoney(chg.unitPrice * chg.quantity);
      const prev = categoryTotals.get(chg.category) ?? { amount: 0, count: 0 };
      categoryTotals.set(chg.category, {
        amount: roundMoney(prev.amount + base),
        count: prev.count + 1,
      });
      taxesCollected += chg.taxAmount;
      serviceChargesCollected += chg.serviceChargeAmount;
    }

    // Add direct-paid POS orders not tied to a folio
    const directPosOrders = db.posOrders.filter(
      (o) => o.status === PosOrderStatus.Paid && !o.chargedFolioId,
    );
    for (const ord of directPosOrders) {
      const prev = categoryTotals.get('POS') ?? { amount: 0, count: 0 };
      categoryTotals.set('POS', {
        amount: roundMoney(prev.amount + ord.subtotal),
        count: prev.count + 1,
      });
      taxesCollected += ord.tax;
      serviceChargesCollected += ord.serviceCharge;
    }

    const roomRevenue = categoryTotals.get('Room')?.amount ?? 0;
    const posRevenue = categoryTotals.get('POS')?.amount ?? 0;
    let ancillaryRevenue = 0;
    for (const [cat, val] of categoryTotals.entries()) {
      if (cat !== 'Room' && cat !== 'POS') {
        ancillaryRevenue += val.amount;
      }
    }
    ancillaryRevenue = roundMoney(ancillaryRevenue);
    taxesCollected = roundMoney(taxesCollected);
    serviceChargesCollected = roundMoney(serviceChargesCollected);

    const grossRevenue = roundMoney(
      roomRevenue + posRevenue + ancillaryRevenue + taxesCollected + serviceChargesCollected,
    );

    const allPayments = [
      ...db.folios.flatMap((f) => f.payments),
      ...directPosOrders.map((o) => ({
        method: o.paymentMethod ?? PaymentMethod.Cash,
        amount: o.totalAmount,
      })),
    ];

    const paymentMap = new Map<string, { amount: number; count: number }>();
    let collectedPayments = 0;
    for (const p of allPayments) {
      const prev = paymentMap.get(p.method) ?? { amount: 0, count: 0 };
      paymentMap.set(p.method, {
        amount: roundMoney(prev.amount + p.amount),
        count: prev.count + 1,
      });
      collectedPayments += p.amount;
    }
    collectedPayments = roundMoney(collectedPayments);

    const outstandingReceivables = roundMoney(
      db.folios
        .filter((f) => f.status === FolioStatus.Open)
        .reduce((s, f) => s + f.balanceDue, 0),
    );

    const baseSum = Math.max(1, roomRevenue + posRevenue + ancillaryRevenue);
    const byCategory = Array.from(categoryTotals.entries())
      .map(([category, v]) => ({
        category,
        amount: v.amount,
        percentage: roundMoney((v.amount / baseSum) * 100),
        transactionCount: v.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    const payBase = Math.max(1, collectedPayments);
    const byPaymentMethod = Array.from(paymentMap.entries())
      .map(([method, v]) => ({
        method,
        amount: v.amount,
        percentage: roundMoney((v.amount / payBase) * 100),
        count: v.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    const report: RevenueReportSummary = {
      startDate,
      endDate,
      roomRevenue,
      posRevenue,
      ancillaryRevenue,
      taxesCollected,
      serviceChargesCollected,
      grossRevenue,
      collectedPayments,
      outstandingReceivables,
      byCategory,
      byPaymentMethod,
    };
    return ok(report);
  }

  return fail(404, `Mock API endpoint not implemented: ${method} ${relativePath}`);
};
