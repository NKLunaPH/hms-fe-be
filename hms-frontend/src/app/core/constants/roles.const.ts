export enum UserRole {
  Admin = 'Admin',
  FrontDesk = 'FrontDesk',
  Housekeeping = 'Housekeeping',
  POS_Cashier = 'POS_Cashier',
  Accountant = 'Accountant',
}

export const ALL_ROLES: readonly UserRole[] = [
  UserRole.Admin,
  UserRole.FrontDesk,
  UserRole.Housekeeping,
  UserRole.POS_Cashier,
  UserRole.Accountant,
];

export interface RoleMeta {
  role: UserRole;
  label: string;
  description: string;
  badgeColor: string;
}

export const ROLE_META: Record<UserRole, RoleMeta> = {
  [UserRole.Admin]: {
    role: UserRole.Admin,
    label: 'General Admin',
    description: 'Full PMS access including room inventory, rates, POS menu, and reports.',
    badgeColor: '#6366f1',
  },
  [UserRole.FrontDesk]: {
    role: UserRole.FrontDesk,
    label: 'Front Desk',
    description: 'Reservations, check-in/out, room rack, guest profiles, and folios.',
    badgeColor: '#0ea5e9',
  },
  [UserRole.Housekeeping]: {
    role: UserRole.Housekeeping,
    label: 'Housekeeping',
    description: 'Room rack visibility, cleaning board, and maintenance logs.',
    badgeColor: '#10b981',
  },
  [UserRole.POS_Cashier]: {
    role: UserRole.POS_Cashier,
    label: 'POS Cashier',
    description: 'Café & restaurant terminal, room charges, and menu management.',
    badgeColor: '#f59e0b',
  },
  [UserRole.Accountant]: {
    role: UserRole.Accountant,
    label: 'Accountant',
    description: 'Folios, settlements, invoices, occupancy & revenue reports.',
    badgeColor: '#8b5cf6',
  },
};
