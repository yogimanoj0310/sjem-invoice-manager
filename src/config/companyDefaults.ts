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
  proprietor: 'M. S. Ramesh',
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

  // Configurable Invoice Settings
  invoicePrefix: DEFAULT_INVOICE_PREFIX,
  defaultDueDays: DEFAULT_DUE_DAYS,
  defaultGstRate: DEFAULT_GST_RATE,
  defaultHsnSac: DEFAULT_HSN_SAC,
  defaultPlaceOfSupply: DEFAULT_STATE,
  defaultPlaceOfSupplyCode: DEFAULT_STATE_CODE,
  termsAndConditions: DEFAULT_TERMS_AND_CONDITIONS,
  defaultNotes: DEFAULT_INVOICE_NOTES,
  invoiceFooter: DEFAULT_INVOICE_FOOTER,
};
