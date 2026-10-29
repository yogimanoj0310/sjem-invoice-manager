import React, { useState, useEffect } from 'react';
import { Invoice, Payment, PaymentMethod } from '../types';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { formatCurrency } from '../utils/currency';
import { getTodayDateString } from '../utils/date';
import { calculatePaymentSummary, validatePaymentInput } from '../utils/paymentTracking';
import { X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

interface PaymentEntryModalProps {
  isOpen: boolean;
  invoice: Invoice;
  existingPayments: Payment[];
  onClose: () => void;
  onSuccess?: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Other'];

export const PaymentEntryModal: React.FC<PaymentEntryModalProps> = ({
  isOpen,
  invoice,
  existingPayments,
  onClose,
  onSuccess,
}) => {
  const { recordPayment } = useBilling();
  const { showToast } = useToast();

  const summary = calculatePaymentSummary(invoice, existingPayments);
  const maxAllowed = summary.outstandingBalance;

  const [amount, setAmount] = useState<string>(maxAllowed > 0 ? String(maxAllowed) : '');
  const [paymentDate, setPaymentDate] = useState<string>(getTodayDateString());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAmount(maxAllowed > 0 ? String(maxAllowed) : '');
      setPaymentDate(getTodayDateString());
      setPaymentMethod('Bank Transfer');
      setReferenceNumber('');
      setNotes('');
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [isOpen, maxAllowed]);

  if (!isOpen) return null;

  const handleSetFullBalance = () => {
    setAmount(String(maxAllowed));
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const numericAmount = parseFloat(amount);
    const validation = validatePaymentInput({
      invoice,
      amount: numericAmount,
      paymentDate,
      paymentMethod,
      existingPayments,
      referenceNumber: referenceNumber.trim() || undefined,
    });

    if (!validation.isValid) {
      setErrorMessage(validation.error || 'Please correct the payment details.');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await recordPayment({
        invoiceId: invoice.id,
        amount: Math.round(numericAmount * 100) / 100,
        paymentDate,
        paymentMethod,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      showToast(`Payment of ${formatCurrency(numericAmount)} recorded successfully`, 'success');
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Failed to record payment:', err);
      setErrorMessage(err?.message || 'Failed to record payment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-neutral-200 overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
          <div>
            <h3 className="text-base font-bold text-neutral-900">Record Payment</h3>
            <p className="text-xs text-neutral-500">
              Invoice <span className="font-mono font-semibold text-neutral-700">{invoice.invoiceNumber}</span> • {invoice.customer?.companyName || invoice.customer?.name}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invoice Balance Summary Banner */}
        <div className="p-4 bg-amber-50/70 border-b border-amber-100/70 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="p-2 bg-white rounded-xl border border-amber-200/50">
            <span className="text-neutral-500 block text-[11px]">Total Invoiced</span>
            <span className="font-mono font-bold text-neutral-900">{formatCurrency(invoice.grandTotal)}</span>
          </div>
          <div className="p-2 bg-white rounded-xl border border-amber-200/50">
            <span className="text-neutral-500 block text-[11px]">Total Paid</span>
            <span className="font-mono font-bold text-emerald-700">{formatCurrency(summary.totalPaid)}</span>
          </div>
          <div className="p-2 bg-white rounded-xl border border-amber-200/50">
            <span className="text-neutral-500 block text-[11px]">Balance Due</span>
            <span className="font-mono font-bold text-amber-800">{formatCurrency(summary.outstandingBalance)}</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Payment Amount */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-neutral-700">
                Payment Amount (₹) <span className="text-rose-500">*</span>
              </label>
              {maxAllowed > 0 && (
                <button
                  type="button"
                  onClick={handleSetFullBalance}
                  className="text-[11px] font-semibold text-amber-600 hover:text-amber-700 underline cursor-pointer"
                >
                  Pay Full Balance ({formatCurrency(maxAllowed)})
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-neutral-400 text-xs">
                ₹
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={maxAllowed}
                required
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-2.5 text-xs font-mono font-semibold border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>
            <p className="text-[11px] text-neutral-500 mt-1">
              Maximum allowed for this invoice: <span className="font-mono font-semibold">{formatCurrency(maxAllowed)}</span>
            </p>
          </div>

          {/* Payment Date & Method Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
                Payment Method <span className="text-rose-500">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reference / Transaction Number */}
          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
              Reference / Transaction No. (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. UTR / UPI Ref / Cheque No. / IMPS"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1.5">
              Notes / Remarks (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Received via NEFT from HDFC A/C, project Phase 1"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none resize-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-neutral-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || maxAllowed <= 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-neutral-300 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Recording...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Payment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
