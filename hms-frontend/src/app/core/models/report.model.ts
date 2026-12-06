export interface ReportDateRange {
  startDate: string;
  endDate: string;
}

export interface DailyOccupancyPoint {
  date: string;
  totalRooms: number;
  occupiedRooms: number;
  outOfServiceRooms: number;
  occupancyRate: number;
  roomRevenue: number;
  adr: number;
  revPar: number;
}

export interface OccupancyReportSummary {
  startDate: string;
  endDate: string;
  averageOccupancyRate: number;
  averageAdr: number;
  averageRevPar: number;
  totalRoomNightsSold: number;
  totalRoomRevenue: number;
  dailyBreakdown: DailyOccupancyPoint[];
}

export interface RevenueCategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
  transactionCount: number;
}

export interface PaymentMethodSummary {
  method: string;
  amount: number;
  percentage: number;
  count: number;
}

export interface RevenueReportSummary {
  startDate: string;
  endDate: string;
  roomRevenue: number;
  posRevenue: number;
  ancillaryRevenue: number;
  taxesCollected: number;
  serviceChargesCollected: number;
  grossRevenue: number;
  collectedPayments: number;
  outstandingReceivables: number;
  byCategory: RevenueCategoryBreakdown[];
  byPaymentMethod: PaymentMethodSummary[];
}

export interface DashboardSummary {
  occupancyRate: number;
  occupiedRooms: number;
  totalSellableRooms: number;
  availableRooms: number;
  dirtyRooms: number;
  outOfServiceRooms: number;
  arrivalsTodayCount: number;
  departuresTodayCount: number;
  inHouseGuestsCount: number;
  todayRevenue: number;
  adr: number;
  revPar: number;
}
