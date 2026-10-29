import { CompanyDetails, Customer, InvoiceItem, NewQuotationData } from '../types';

type RuleMap = Record<string, unknown>;

export const ALLOWED_COMPANY_SNAPSHOT_KEYS: Array<keyof CompanyDetails> = [
  'name', 'tagline', 'proprietor', 'gstin', 'pan', 'phone', 'alternatePhone',
  'email', 'address', 'city', 'state', 'stateCode', 'pincode', 'bankName',
  'accountNumber', 'ifscCode', 'branch', 'upiId', 'invoicePrefix', 'quotationPrefix',
  'defaultDueDays', 'defaultGstRate', 'defaultHsnSac', 'defaultPlaceOfSupply',
  'defaultPlaceOfSupplyCode', 'termsAndConditions', 'defaultNotes', 'invoiceFooter',
];

export function filterCompanySnapshot(company: Partial<CompanyDetails> | undefined | null): CompanyDetails {
  const result: Record<string, unknown> = {};
  if (!company || typeof company !== 'object') return result as unknown as CompanyDetails;
  const companyMap = company as Record<string, unknown>;
  for (const key of ALLOWED_COMPANY_SNAPSHOT_KEYS) {
    if (Object.prototype.hasOwnProperty.call(company, key) && companyMap[key] !== undefined) {
      result[key] = companyMap[key];
    }
  }
  return result as unknown as CompanyDetails;
}

export const ALLOWED_CUSTOMER_KEYS: Array<keyof Customer> = [
  'id', 'userId', 'name', 'companyName', 'gstin', 'pan', 'address', 'city',
  'state', 'stateCode', 'pincode', 'phone', 'email', 'createdAt',
];

export function filterQuotationCustomer(customer: Partial<Customer> | undefined | null): Customer {
  const result: Record<string, unknown> = {};
  if (!customer || typeof customer !== 'object') return result as unknown as Customer;
  const custMap = customer as Record<string, unknown>;
  for (const key of ALLOWED_CUSTOMER_KEYS) {
    if (Object.prototype.hasOwnProperty.call(customer, key) && custMap[key] !== undefined) {
      result[key] = custMap[key];
    }
  }
  return result as unknown as Customer;
}

export const ALLOWED_ITEM_KEYS: Array<keyof InvoiceItem> = [
  'id', 'serviceId', 'name', 'description', 'productDescription', 'hsnSac', 'quantity', 'unit', 'rate',
  'taxableAmount', 'gstRate', 'cgstAmount', 'sgstAmount', 'igstAmount',
  'totalAmount', 'vehicleNumber', 'date',
];

export function filterQuotationItem(item: Partial<InvoiceItem> | undefined | null): InvoiceItem {
  const result: Record<string, unknown> = {};
  if (!item || typeof item !== 'object') return result as unknown as InvoiceItem;
  const itemMap = item as Record<string, unknown>;
  for (const key of ALLOWED_ITEM_KEYS) {
    if (Object.prototype.hasOwnProperty.call(item, key) && itemMap[key] !== undefined) {
      result[key] = itemMap[key];
    }
  }
  return result as unknown as InvoiceItem;
}

const quotationFields = [
  'id', 'companyId', 'userId', 'createdBy', 'updatedBy', 'quotationNumber', 'quotationDate',
  'validUntil', 'customerId', 'customer', 'companySnapshot', 'placeOfSupply',
  'placeOfSupplyCode', 'siteLocation', 'workOrderNumber', 'vehicleNumber', 'items',
  'subtotal', 'totalTaxableAmount', 'cgst', 'sgst', 'igst', 'totalGst', 'roundOff',
  'grandTotal', 'amountInWords', 'notes', 'termsAndConditions', 'status', 'createdAt',
  'updatedAt', 'convertedToInvoiceId', 'convertedToInvoiceNumber', 'convertedAt',
];

const requiredQuotationFields = [
  'id', 'userId', 'createdBy', 'updatedBy', 'quotationNumber', 'quotationDate',
  'validUntil', 'customerId', 'customer', 'companySnapshot', 'placeOfSupply',
  'placeOfSupplyCode', 'items', 'subtotal', 'totalTaxableAmount', 'cgst', 'sgst',
  'igst', 'totalGst', 'roundOff', 'grandTotal', 'amountInWords', 'status', 'createdAt',
  'updatedAt',
];

