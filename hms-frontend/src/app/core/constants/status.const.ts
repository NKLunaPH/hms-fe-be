export enum RoomStatus {
  Available = 'Available',
  Occupied = 'Occupied',
  Dirty = 'Dirty',
  Cleaning = 'Cleaning',
  Inspected = 'Inspected',
  OutOfService = 'OutOfService',
}

export enum ReservationStatus {
  Pending = 'Pending',
  Confirmed = 'Confirmed',
  CheckedIn = 'CheckedIn',
  CheckedOut = 'CheckedOut',
  Cancelled = 'Cancelled',
  NoShow = 'NoShow',
}

export enum HousekeepingStatus {
  Pending = 'Pending',
  InProgress = 'InProgress',
  Completed = 'Completed',
  Inspected = 'Inspected',
}

export enum HousekeepingPriority {
  Low = 'Low',
  Normal = 'Normal',
  High = 'High',
  Urgent = 'Urgent',
}

export enum MaintenanceStatus {
  Open = 'Open',
  InProgress = 'InProgress',
  Resolved = 'Resolved',
}

export enum FolioStatus {
  Open = 'Open',
  Settled = 'Settled',
  Voided = 'Voided',
}

export enum PosOrderStatus {
  Open = 'Open',
  Preparing = 'Preparing',
  Served = 'Served',
  ChargedToRoom = 'ChargedToRoom',
  Paid = 'Paid',
  Voided = 'Voided',
}

export enum PaymentMethod {
  Cash = 'Cash',
  Card = 'Card',
  EWallet = 'EWallet',
  BankTransfer = 'BankTransfer',
}

export type AnyStatus =
  | RoomStatus
  | ReservationStatus
  | HousekeepingStatus
  | HousekeepingPriority
  | MaintenanceStatus
  | FolioStatus
  | PosOrderStatus
  | string;
