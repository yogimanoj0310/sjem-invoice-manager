/**
 * Centralized Application Constants for SAI JYOTHI EARTH MOVERS (SJEM)
 * 
 * Classification: Fixed Application Constants & System Defaults
 * These represent the fixed business identity and deterministic baseline
 * values for the SJEM single-company GST billing application.
 */

export const APP_NAME = 'SAI JYOTHI EARTH MOVERS (SJEM) - GST Billing';
export const APP_SHORT_NAME = 'SJEM';
export const COMPANY_BRAND_NAME = 'SAI JYOTHI';
export const COMPANY_SUB_BRAND = 'EARTH MOVERS (SJEM)';
export const COMPANY_FULL_NAME = 'SAI JYOTHI EARTH MOVERS (SJEM)';
export const APP_TAGLINE = 'Heavy Earth Moving Machinery Rentals & Civil Excavation Contractors';

// Currency
export const DEFAULT_CURRENCY = 'INR';
export const DEFAULT_CURRENCY_SYMBOL = '₹';

// Tax & Machinery Service Defaults (SAC 9973 - Heavy Machinery Rental)
export const DEFAULT_HSN_SAC = '9973';
export const DEFAULT_GST_RATE = 18; // 18% (9% CGST + 9% SGST intra-state, 18% IGST inter-state)
export const DEFAULT_INVOICE_PREFIX = 'SJEM';
export const DEFAULT_DUE_DAYS = 15;

// Default Geographic Jurisdiction
export const DEFAULT_STATE = 'Karnataka';
export const DEFAULT_STATE_CODE = '29';
export const DEFAULT_CITY = 'Bengaluru';
export const DEFAULT_PINCODE = '560092';

// Default Terms and Conditions printed on Invoices
export const DEFAULT_TERMS_AND_CONDITIONS = [
  '1. Payment is strictly due upon receipt or within agreed credit terms.',
  '2. Diesel / fuel & operator accommodations as per agreed contract terms.',
  '3. Working hours calculated based on hour-meter reading or certified shift log book.',
  '4. Subject to Bengaluru jurisdiction only.',
].join('\n');

export const DEFAULT_INVOICE_TERMS = DEFAULT_TERMS_AND_CONDITIONS;

export const DEFAULT_QUOTATION_TERMS = [
  '1. Quotation valid for 30 days from the date of issue.',
  '2. Rates quoted are exclusive of GST (applicable GST extra as per prevailing rates).',
  '3. Machinery deployment subject to site readiness and advance confirmation.',
  '4. Mobilization and demobilization charges extra as agreed.',
  '5. Subject to Bengaluru jurisdiction only.',
].join('\n');

export const DEFAULT_INVOICE_NOTES = 'Thank you for your business with SAI JYOTHI EARTH MOVERS.';

export const DEFAULT_INVOICE_FOOTER = 'This is a computer generated tax invoice and does not require a physical signature.';
