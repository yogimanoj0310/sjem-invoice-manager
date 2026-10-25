import { DEFAULT_INVOICE_PREFIX } from '../constants/app';
import { getFinancialYearString } from './invoiceNumber';

export function generateQuotationNumber(
  existingNumbers: string[] = [],
  prefix: string = DEFAULT_INVOICE_PREFIX,
  date: Date = new Date()
): string {
  const safePrefix = (prefix || DEFAULT_INVOICE_PREFIX).trim();
  const financialYear = getFinancialYearString(date);
  const numberPrefix = `${safePrefix}/QTN/${financialYear}/`;
  const highestSequence = existingNumbers.reduce((highest, quotationNumber) => {
    if (!quotationNumber.startsWith(numberPrefix)) return highest;
    const sequence = quotationNumber.slice(numberPrefix.length);
    if (!/^\d+$/.test(sequence)) return highest;
    return Math.max(highest, Number(sequence));
  }, 0);
  return `${numberPrefix}${String(highestSequence + 1).padStart(3, '0')}`;
}