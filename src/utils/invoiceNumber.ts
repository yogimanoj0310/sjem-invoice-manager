import { DEFAULT_INVOICE_PREFIX } from '../constants/app';

export function getFinancialYearString(date: Date | string = new Date()): string {
  let year: number;
  let month: number;

  if (typeof date === 'string') {
    const trimmed = date.trim();
    // Parse standard YYYY-MM-DD or ISO string without timezone-shift issues
    const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(trimmed);
    if (match) {
      year = parseInt(match[1], 10);
      month = parseInt(match[2], 10);
    } else {
      const parsed = new Date(trimmed);
      if (isNaN(parsed.getTime())) {
        const now = new Date();
        year = now.getFullYear();
        month = now.getMonth() + 1;
      } else {
        year = parsed.getFullYear();
        month = parsed.getMonth() + 1;
      }
    }
  } else if (date instanceof Date && !isNaN(date.getTime())) {
    year = date.getFullYear();
    month = date.getMonth() + 1;
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }

  // India Financial Year: April 1 to March 31.
  // Months 1..3 (Jan..Mar) belong to the FY starting in (year - 1).
  // Months 4..12 (Apr..Dec) belong to the FY starting in year.
  const startYear = month < 4 ? year - 1 : year;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

export function generateInvoiceNumber(
  existingCount: number = 0,
  prefix: string = DEFAULT_INVOICE_PREFIX,
  date: Date | string = new Date()
): string {
  const fyString = getFinancialYearString(date);
  const seq = String(existingCount + 1).padStart(3, '0');
  const safePrefix = (prefix || DEFAULT_INVOICE_PREFIX).trim();
  return `${safePrefix}/${fyString}/${seq}`;
}

