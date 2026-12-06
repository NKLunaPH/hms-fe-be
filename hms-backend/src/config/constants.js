const ROLES = Object.freeze({
  ADMIN: 'Admin',
  FRONT_DESK: 'FrontDesk',
  HOUSEKEEPING: 'Housekeeping',
  POS_CASHIER: 'POS_Cashier',
  ACCOUNTANT: 'Accountant',
});

const ALL_ROLES = Object.freeze(Object.values(ROLES));

const ROOM_STATUS = Object.freeze({
  AVAILABLE: 'Available',
  OCCUPIED: 'Occupied',
  DIRTY: 'Dirty',
  CLEANING: 'Cleaning',
  INSPECTED: 'Inspected',
  OUT_OF_SERVICE: 'OutOfService',
});

const RESERVATION_STATUS = Object.freeze({
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  CHECKED_IN: 'CheckedIn',
  CHECKED_OUT: 'CheckedOut',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'NoShow',
});

const HOUSEKEEPING_STATUS = Object.freeze({
  PENDING: 'Pending',
  IN_PROGRESS: 'InProgress',
  COMPLETED: 'Completed',
  INSPECTED: 'Inspected',
});

const PRIORITY = Object.freeze({
  LOW: 'Low',
  NORMAL: 'Normal',
  HIGH: 'High',
  URGENT: 'Urgent',
});

const MAINTENANCE_STATUS = Object.freeze({
  OPEN: 'Open',
  IN_PROGRESS: 'InProgress',
  RESOLVED: 'Resolved',
});

const FOLIO_STATUS = Object.freeze({
  OPEN: 'Open',
  SETTLED: 'Settled',
  VOIDED: 'Voided',
});

const POS_ORDER_STATUS = Object.freeze({
  OPEN: 'Open',
  PREPARING: 'Preparing',
  SERVED: 'Served',
  CHARGED_TO_ROOM: 'ChargedToRoom',
  PAID: 'Paid',
  VOIDED: 'Voided',
});

const PAYMENT_METHODS = Object.freeze({
  CASH: 'Cash',
  CARD: 'Card',
  E_WALLET: 'EWallet',
  BANK_TRANSFER: 'BankTransfer',
});

const CHARGE_CATEGORIES = Object.freeze([
  'Room',
  'POS',
  'Spa',
  'Laundry',
  'Minibar',
  'Transport',
  'Adjustment',
]);

const BOOKING_SOURCES = Object.freeze([
  'WalkIn',
  'DirectPhone',
  'Website',
  'OTA',
  'Corporate',
]);

const ID_TYPES = Object.freeze([
  'Passport',
  'DriversLicense',
  'NationalID',
  'CompanyID',
]);

const VIP_TIERS = Object.freeze(['Standard', 'Silver', 'Gold', 'Platinum']);

module.exports = {
  ROLES,
  ALL_ROLES,
  ROOM_STATUS,
  RESERVATION_STATUS,
  HOUSEKEEPING_STATUS,
  PRIORITY,
  MAINTENANCE_STATUS,
  FOLIO_STATUS,
  POS_ORDER_STATUS,
  PAYMENT_METHODS,
  CHARGE_CATEGORIES,
  BOOKING_SOURCES,
  ID_TYPES,
  VIP_TIERS,
};
