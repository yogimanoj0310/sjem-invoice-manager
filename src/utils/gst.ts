import { InvoiceItem } from '../types';
import { calculateItemGst, calculateInvoiceTotals as calcTotals } from './gstCalculator';
import { numberToWords } from './numberToWords';

export const MAX_LINE_ITEMS = 20;

export function validateGSTIN(gstin?: string | null): boolean {
  if (!gstin || !gstin.trim()) return true;
  const normalized = gstin.trim().toUpperCase();
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(normalized);
}

export function calculateLineItem(
  partial: Partial<InvoiceItem> & { id: string; description: string },
  isInterState: boolean
): InvoiceItem {
  const quantity = Number(partial.quantity) || 0;
  const rate = Number(partial.rate) || 0;
  const gstRate = typeof partial.gstRate === 'number' ? partial.gstRate : 18;
  const calc = calculateItemGst(quantity, rate, gstRate, isInterState);

  return {
    id: partial.id,
    serviceId: partial.serviceId,
    name: partial.name || partial.description || '',
    description: partial.description || '',
    productDescription: partial.productDescription ?? '',
    hsnSac: partial.hsnSac || '9973',
    quantity,
    unit: partial.unit || 'Hours',
    rate,
    gstRate,
    taxableAmount: calc.taxableAmount,
    cgstAmount: calc.cgstAmount,
    sgstAmount: calc.sgstAmount,
    igstAmount: calc.igstAmount,
    totalAmount: calc.totalAmount,
    vehicleNumber: partial.vehicleNumber,
    date: partial.date,
  };
}

export function calculateInvoiceTotals(items: InvoiceItem[], isInterState?: boolean) {
  const base = calcTotals(items);
  return {
    ...base,
    amountInWords: numberToWords(base.grandTotal),
    isInterState: Boolean(isInterState),
  };
}

