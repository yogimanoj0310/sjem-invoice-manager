export interface BankAccount {
  id: string; // Unique ID, e.g. 'bacc-sjem-hdfc-01'
  accountName: string; // e.g. 'HDFC Current Account', 'SBI Cash Credit'
  bankName: string; // e.g. 'HDFC Bank Ltd', 'State Bank of India'
  accountHolderName?: string; // e.g. 'SAI JYOTHI EARTH MOVERS'
  accountNumber: string;
  ifscCode: string;
  branch?: string;
  upiId?: string;
  isActive: boolean;
  isDefault: boolean;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface BankAccountSnapshot {
  id?: string;
  accountName?: string;
  bankName: string;
  accountHolderName?: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  upiId?: string;
}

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
  // Multiple Bank Accounts
  bankAccounts?: BankAccount[];
  // User-configurable Invoice Settings
  invoicePrefix?: string;
  quotationPrefix?: string;
  defaultDueDays?: number;
  defaultGstRate?: number;
  defaultHsnSac?: string;
  defaultPlaceOfSupply?: string;
  defaultPlaceOfSupplyCode?: string;
  termsAndConditions?: string; // Legacy shared terms fallback
  invoiceTerms?: string; // Independent Invoice Terms & Conditions
  quotationTerms?: string; // Independent Quotation Terms & Conditions
  defaultNotes?: string;
  invoiceFooter?: string;
  // Authorized Signatory & Signature
  authorizedSignatoryName?: string;
  signatureUrl?: string;
  signatureEnabled?: boolean;
}

export type CompanyRole = 'owner' | 'admin' | 'staff';
export type MembershipStatus = 'active' | 'suspended' | 'invited';

export interface Company extends CompanyDetails {
  id: string; // Unique slug or ID, e.g. 'sjem' | 'mnts'
  shortName: string; // Short code, e.g. 'SJEM' | 'MNTS'
  isActive?: boolean;
  ownerUid?: string;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CompanyMembership {
  id: string; // Composite key `${companyId}_${userId}`
  companyId: string;
  userId: string;
  role: CompanyRole;
  status: MembershipStatus;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  companyId?: string;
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
  name?: string;
  description: string;
  productDescription?: string;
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
  status: 'paid' | 'pending' | 'overdue' | 'draft' | 'void' | 'cancelled';
  bankAccountId?: string; // Selected Bank Account ID
  bankAccountSnapshot?: BankAccountSnapshot; // Immutable snapshot of selected bank account at invoice issuance
  notes?: string;
  terms?: string;
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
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

export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' | 'Other';
export type PaymentMethodType = PaymentMethod;
export type PaymentStatus = 'unpaid' | 'partially_paid' | 'paid';
export type InvoiceDisplayStatus = 'unpaid' | 'partially_paid' | 'paid' | 'overdue' | 'draft' | 'void' | 'cancelled';
export type InvoiceStatus = Invoice['status'] | 'unpaid' | 'partially_paid' | 'void' | 'cancelled';
export type InvoiceLineItem = InvoiceItem;
export type UnitType = string;

export interface InvoiceDeletionPreview {
  invoiceId: string;
  invoiceNumber: string;
  canDelete: boolean;
  activePaymentsCount: number;
  activePayments: Payment[];
  voidedPaymentsCount: number;
  voidedPayments: Payment[];
  confirmationTitle: string;
  confirmationMessage: string;
  confirmButtonLabel: string;
  isBlocked: boolean;
  blockingReason?: string;
}

export interface Payment {
  id: string;
  receiptNumber?: string;
  invoiceId: string;
  invoiceNumber: string;
  companyId: string; // 'sjem' | 'mnts'
  customerId?: string;
  customerName?: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
  status: 'active' | 'voided';
  voidedAt?: string;
  voidedBy?: string;
  voidReason?: string;
}

export interface InvoicePaymentSummary {
  totalPaid: number;
  outstandingBalance: number;
  paymentStatus: PaymentStatus;
  isOverdue: boolean;
  displayStatus: InvoiceDisplayStatus;
  payments: Payment[];
}

