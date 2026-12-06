export type IdDocumentType = 'Passport' | 'DriversLicense' | 'NationalID' | 'CompanyID';

export interface Guest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  idType: IdDocumentType;
  idNumber: string;
  address?: string;
  dateOfBirth?: string;
  vipTier?: 'Standard' | 'Silver' | 'Gold' | 'Platinum';
  preferences?: string;
  notes?: string;
  totalStays: number;
  createdAt: string;
}

export type GuestPayload = Omit<Guest, 'id' | 'totalStays' | 'createdAt'>;
