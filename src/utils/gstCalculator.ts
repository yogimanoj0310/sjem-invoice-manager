import { InvoiceItem, GstCalculationResult } from '../types';

export function calculateItemGst(
  quantity: number,
  rate: number,
  gstRate: number,
  isInterState: boolean
): GstCalculationResult {
  const taxableAmount = Math.round(quantity * rate * 100) / 100;

  let cgstRate = 0;
  let cgstAmount = 0;
  let sgstRate = 0;
  let sgstAmount = 0;
  let igstRate = 0;
  let igstAmount = 0;

  if (isInterState) {
    igstRate = gstRate;
    igstAmount = Math.round(taxableAmount * (igstRate / 100) * 100) / 100;
  } else {
    cgstRate = gstRate / 2;
    sgstRate = gstRate / 2;
    cgstAmount = Math.round(taxableAmount * (cgstRate / 100) * 100) / 100;
    sgstAmount = Math.round(taxableAmount * (sgstRate / 100) * 100) / 100;
  }

  const totalGstAmount = Math.round((cgstAmount + sgstAmount + igstAmount) * 100) / 100;
  const totalAmount = Math.round((taxableAmount + totalGstAmount) * 100) / 100;

  return {
    taxableAmount,
    cgstRate,
    cgstAmount,
    sgstRate,
    sgstAmount,
    igstRate,
    igstAmount,
    totalGstAmount,
    totalAmount,
  };
}

export function calculateInvoiceTotals(items: InvoiceItem[]) {
  const taxableAmount = Math.round(items.reduce((acc, item) => acc + (item.taxableAmount || 0), 0) * 100) / 100;
  const cgstAmount = Math.round(items.reduce((acc, item) => acc + (item.cgstAmount || 0), 0) * 100) / 100;
  const sgstAmount = Math.round(items.reduce((acc, item) => acc + (item.sgstAmount || 0), 0) * 100) / 100;
  const igstAmount = Math.round(items.reduce((acc, item) => acc + (item.igstAmount || 0), 0) * 100) / 100;
  const totalGstAmount = Math.round((cgstAmount + sgstAmount + igstAmount) * 100) / 100;
  
  const rawGrandTotal = taxableAmount + totalGstAmount;
  const roundedGrandTotal = Math.round(rawGrandTotal);
  const roundOff = Math.round((roundedGrandTotal - rawGrandTotal) * 100) / 100;

  return {
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGstAmount,
    roundOff,
    grandTotal: roundedGrandTotal,
  };
}