const customerFields = [
  'id', 'userId', 'name', 'companyName', 'gstin', 'pan', 'address', 'city', 'state',
  'stateCode', 'pincode', 'phone', 'email', 'createdAt',
];
const requiredCustomerFields = ['id', 'name', 'address', 'city', 'stateCode', 'phone'];

const companyFields = [
  'name', 'tagline', 'proprietor', 'gstin', 'pan', 'phone', 'alternatePhone', 'email',
  'address', 'city', 'state', 'stateCode', 'pincode', 'bankName', 'accountNumber',
  'ifscCode', 'branch', 'upiId', 'invoicePrefix', 'quotationPrefix', 'defaultDueDays', 'defaultGstRate',
  'defaultHsnSac', 'defaultPlaceOfSupply', 'defaultPlaceOfSupplyCode',
  'termsAndConditions', 'defaultNotes', 'invoiceFooter',
];
const requiredCompanyFields = [
  'name', 'city', 'stateCode', 'phone', 'bankName', 'accountNumber', 'ifscCode',
];

const itemFields = [
  'id', 'serviceId', 'name', 'description', 'productDescription', 'hsnSac', 'quantity', 'unit', 'rate', 'taxableAmount',
  'gstRate', 'cgstAmount', 'sgstAmount', 'igstAmount', 'totalAmount', 'vehicleNumber', 'date',
];
const requiredItemFields = [
  'id', 'description', 'quantity', 'rate', 'totalAmount',
];

function isMap(value: unknown): value is RuleMap {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function stringLength(value: string): number {
  return Array.from(value).length;
}

function validateKeys(
  value: RuleMap,
  path: string,
  allowed: string[],
  required: string[],
  failures: string[],
): void {
  const keys = Object.keys(value);
  const unexpected = keys.filter((key) => !allowed.includes(key));
  const missing = required.filter((key) => !Object.prototype.hasOwnProperty.call(value, key));
  if (unexpected.length > 0) failures.push(`${path} contains unsupported field(s): ${unexpected.join(', ')}`);
  if (missing.length > 0) failures.push(`${path} is missing required field(s): ${missing.join(', ')}`);
}

function boundedText(value: unknown, path: string, maxLength: number, failures: string[]): void {
  if (typeof value !== 'string' || stringLength(value) === 0 || stringLength(value) > maxLength) {
    failures.push(`${path} must be a non-empty string of at most ${maxLength} characters`);
  }
}

function text(value: unknown, path: string, maxLength: number, failures: string[]): void {
  if (typeof value !== 'string' || stringLength(value) > maxLength) {
    failures.push(`${path} must be a string of at most ${maxLength} characters`);
  }
}

function numberRange(value: unknown, path: string, min: number, max: number, failures: string[]): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    failures.push(`${path} must be a number between ${min} and ${max}`);
  }
}

function positiveNumberMax(value: unknown, path: string, max: number, failures: string[]): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > max) {
    failures.push(`${path} must be greater than 0 and at most ${max}`);
  }
}

function optionalText(data: RuleMap, field: string, path: string, maxLength: number, failures: string[]): void {
  if (!(field in data) || data[field] === null) return;
  if (typeof data[field] !== 'string' || stringLength(data[field]) > maxLength) {
    failures.push(`${path}.${field} must be null or a string of at most ${maxLength} characters`);
  }
}

function optionalNumber(data: RuleMap, field: string, path: string, min: number, max: number, failures: string[]): void {
  if (!(field in data) || data[field] === null) return;
  const value = data[field];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    failures.push(`${path}.${field} must be null or a number between ${min} and ${max}`);
  }
}

function validateCustomer(value: unknown, failures: string[]): void {
  if (!isMap(value)) {
    failures.push('customer must be a map');
    return;
  }
  const path = 'customer';
  validateKeys(value, path, customerFields, requiredCustomerFields, failures);
  boundedText(value.id, `${path}.id`, 128, failures);
  boundedText(value.name, `${path}.name`, 200, failures);
  boundedText(value.address, `${path}.address`, 1000, failures);
  boundedText(value.city, `${path}.city`, 200, failures);
  boundedText(value.state, `${path}.state`, 200, failures);
  boundedText(value.stateCode, `${path}.stateCode`, 20, failures);
  text(value.phone, `${path}.phone`, 64, failures);
  optionalText(value, 'userId', path, 128, failures);
  optionalText(value, 'companyName', path, 200, failures);
  optionalText(value, 'gstin', path, 32, failures);
  optionalText(value, 'pan', path, 32, failures);
  optionalText(value, 'pincode', path, 24, failures);
  optionalText(value, 'email', path, 254, failures);
  optionalText(value, 'createdAt', path, 64, failures);
}

