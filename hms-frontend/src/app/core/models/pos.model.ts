import { PaymentMethod, PosOrderStatus } from '../constants/status.const';

export type MenuCategory = 'Breakfast' | 'Mains' | 'Beverages' | 'Coffee & Pastry' | 'Desserts' | 'Minibar';

export interface MenuItem {
  id: string;
  sku: string;
  name: string;
  category: MenuCategory;
  price: number;
  description?: string;
  isAvailable: boolean;
  prepTimeMinutes: number;
}

export interface PosOrderItem {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  notes?: string;
}

export interface PosOrder {
  id: string;
  orderNumber: string;
  outlet: 'Aurelia Café' | 'Skyline Lounge' | 'Room Service';
  tableNumber?: string;
  items: PosOrderItem[];
  subtotal: number;
  serviceCharge: number;
  tax: number;
  totalAmount: number;
  status: PosOrderStatus;
  paymentMethod?: PaymentMethod;
  chargedFolioId?: string;
  chargedRoomNumber?: string;
  chargedGuestName?: string;
  cashierName: string;
  createdAt: string;
}

export interface CreatePosOrderPayload {
  outlet: PosOrder['outlet'];
  tableNumber?: string;
  items: { menuItemId: string; quantity: number; notes?: string }[];
  settlementType: 'DirectPay' | 'ChargeToRoom';
  paymentMethod?: PaymentMethod;
  folioId?: string;
}

export type MenuItemPayload = Omit<MenuItem, 'id'>;
