export interface CompanyDetails {
  name: string;
  tagline: string;
  proprietor: string;
  gstin: string;
  pan: string;
  phone: string;
  alternatePhone?: string;
  email: string;
  address: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  upiId?: string;
  // User-configurable Invoice Settings
  invoicePrefix?: string;
  defaultDueDays?: number;
  defaultGstRate?: number;
  defaultHsnSac?: string;
  defaultPlaceOfSupply?: string;
  defaultPlaceOfSupplyCode?: string;
  termsAndConditions?: string;
  defaultNotes?: string;
  invoiceFooter?: string;
}

export interface Customer {
  id: string;
  userId?: string;
  name: string;
  companyName?: string;
  gstin?: string;
  pan?: string;
  address: string;
  city: string;
  state: string;
  stateCode: string;
  pincode?: string;
  phone: string;
  email?: string;
  createdAt?: string;
}

export interface ServiceItem {
  id: string;
  userId?: string;
  name: string;
  hsnSac: string;
  description?: string;
  unit: string;
  rate: number;
  defaultRate?: number;
  category?: string;
  gstPercent: number;
  defaultGstRate?: number;
  defaultGstPercent?: number;
  createdAt?: string;
}

export interface InvoiceItem {
  id: string;
  serviceId?: string;
  description: string;
  hsnSac: string;
  quantity: number;
  unit: string;
  rate: number;
  taxableAmount: number;
  gstRate: number; // e.g. 18 for 18%
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalAmount: number;
  vehicleNumber?: string;
  date?: string;
}

export interface Invoice {
  id: string;
  userId?: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  customerId: string;
  customer: Customer;
  placeOfSupply: string;
  placeOfSupplyCode: string;
  isInterState: boolean;
  vehicleNumber?: string;
  siteLocation?: string;
  workOrderNumber?: string;
  items: InvoiceItem[];
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
  status: 'paid' | 'pending' | 'overdue' | 'draft';
  notes?: string;
  terms?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface GstCalculationResult {
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalGstAmount: number;
  totalAmount: number;
}