function validateCompanySnapshot(value: unknown, failures: string[]): void {
  if (!isMap(value)) {
    failures.push('companySnapshot must be a map');
    return;
  }
  const path = 'companySnapshot';
  validateKeys(value, path, companyFields, requiredCompanyFields, failures);
  boundedText(value.name, `${path}.name`, 200, failures);
  text(value.tagline, `${path}.tagline`, 500, failures);
  text(value.proprietor, `${path}.proprietor`, 200, failures);
  text(value.gstin, `${path}.gstin`, 32, failures);
  text(value.pan, `${path}.pan`, 32, failures);
  text(value.phone, `${path}.phone`, 64, failures);
  text(value.email, `${path}.email`, 254, failures);
  text(value.address, `${path}.address`, 1000, failures);
  boundedText(value.city, `${path}.city`, 200, failures);
  boundedText(value.state, `${path}.state`, 200, failures);
  boundedText(value.stateCode, `${path}.stateCode`, 20, failures);
  text(value.pincode, `${path}.pincode`, 24, failures);
  text(value.bankName, `${path}.bankName`, 200, failures);
  text(value.accountNumber, `${path}.accountNumber`, 64, failures);
  text(value.ifscCode, `${path}.ifscCode`, 32, failures);
  text(value.branch, `${path}.branch`, 300, failures);
  optionalText(value, 'alternatePhone', path, 64, failures);
  optionalText(value, 'upiId', path, 128, failures);
  optionalText(value, 'invoicePrefix', path, 64, failures);
  optionalText(value, 'quotationPrefix', path, 64, failures);
  optionalNumber(value, 'defaultDueDays', path, 0, 365, failures);
  optionalNumber(value, 'defaultGstRate', path, 0, 100, failures);
  optionalText(value, 'defaultHsnSac', path, 32, failures);
  optionalText(value, 'defaultPlaceOfSupply', path, 200, failures);
  optionalText(value, 'defaultPlaceOfSupplyCode', path, 20, failures);
  optionalText(value, 'termsAndConditions', path, 4000, failures);
  optionalText(value, 'defaultNotes', path, 2000, failures);
  optionalText(value, 'invoiceFooter', path, 1000, failures);
}

function validateItem(value: unknown, index: number, failures: string[]): void {
  const path = `items[${index}]`;
  if (!isMap(value)) {
    failures.push(`${path} must be a map`);
    return;
  }
  validateKeys(value, path, itemFields, requiredItemFields, failures);
  boundedText(value.id, `${path}.id`, 128, failures);
  text(value.description, `${path}.description`, 1000, failures);
  boundedText(value.hsnSac, `${path}.hsnSac`, 32, failures);
  positiveNumberMax(value.quantity, `${path}.quantity`, 1000000000, failures);
  boundedText(value.unit, `${path}.unit`, 32, failures);
  numberRange(value.rate, `${path}.rate`, 0, 1000000000, failures);
  numberRange(value.taxableAmount, `${path}.taxableAmount`, 0, 1000000000000, failures);
  numberRange(value.gstRate, `${path}.gstRate`, 0, 100, failures);
  numberRange(value.cgstAmount, `${path}.cgstAmount`, 0, 1000000000000, failures);
  numberRange(value.sgstAmount, `${path}.sgstAmount`, 0, 1000000000000, failures);
  numberRange(value.igstAmount, `${path}.igstAmount`, 0, 1000000000000, failures);
  numberRange(value.totalAmount, `${path}.totalAmount`, 0, 1000000000000, failures);
  optionalText(value, 'serviceId', path, 128, failures);
  optionalText(value, 'name', path, 500, failures);
  optionalText(value, 'productDescription', path, 2000, failures);
  optionalText(value, 'vehicleNumber', path, 64, failures);
  optionalText(value, 'date', path, 32, failures);
}

