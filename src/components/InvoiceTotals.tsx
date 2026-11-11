import React from 'react';
import { formatCurrency } from '../utils/currency';
import { Calculator } from 'lucide-react';

interface InvoiceTotalsProps {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  roundOff: number;
  grandTotal: number;
  amountInWords: string;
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
  amountInWords,
  isInterState,
}) => {
  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
        <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
          <Calculator className="w-4 h-4" />
        </div>
        <h3 className="text-sm font-bold text-slate-900">Tax & Summary Breakdown</h3>
      </div>

      <div className="space-y-2.5 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>Taxable Amount (Before Tax)</span>
          <span className="font-semibold text-slate-900 font-mono">{formatCurrency(taxableAmount)}</span>
        </div>

        {!isInterState ? (
          <>
            <div className="flex justify-between text-slate-600">
              <span>CGST (Intra-State Central Tax)</span>
              <span className="font-medium text-slate-800 font-mono">{formatCurrency(cgstAmount)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>SGST (Intra-State State Tax)</span>
              <span className="font-medium text-slate-800 font-mono">{formatCurrency(sgstAmount)}</span>
            </div>
          </>
        ) : (
          <div className="flex justify-between text-slate-600">
            <span>IGST (Inter-State Integrated Tax)</span>
            <span className="font-medium text-slate-800 font-mono">{formatCurrency(igstAmount)}</span>
          </div>
        )}

        <div className="flex justify-between text-slate-600 pt-1.5 border-t border-dashed border-slate-200">
          <span className="font-medium">Total GST Tax</span>
          <span className="font-semibold text-slate-900 font-mono">{formatCurrency(totalGstAmount)}</span>
        </div>

        <div className="flex justify-between text-slate-500">
          <span>Round Off</span>
          <span className="font-mono">
            {roundOff >= 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}
          </span>
        </div>

        <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
          <span className="text-sm font-bold text-slate-900">Grand Total</span>
          <span className="text-2xl font-extrabold text-blue-600 font-mono">
            {formatCurrency(grandTotal)}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-[11px] text-blue-950">
          <span className="font-bold uppercase tracking-wider text-[10px] text-blue-700 block mb-0.5">
            Amount in Words:
          </span>
          <span className="font-semibold italic">{amountInWords}</span>
        </div>
      </div>
    </div>
  );
};
