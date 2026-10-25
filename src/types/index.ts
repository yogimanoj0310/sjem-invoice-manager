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
  quotationPrefix?: string;
  defaultDueDays?: number;
  defaultGstRate?: number;
  defaultHsnSac?: string;
  defaultPlaceOfSupply?: string;
  defaultPlaceOfSupplyCode?: string;
  termsAndConditions?: string;
  defaultNotes?: string;
  invoiceFooter?: string;
}

export type CompanyRole = 'owner' | 'admin' | 'staff';
export type MembershipStatus = 'active' | 'suspended' | 'invited';

export interface Company extends CompanyDetails {
  id: string; // Unique slug or ID, e.g. 'sjem' | 'mnts'
  shortName: string; // Short code, e.g. 'SJEM' | 'MNTS'
  isActive?: boolean;
  ownerUid?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyMembership {
  id: string; // Composite key `${companyId}_${userId}`
  companyId: string;
  userId: string;
  role: CompanyRole;
  status: MembershipStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyCounter {
  id: string; // `${companyId}_${financialYear}` or subcollection doc `${financialYear}`
  companyId: string;
  financialYear: string; // e.g. '26-27'
  invoiceSequence: number;
  quotationSequence: number;
  updatedAt: string;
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
  companyId?: string; // Scoping company ID ('sjem' | 'mnts'). Optional for legacy compatibility.
  companySnapshot?: CompanyDetails; // Immutable company details snapshot at invoice issuance.
  userId?: string;
  sourceQuotationId?: string;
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

export type QuotationStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED';

export interface Quotation {
  id: string;
  companyId?: string; // Scoping company ID ('sjem' | 'mnts'). Optional for legacy compatibility.
  userId: string;
  createdBy: string;
  updatedBy: string;
  quotationNumber: string;
  quotationDate: string;
  validUntil: string;
  customerId: string;
  customer: Customer;
  companySnapshot: CompanyDetails;
  placeOfSupply: string;
  placeOfSupplyCode: string;
  siteLocation?: string;
  workOrderNumber?: string;
  vehicleNumber?: string;
  items: InvoiceItem[];
  subtotal: number;
  totalTaxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
  notes?: string;
  termsAndConditions?: string;
  status: QuotationStatus;
  createdAt: string;
  updatedAt: string;
  convertedToInvoiceId?: string;
  convertedToInvoiceNumber?: string;
  convertedAt?: string;
  convertedInvoiceId?: string;
  convertedInvoiceNumber?: string;
}

export type NewQuotationData = Omit<
  Quotation,
  | 'id' | 'userId' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'
  | 'convertedToInvoiceId' | 'convertedToInvoiceNumber' | 'convertedAt'
  | 'convertedInvoiceId' | 'convertedInvoiceNumber'
>;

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
