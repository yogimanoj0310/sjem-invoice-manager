import React, { useState, useEffect } from 'react';
import { Invoice, InvoicePaymentSummary, PaymentMethodType } from '../types';
import { PAYMENT_METHODS, validatePaymentEntry } from '../utils/paymentTracking';
import { formatCurrency } from '../utils/currency';
import { getTodayISO } from '../utils/date';
import { X, IndianRupee, CheckCircle2, AlertCircle, Calendar, CreditCard, FileText } from 'lucide-react';

interface PaymentEntryModalProps {
  isOpen: boolean;
  invoice: Invoice;
  summary: InvoicePaymentSummary;
  onClose: () => void;
  onSubmit: (data: {
    invoiceId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethodType;
    referenceNumber?: string;
    notes?: string;
  }) => Promise<void>;
}

export const PaymentEntryModal: React.FC<PaymentEntryModalProps> = ({
  isOpen,
  invoice,
  summary,
  onClose,
  onSubmit,
}) => {
  const [amount, setAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('UPI');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setAmount(summary.outstandingBalance > 0 ? String(summary.outstandingBalance) : '');
      setPaymentDate(getTodayISO());
      setPaymentMethod('UPI');
      setReferenceNumber('');
      setNotes('');
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, summary.outstandingBalance]);

  if (!isOpen) return null;

  const numericAmount = parseFloat(amount) || 0;
  const remainingAfterEntry = Math.max(0, Math.round((summary.outstandingBalance - numericAmount) * 100) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validatePaymentEntry({
      amount: numericAmount,
      outstandingBalance: summary.outstandingBalance,
      paymentDate,
      paymentMethod,
      invoiceStatus: invoice.status,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        invoiceId: invoice.id,
        amount: Math.round(numericAmount * 100) / 100,
        paymentDate,
        paymentMethod,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to record payment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="text-base font-bold text-slate-900">Record Customer Payment</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Invoice <span className="font-mono font-semibold text-slate-800">{invoice.invoiceNumber}</span> •{' '}
              {invoice.customer?.companyName || invoice.customer?.name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Balance Summary Banner */}
          <div className="grid grid-cols-3 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Invoice Total</span>
              <span className="font-mono font-bold text-slate-800 text-sm">{formatCurrency(invoice.grandTotal)}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Already Paid</span>
              <span className="font-mono font-bold text-emerald-700 text-sm">{formatCurrency(summary.totalPaid)}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Balance Due</span>
              <span className="font-mono font-extrabold text-blue-600 text-sm">{formatCurrency(summary.outstandingBalance)}</span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Amount Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">Payment Amount (₹) *</label>
              <button
                type="button"
                onClick={() => setAmount(String(summary.outstandingBalance))}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                Fill Full Balance ({formatCurrency(summary.outstandingBalance)})
              </button>
            </div>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={summary.outstandingBalance}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-9 pr-3 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>
            {numericAmount > 0 && numericAmount <= summary.outstandingBalance && (
              <p className="text-[11px] text-slate-500 mt-1">
                Remaining balance after this payment:{' '}
                <span className="font-mono font-bold text-slate-800">{formatCurrency(remainingAfterEntry)}</span>
              </p>
            )}
          </div>

          {/* Date & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Payment Date *</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Payment Method *</label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none cursor-pointer"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Reference / UTR / Cheque No */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Reference / UTR / Cheque Number <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <div className="relative">
              <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. UTR 412389012390 / Chq #004512"
                className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Payment Notes <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Advance received for Phase 2 site excavation"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-600 outline-none"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving...' : 'Save Payment & Generate Receipt'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
