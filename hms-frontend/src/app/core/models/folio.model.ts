import { FolioStatus, PaymentMethod } from '../constants/status.const';

export type ChargeCategory = 'Room' | 'POS' | 'Spa' | 'Laundry' | 'Minibar' | 'Transport' | 'Adjustment';

export interface FolioCharge {
  id: string;
  folioId: string;
  date: string;
  category: ChargeCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  taxAmount: number;
  serviceChargeAmount: number;
  totalAmount: number;
  referenceId?: string;
  postedBy: string;
  isVoided?: boolean;
  voidReason?: string;
}

export interface FolioPayment {
  id: string;
  folioId: string;
  date: string;
  method: PaymentMethod;
  amount: number;
  referenceNumber?: string;
  receivedBy: string;
  notes?: string;
}

export interface Folio {
  id: string;
  folioNumber: string;
  reservationId: string;
  confirmationCode: string;
  guestId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  roomId: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  status: FolioStatus;
  charges: FolioCharge[];
  payments: FolioPayment[];
  subtotalCharges: number;
  totalTaxes: number;
  totalServiceCharges: number;
  totalCharges: number;
  totalPayments: number;
  balanceDue: number;
  createdAt: string;
  settledAt?: string;
}

export interface AddChargePayload {
  category: ChargeCategory;
  description: string;
  quantity: number;
  unitPrice: number;
  applyTaxes?: boolean;
}

export interface RecordPaymentPayload {
  method: PaymentMethod;
  amount: number;
  referenceNumber?: string;
  notes?: string;
}
