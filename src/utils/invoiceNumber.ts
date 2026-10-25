import { DEFAULT_INVOICE_PREFIX } from '../constants/app';

export function getFinancialYearString(date: Date = new Date()): string {
  const currentYear = date.getFullYear();
  const currentMonth = date.getMonth() + 1;
  const startYear = currentMonth < 4 ? currentYear - 1 : currentYear;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

export function generateInvoiceNumber(existingCount: number = 0, prefix: string = DEFAULT_INVOICE_PREFIX): string {
  const fyString = getFinancialYearString();
  const seq = String(existingCount + 1).padStart(3, '0');
  const safePrefix = (prefix || DEFAULT_INVOICE_PREFIX).trim();
  return `${safePrefix}/${fyString}/${seq}`;
}

