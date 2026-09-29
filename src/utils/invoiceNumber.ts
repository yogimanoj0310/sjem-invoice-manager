import { DEFAULT_INVOICE_PREFIX } from '../constants/app';

export function generateInvoiceNumber(existingCount: number = 0, prefix: string = DEFAULT_INVOICE_PREFIX): string {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  
  let startYear = currentYear;
  let endYear = currentYear + 1;
  if (currentMonth < 4) {
    startYear = currentYear - 1;
    endYear = currentYear;
  }
  
  const fyString = `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
  const seq = String(existingCount + 1).padStart(3, '0');
  const safePrefix = (prefix || DEFAULT_INVOICE_PREFIX).trim();
  return `${safePrefix}/${fyString}/${seq}`;
}

