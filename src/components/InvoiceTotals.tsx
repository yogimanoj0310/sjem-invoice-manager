import React from 'react';
import { formatCurrency } from '../utils/currency';
import { numberToWords } from '../utils/numberToWords';

interface InvoiceTotalsProps {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  roundOff: number;
  grandTotal: number;
  isInterState: boolean;
}

export const InvoiceTotals: React.FC<InvoiceTotalsProps> = ({
  taxableAmount,
  cgstAmount,
  sgstAmount,
  igstAmount,
  totalGstAmount,
  roundOff,
  grandTotal,
  isInterState,
}) => {
  const words = numberToWords(grandTotal);

  return (
    <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
      <h3 className="text-sm font-bold text-neutral-800">Tax Summary & Invoice Total</h3>

      <div className="space-y-2 text-xs">
        <div className="flex justify-between text-neutral-600 pb-1 border-b border-neutral-100">
          <span>Total Taxable Amount</span>
          <span className="font-mono font-semibold text-neutral-900">{formatCurrency(taxableAmount)}</span>
        </div>

        {!isInterState ? (
          <>
            <div className="flex justify-between text-neutral-600">
              <span>Central GST (CGST)</span>
              <span className="font-mono font-semibold text-neutral-800">{formatCurrency(cgstAmount)}</span>
            </div>
            <div className="flex justify-between text-neutral-600 pb-1 border-b border-neutral-100">
              <span>State GST (SGST)</span>
              <span className="font-mono font-semibold text-neutral-800">{formatCurrency(sgstAmount)}</span>
            </div>
          </>
        ) : (
          <div className="flex justify-between text-neutral-600 pb-1 border-b border-neutral-100">
            <span>Integrated GST (IGST)</span>
            <span className="font-mono font-semibold text-neutral-800">{formatCurrency(igstAmount)}</span>
          </div>
        )}

        <div className="flex justify-between text-neutral-600">
          <span>Total GST Taxes</span>
          <span className="font-mono font-semibold text-amber-700">{formatCurrency(totalGstAmount)}</span>
        </div>

        {roundOff !== 0 && (
          <div className="flex justify-between text-neutral-500">
            <span>Round Off</span>
            <span className="font-mono">{roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}</span>
          </div>
        )}

        <div className="flex justify-between text-base font-extrabold text-neutral-900 pt-3 border-t-2 border-neutral-900">
          <span>Grand Total (INR)</span>
          <span className="font-mono text-amber-700">{formatCurrency(grandTotal)}</span>
        </div>
      </div>

      <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200/70 text-xs">
        <span className="text-neutral-500 block text-[11px] uppercase font-semibold">Amount in Words:</span>
        <span className="font-semibold text-neutral-800 italic">{words}</span>
      </div>
    </div>
  );
};
