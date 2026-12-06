import {
  HousekeepingPriority,
  HousekeepingStatus,
  MaintenanceStatus,
} from '../constants/status.const';

export type CleaningTaskType = 'CheckoutClean' | 'StayoverClean' | 'DeepClean' | 'Turndown';

export interface HousekeepingTask {
  id: string;
  roomId: string;
  roomNumber: string;
  floor: number;
  roomTypeName: string;
  taskType: CleaningTaskType;
  status: HousekeepingStatus;
  priority: HousekeepingPriority;
  assignedTo?: string;
  assignedStaffName?: string;
  notes?: string;
  scheduledDate: string;
  startedAt?: string;
  completedAt?: string;
  inspectedAt?: string;
}

export interface MaintenanceTicket {
  id: string;
  ticketNumber: string;
  roomId: string;
  roomNumber: string;
  title: string;
  category: 'Plumbing' | 'Electrical' | 'HVAC' | 'Furniture' | 'Appliance' | 'Other';
  priority: HousekeepingPriority;
  status: MaintenanceStatus;
  reportedBy: string;
  assignedTechnician?: string;
  markOutOfService: boolean;
  description: string;
  resolutionNotes?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface CreateHousekeepingPayload {
  roomId: string;
  taskType: CleaningTaskType;
  priority: HousekeepingPriority;
  assignedStaffName?: string;
  notes?: string;
}

export interface CreateMaintenancePayload {
  roomId: string;
  title: string;
  category: MaintenanceTicket['category'];
  priority: HousekeepingPriority;
  assignedTechnician?: string;
  markOutOfService: boolean;
  description: string;
}
