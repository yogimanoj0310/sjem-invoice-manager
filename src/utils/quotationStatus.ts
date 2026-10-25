import { Quotation, QuotationStatus } from '../types';

export function isQuotationConverted(quotation: Quotation): boolean {
  return quotation.status === 'CONVERTED' ||
    Boolean(quotation.convertedToInvoiceId || quotation.convertedInvoiceId);
}

export function canTransitionQuotationStatus(from: QuotationStatus, to: QuotationStatus): boolean {
  if (from === to) return true;
  if (from === 'DRAFT') return to === 'SENT' || to === 'EXPIRED';
  if (from === 'SENT') return to === 'ACCEPTED' || to === 'REJECTED' || to === 'EXPIRED';
  if (from === 'ACCEPTED') return to === 'EXPIRED';
  return false;
}

export function getQuotationStatusOptions(status: QuotationStatus): QuotationStatus[] {
  const statuses: QuotationStatus[] = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED'];
  return statuses.filter((candidate) => candidate === status || canTransitionQuotationStatus(status, candidate));
}
