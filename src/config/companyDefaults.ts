import { CompanyDetails } from '../types';
import {
  COMPANY_FULL_NAME,
  APP_TAGLINE,
  DEFAULT_STATE,
  DEFAULT_STATE_CODE,
  DEFAULT_CITY,
  DEFAULT_PINCODE,
  DEFAULT_INVOICE_PREFIX,
  DEFAULT_DUE_DAYS,
  DEFAULT_GST_RATE,
  DEFAULT_HSN_SAC,
  DEFAULT_TERMS_AND_CONDITIONS,
  DEFAULT_INVOICE_TERMS,
  DEFAULT_QUOTATION_TERMS,
  DEFAULT_INVOICE_NOTES,
  DEFAULT_INVOICE_FOOTER,
} from '../constants/app';

/**
 * Baseline fallback company & invoice settings for SAI JYOTHI EARTH MOVERS (SJEM).
 * These defaults are only used when a user has not yet saved custom profile/invoice
 * settings in Firestore (doc: 'settings/{userId}').
 * 
 * Once saved in Firestore, the Firestore document is the authoritative source of truth.
 */
export const defaultCompanyDetails: CompanyDetails = {
  name: COMPANY_FULL_NAME,
  tagline: APP_TAGLINE,
  proprietor: 'Aruna',
  authorizedSignatoryName: 'Aruna',
  signatureUrl: '/assets/signatures/aruna-sign-cropped.png',
  signatureEnabled: true,
  gstin: '29ABCDE1234F1Z5',
  pan: 'ABCDE1234F',
  phone: '+91 98450 12345',
  alternatePhone: '+91 98860 67890',
  email: 'saijyothiearthmovers@gmail.com',
  address: 'Plot No. 42, Industrial Area, Outer Ring Road, Hebbal',
  city: DEFAULT_CITY,
  state: DEFAULT_STATE,
  stateCode: DEFAULT_STATE_CODE,
  pincode: DEFAULT_PINCODE,
  bankName: 'State Bank of India',
  accountNumber: '34567890123',
  ifscCode: 'SBIN0004567',
  branch: 'Hebbal Industrial Branch, Bengaluru',
  upiId: 'saijyothi@sbi',
  bankAccounts: [
    {
      id: 'sjem-bacc-sbi-primary',
      accountName: 'SBI Primary Current Account',
      bankName: 'State Bank of India',
      accountHolderName: 'SAI JYOTHI EARTH MOVERS',
      accountNumber: '34567890123',
      ifscCode: 'SBIN0004567',
      branch: 'Hebbal Industrial Branch, Bengaluru',
      upiId: 'saijyothi@sbi',
      isActive: true,
      isDefault: true,
    },
  ],

  // Configurable Invoice Settings
  invoicePrefix: DEFAULT_INVOICE_PREFIX,
  quotationPrefix: 'SJEM',
  defaultDueDays: DEFAULT_DUE_DAYS,
  defaultGstRate: DEFAULT_GST_RATE,
  defaultHsnSac: DEFAULT_HSN_SAC,
  defaultPlaceOfSupply: DEFAULT_STATE,
  defaultPlaceOfSupplyCode: DEFAULT_STATE_CODE,
  termsAndConditions: DEFAULT_TERMS_AND_CONDITIONS,
  invoiceTerms: DEFAULT_INVOICE_TERMS,
  quotationTerms: DEFAULT_QUOTATION_TERMS,
  defaultNotes: DEFAULT_INVOICE_NOTES,
  invoiceFooter: DEFAULT_INVOICE_FOOTER,
};

export const defaultSjemCompany: CompanyDetails & { id: string; shortName: string; isActive: boolean } = {
  ...defaultCompanyDetails,
  id: 'sjem',
  shortName: 'SJEM',
  isActive: true,
};

export const defaultMntsCompany: CompanyDetails & { id: string; shortName: string; isActive: boolean } = {
  id: 'mnts',
  shortName: 'MNTS',
  name: 'M N TRADING AND SERVICES',
  tagline: 'Trading, Heavy Equipment & Industrial Services',
  proprietor: 'M. Nagesh',
  authorizedSignatoryName: 'M. Nagesh',
  signatureUrl: '/assets/signatures/nagesh-sign-cropped.png',
  signatureEnabled: true,
  gstin: '',
  pan: '',
  phone: '',
  alternatePhone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  stateCode: '',
  pincode: '',
  bankName: '',
  accountNumber: '',
  ifscCode: '',
  branch: '',
  upiId: '',
  bankAccounts: [],
  invoicePrefix: 'MNTS',
  quotationPrefix: 'MNTS',
  defaultDueDays: 15,
  defaultGstRate: 18,
  defaultHsnSac: '9973',
  defaultPlaceOfSupply: '',
  defaultPlaceOfSupplyCode: '',
  termsAndConditions: '',
  invoiceTerms: '',
  quotationTerms: '',
  defaultNotes: '',
  invoiceFooter: '',
  isActive: true,
};

/**
 * Validates if the legal and banking profile for a company is complete enough
 * to issue official GST tax invoices and quotations.
 */
export function isCompanySetupComplete(company?: Partial<CompanyDetails> | null): boolean {
  if (!company) return false;
  const nameValid = typeof company.name === 'string' && company.name.trim().length > 0;
  const gstinValid = typeof company.gstin === 'string' && company.gstin.trim().length >= 15;
  const panValid = typeof company.pan === 'string' && company.pan.trim().length >= 10;
  const addressValid = typeof company.address === 'string' && company.address.trim().length > 0;
  const stateCodeValid = typeof company.stateCode === 'string' && company.stateCode.trim().length > 0;
  const activeBank = Array.isArray(company.bankAccounts)
    ? company.bankAccounts.find((a) => a.isActive !== false && (a.bankName?.trim().length > 0 || a.accountNumber?.trim().length > 0))
    : null;
  const bankValid = (typeof company.bankName === 'string' && company.bankName.trim().length > 0) || Boolean(activeBank?.bankName?.trim());
  const accountValid = (typeof company.accountNumber === 'string' && company.accountNumber.trim().length > 0) || Boolean(activeBank?.accountNumber?.trim());
  const ifscValid = (typeof company.ifscCode === 'string' && company.ifscCode.trim().length > 0) || Boolean(activeBank?.ifscCode?.trim());

  return (
    nameValid &&
    gstinValid &&
    panValid &&
    addressValid &&
    stateCodeValid &&
    bankValid &&
    accountValid &&
    ifscValid
  );
}