function validateQuotationDocument(value: unknown, failures: string[]): void {
  if (!isMap(value)) {
    failures.push('request.resource.data must be a map');
    return;
  }
  validateKeys(value, 'quotation', quotationFields, requiredQuotationFields, failures);
  boundedText(value.id, 'id', 128, failures);
  boundedText(value.userId, 'userId', 128, failures);
  boundedText(value.createdBy, 'createdBy', 128, failures);
  boundedText(value.updatedBy, 'updatedBy', 128, failures);
  boundedText(value.quotationNumber, 'quotationNumber', 64, failures);
  if (typeof value.quotationDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.quotationDate)) {
    failures.push('quotationDate must match YYYY-MM-DD');
  }
  if (typeof value.validUntil !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.validUntil)) {
    failures.push('validUntil must match YYYY-MM-DD');
  }
  boundedText(value.customerId, 'customerId', 128, failures);
  validateCustomer(value.customer, failures);
  validateCompanySnapshot(value.companySnapshot, failures);
  boundedText(value.placeOfSupply, 'placeOfSupply', 200, failures);
  boundedText(value.placeOfSupplyCode, 'placeOfSupplyCode', 20, failures);

  if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > 20) {
    failures.push('items must be a list containing between 1 and 20 items');
  } else {
    value.items.forEach((item, index) => validateItem(item, index, failures));
  }

  numberRange(value.subtotal, 'subtotal', 0, 1000000000000, failures);
  numberRange(value.totalTaxableAmount, 'totalTaxableAmount', 0, 1000000000000, failures);
  numberRange(value.cgst, 'cgst', 0, 1000000000000, failures);
  numberRange(value.sgst, 'sgst', 0, 1000000000000, failures);
  numberRange(value.igst, 'igst', 0, 1000000000000, failures);
  numberRange(value.totalGst, 'totalGst', 0, 1000000000000, failures);
  numberRange(value.roundOff, 'roundOff', -1, 1, failures);
  numberRange(value.grandTotal, 'grandTotal', 0, 1000000000000, failures);
  boundedText(value.amountInWords, 'amountInWords', 1000, failures);
  if (!['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED'].includes(String(value.status))) {
    failures.push('status must be one of DRAFT, SENT, ACCEPTED, REJECTED, EXPIRED, CONVERTED');
  }
  for (const field of ['createdAt', 'updatedAt']) {
    if (typeof value[field] !== 'string' || stringLength(value[field]) < 20 || stringLength(value[field]) > 64) {
      failures.push(`${field} must be a string between 20 and 64 characters`);
    }
  }
  optionalText(value, 'companyId', 'quotation', 64, failures);
  optionalText(value, 'siteLocation', 'quotation', 500, failures);
  optionalText(value, 'workOrderNumber', 'quotation', 128, failures);
  optionalText(value, 'vehicleNumber', 'quotation', 64, failures);
  optionalText(value, 'notes', 'quotation', 2000, failures);
  optionalText(value, 'termsAndConditions', 'quotation', 4000, failures);
  optionalText(value, 'convertedToInvoiceId', 'quotation', 128, failures);
  optionalText(value, 'convertedToInvoiceNumber', 'quotation', 64, failures);
  optionalText(value, 'convertedAt', 'quotation', 64, failures);

  if (value.status === 'CONVERTED') {
    for (const field of ['convertedToInvoiceId', 'convertedToInvoiceNumber', 'convertedAt']) {
      if (typeof value[field] !== 'string') failures.push(`status CONVERTED requires ${field} to be a string`);
    }
  } else {
    for (const field of ['convertedToInvoiceId', 'convertedToInvoiceNumber', 'convertedAt']) {
      if (field in value && value[field] !== null) {
        failures.push(`${field} must be absent or null unless status is CONVERTED`);
      }
    }
  }
}

export function validateQuotationCreatePayload(
  value: unknown,
  documentId: string,
  authenticatedUid: string | null,
): string[] {
  const failures: string[] = [];
  if (!authenticatedUid) failures.push('request.auth must be authenticated');

  if (isMap(value)) {
    if (authenticatedUid && value.userId !== authenticatedUid) failures.push('userId must match request.auth.uid');
    if (value.id !== documentId) failures.push('id must match the quotations document ID');
    if (authenticatedUid && value.createdBy !== authenticatedUid) failures.push('createdBy must match request.auth.uid');
    if (authenticatedUid && value.updatedBy !== authenticatedUid) failures.push('updatedBy must match request.auth.uid');
    if (value.status !== 'DRAFT') failures.push('create requires status DRAFT');
  }

  validateQuotationDocument(value, failures);
  return failures;
}

export function getQuotationFormRequiredFieldFailures(data: NewQuotationData): string[] {
  const failures: string[] = [];
  const customer = data.customer as unknown as RuleMap;
  const company = data.companySnapshot as unknown as RuleMap;

  const requiredString = (
    label: string,
    value: unknown,
    maxLength: number,
    mustBeNonEmpty: boolean,
  ) => {
    if (typeof value !== 'string' || stringLength(value) > maxLength || (mustBeNonEmpty && stringLength(value) === 0)) {
      failures.push(`${label} ${mustBeNonEmpty ? 'is required' : 'must be text'} (maximum ${maxLength} characters)`);
    }
  };

  requiredString('Customer ID', customer.id, 128, true);
  requiredString('Customer name', customer.name, 200, true);
  requiredString('Customer address', customer.address, 1000, true);
  requiredString('Customer city', customer.city, 200, true);
  requiredString('Customer state', customer.state, 200, true);
  requiredString('Customer state code', customer.stateCode, 20, true);
  requiredString('Customer phone', customer.phone, 64, false);

  for (const [field, maxLength] of [
    ['name', 200], ['tagline', 500], ['proprietor', 200], ['gstin', 32], ['pan', 32],
    ['phone', 64], ['email', 254], ['address', 1000], ['city', 200], ['state', 200],
    ['stateCode', 20], ['pincode', 24], ['bankName', 200], ['accountNumber', 64],
    ['ifscCode', 32], ['branch', 300],
  ] as Array<[string, number]>) {
    requiredString(
      `Company ${field}`,
      company[field],
      maxLength,
      ['name', 'city', 'state', 'stateCode'].includes(field),
    );
  }

  requiredString('Quotation number', data.quotationNumber, 64, true);
  requiredString('Customer reference', data.customerId, 128, true);
  requiredString('Place of supply', data.placeOfSupply, 200, true);
  requiredString('Place of supply code', data.placeOfSupplyCode, 20, true);
  requiredString('Amount in words', data.amountInWords, 1000, true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.quotationDate)) failures.push('Quotation date must use YYYY-MM-DD');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.validUntil)) failures.push('Valid-until date must use YYYY-MM-DD');

  if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 20) {
    failures.push('Add between 1 and 20 quotation items');
  } else {
    data.items.forEach((item, index) => {
      requiredString(`Item ${index + 1} ID`, item.id, 128, true);
      requiredString(`Item ${index + 1} description`, item.description, 1000, false);
      if (typeof item.hsnSac !== 'string' || stringLength(item.hsnSac) === 0 || stringLength(item.hsnSac) > 32) {
        failures.push(`Item ${index + 1}: HSN/SAC is required (maximum 32 characters)`);
      }
      if (!Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > 1000000000) {
        failures.push(`Item ${index + 1}: quantity must be greater than 0`);
      }
      if (typeof item.unit !== 'string' || stringLength(item.unit) === 0 || stringLength(item.unit) > 32) {
        failures.push(`Item ${index + 1}: unit is required (maximum 32 characters)`);
      }
      for (const [field, value, min, max] of [
        ['rate', item.rate, 0, 1000000000],
        ['taxable amount', item.taxableAmount, 0, 1000000000000],
        ['GST rate', item.gstRate, 0, 100],
        ['CGST amount', item.cgstAmount, 0, 1000000000000],
        ['SGST amount', item.sgstAmount, 0, 1000000000000],
        ['IGST amount', item.igstAmount, 0, 1000000000000],
        ['total amount', item.totalAmount, 0, 1000000000000],
      ] as Array<[string, number, number, number]>) {
        if (!Number.isFinite(value) || value < min || value > max) {
          failures.push(`Item ${index + 1}: ${field} is outside the allowed range`);
        }
      }
    });
  }

  return failures;
}

export class QuotationRuleValidationError extends Error {
  constructor(readonly failures: string[]) {
    const visibleFailures = failures.slice(0, 3).join('; ');
    const remainingCount = failures.length - 3;
    super(`Quotation was not saved. ${visibleFailures}${remainingCount > 0 ? `; and ${remainingCount} more issue(s)` : ''}`);
    this.name = 'QuotationRuleValidationError';
  }
}