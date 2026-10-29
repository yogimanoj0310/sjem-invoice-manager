import React, { useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { InvoicePreview } from '../components/InvoicePreview';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge } from '../components/ui/StatusBadge';
import { PaymentEntryModal } from '../components/PaymentEntryModal';
import { PaymentReceiptModal } from '../components/PaymentReceiptModal';
import { WhatsAppShareModal } from '../components/WhatsAppShareModal';
import { Payment } from '../types';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { formatReceiptNumber } from '../utils/paymentTracking';
import { appRoutes } from '../utils/routes';
import { 
  ArrowLeft, 
  Trash2, 
  Printer, 
  Pencil, 
  PlusCircle, 
  Share2, 
  Bell, 
  Receipt, 
  Ban,
  Calendar,
  IndianRupee,
  AlertCircle
} from 'lucide-react';

interface InvoiceDetailPageProps {
  invoiceId: string;
  onNavigate: (path: string) => void;
}

export const InvoiceDetailPage: React.FC<InvoiceDetailPageProps> = ({ invoiceId, onNavigate }) => {
  const { 
    getInvoiceById, 
    getCustomerById, 
    companyDetails, 
    updateInvoice, 
    deleteInvoice,
    getInvoicePaymentSummary,
    getPaymentsForInvoice,
    voidPayment,
  } = useBilling();
  const { showToast } = useToast();

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPaidEditConfirm, setShowPaidEditConfirm] = useState(false);

  // Payment & Sharing Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsAppMode, setWhatsAppMode] = useState<'share_invoice' | 'payment_reminder'>('share_invoice');

  // Voiding state
  const [voidTargetPayment, setVoidTargetPayment] = useState<Payment | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const invoice = getInvoiceById(invoiceId);

  if (!invoice) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Invoice not found.</p>
        <button
          onClick={() => onNavigate(appRoutes.invoices)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Invoices
        </button>
      </div>
    );
  }

  const paymentSummary = getInvoicePaymentSummary(invoice.id);
  const invoicePayments = getPaymentsForInvoice(invoice.id);

  const handleDelete = async () => {
    await deleteInvoice(invoice.id);
    showToast('Invoice deleted', 'success');
    onNavigate(appRoutes.invoices);
  };

  const handleEdit = () => {
    if (paymentSummary.paymentStatus === 'paid') {
      setShowPaidEditConfirm(true);
      return;
    }
    onNavigate(appRoutes.editInvoice(invoice.id));
  };

  const handleOpenVoidModal = (payment: Payment) => {
    setVoidTargetPayment(payment);
    setVoidReason('');
  };

  const handleConfirmVoid = async () => {
    if (!voidTargetPayment) return;
    if (!voidReason.trim()) {
      showToast('Please provide a reason for voiding this payment record', 'error');
      return;
    }

    setIsVoiding(true);
    try {
      await voidPayment(voidTargetPayment.id, voidReason.trim());
      showToast('Payment voided and audit trail recorded', 'success');
      setVoidTargetPayment(null);
      setVoidReason('');
    } catch (err: any) {
      console.error('Error voiding payment:', err);
      showToast(err?.message || 'Failed to void payment', 'error');
    } finally {
      setIsVoiding(false);
    }
  };

  // Resolve customer: prefer embedded invoice.customer, fall back to BillingContext's customer lookup
  const resolvedCustomer = invoice.customer || (invoice.customerId ? getCustomerById(invoice.customerId) : undefined);

  if (!resolvedCustomer) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Customer data for this invoice is not available.</p>
        <p className="text-xs text-neutral-500">This invoice references a customer that could not be found in your Customers list.</p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => onNavigate(appRoutes.customers)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            Open Customers
          </button>
          <button
            onClick={() => onNavigate(appRoutes.invoices)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-100 text-neutral-800 text-xs font-bold rounded-xl cursor-pointer"
          >
            Back to Invoices
          </button>
        </div>
      </div>
    );
  }

  const resolvedInvoice = invoice.customer ? invoice : { ...invoice, customer: resolvedCustomer };

  const handlePrint = () => {
    try {
      console.log('[PRINT DEBUG] start', { invoiceId: resolvedInvoice.id, invoiceNumber: resolvedInvoice.invoiceNumber });

      const findPrintable = () => document.getElementById(`invoice-a4-${resolvedInvoice.id}`) || document.querySelector('[id^="invoice-a4-"]');

      let invoiceEl = findPrintable();
      if (!invoiceEl) {
        console.log('[PRINT DEBUG] invoice element not found, observing DOM for it');
        const observer = new MutationObserver((_, obs) => {
          invoiceEl = findPrintable();
          if (invoiceEl) {
            obs.disconnect();
            proceedPrint(invoiceEl as HTMLElement);
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });

        setTimeout(() => {
          if (!findPrintable()) {
            observer.disconnect();
            alert('Printable invoice not available. Please wait for the invoice to finish loading or refresh the page.');
          }
        }, 5000);
      } else {
        proceedPrint(invoiceEl as HTMLElement);
      }

      function proceedPrint(el: HTMLElement) {
        try {
          const printWindow = window.open('', '_blank');
          if (!printWindow) {
            console.warn('[PRINT DEBUG] popup blocked — falling back to in-place print');
            window.print();
            return;
          }

          const doc = printWindow.document;
          const styleNodes = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')) as Element[];
          const stylesHtml = styleNodes.map((n) => n.outerHTML).join('\n');

          const outer = el.outerHTML;
          const sanitizedOuter = outer.replace(/<!--.*?-->/gs, '');

          const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${resolvedInvoice.invoiceNumber}</title>${stylesHtml}</head><body>${sanitizedOuter}</body></html>`;

          doc.open();
          doc.write(html);
          doc.close();

          console.log('[PRINT DEBUG] new document body length', doc.body?.innerHTML?.length || 0);

          setTimeout(() => {
            try {
              printWindow.focus();
              printWindow.print();
              console.log('[PRINT DEBUG] print triggered');
            } catch (err) {
              console.error('[PRINT DEBUG] print failed', err);
              alert('Failed to open print dialog — please try again or use browser Print (Ctrl/Cmd+P).');
            }
          }, 250);
        } catch (err: any) {
          console.error('[PRINT DEBUG] error', err);
          alert('Unable to open printable invoice: ' + (err?.message || String(err)));
        }
      }
    } catch (err: any) {
      console.error('[PRINT DEBUG] error', err);
      alert('Unable to open printable invoice: ' + (err?.message || String(err)));
    }
  };

  const handleOpenShareInvoice = () => {
    setWhatsAppMode('share_invoice');
    setShowWhatsAppModal(true);
  };

  const handleOpenReminder = () => {
    if (paymentSummary.paymentStatus === 'paid' || paymentSummary.outstandingBalance <= 0) {
      showToast('This invoice is fully paid. No reminder is needed.', 'info');
      return;
    }
    setWhatsAppMode('payment_reminder');
    setShowWhatsAppModal(true);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Action Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate(appRoutes.invoices)}
            className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-neutral-900 tracking-tight">
                {resolvedInvoice.status === 'draft' ? 'Review / Draft Record' : 'Tax Invoice'} {resolvedInvoice.invoiceNumber || <span className="text-amber-700 italic font-sans font-normal text-sm">(Unnumbered)</span>}
              </h1>
              <StatusBadge status={paymentSummary.displayStatus} />
            </div>
            <p className="text-xs text-neutral-500">
              Billed to {resolvedInvoice.customer?.companyName || resolvedInvoice.customer?.name}
            </p>
          </div>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Record Payment Button - strictly forbidden for draft/review invoices */}
          {paymentSummary.paymentStatus !== 'paid' && resolvedInvoice.status !== 'draft' && (
            <button
              onClick={() => setShowPaymentModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Record Payment</span>
            </button>
          )}

          {/* Share on WhatsApp */}
          <button
            onClick={handleOpenShareInvoice}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl transition-colors cursor-pointer"
            title="Share Invoice via WhatsApp"
          >
            <Share2 className="w-4 h-4 text-emerald-700" />
            <span>Share WhatsApp</span>
          </button>

          {/* Payment Reminder (Manual WhatsApp) - Strictly hidden/disabled when paid or draft */}
          {paymentSummary.paymentStatus !== 'paid' && resolvedInvoice.status !== 'draft' && paymentSummary.outstandingBalance > 0 && (
            <button
              onClick={handleOpenReminder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              title="Manual WhatsApp Payment Reminder"
            >
              <Bell className="w-4 h-4 text-amber-700" />
              <span>Payment Reminder</span>
            </button>
          )}

          {/* Print / Download PDF */}
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / PDF</span>
          </button>

          {/* Edit Invoice */}
          <button
            onClick={handleEdit}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold rounded-xl border border-neutral-200 transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
            <span>Edit</span>
          </button>

          {/* Delete Invoice */}
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
            title="Delete Invoice"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Draft / Historical Review Record Banner */}
      {resolvedInvoice.status === 'draft' && (
        <div className="no-print bg-amber-50 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-900 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-amber-950">Draft / Historical Review Record</p>
            <p className="text-amber-800">
              This invoice is marked as a draft/review record and is strictly segregated from official GSTR-1 outward turnover. Payments cannot be recorded against this invoice until discrepancies are reviewed and resolved.
              {(resolvedInvoice as any).reviewReason && (
                <span className="block mt-1 font-semibold text-amber-900">
                  Flagged reason: {(resolvedInvoice as any).reviewReason}
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Financial & Payment Balance Summary Banner */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-500 uppercase block tracking-wider">
            Total Invoiced
          </span>
          <p className="text-lg font-black font-mono text-neutral-900 mt-0.5">
            {formatCurrency(resolvedInvoice.grandTotal)}
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">Taxable: {formatCurrency(resolvedInvoice.taxableAmount)}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-500 uppercase block tracking-wider">
            Total Paid
          </span>
          <p className="text-lg font-black font-mono text-emerald-700 mt-0.5">
            {formatCurrency(paymentSummary.totalPaid)}
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {paymentSummary.payments.length} verified payment{paymentSummary.payments.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className={`bg-white p-4 rounded-2xl border shadow-xs ${
          paymentSummary.outstandingBalance > 0 ? 'border-amber-300 bg-amber-50/30' : 'border-neutral-200/80'
        }`}>
          <span className="text-[11px] font-semibold text-neutral-500 uppercase block tracking-wider">
            Outstanding Balance
          </span>
          <p className={`text-lg font-black font-mono mt-0.5 ${
            paymentSummary.outstandingBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
          }`}>
            {formatCurrency(paymentSummary.outstandingBalance)}
          </p>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {paymentSummary.paymentStatus === 'paid' ? 'Fully Settled' : 'Payment Pending'}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-500 uppercase block tracking-wider">
            Due Date & Terms
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Calendar className="w-4 h-4 text-neutral-400" />
            <p className="text-sm font-bold text-neutral-800">
              {resolvedInvoice.dueDate ? formatDate(resolvedInvoice.dueDate) : 'On Presentation'}
            </p>
          </div>
          {paymentSummary.isOverdue && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 mt-1">
              <AlertCircle className="w-3.5 h-3.5" />
              Overdue Payment
            </span>
          )}
        </div>
      </div>

      {/* Payment History & Receipts Section */}
      <div className="no-print bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-neutral-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-800">
              Payment History & Receipts
            </h3>
            <span className="text-[11px] font-semibold text-neutral-400 font-mono">
              ({invoicePayments.length})
            </span>
          </div>
          {paymentSummary.paymentStatus !== 'paid' && (
            <button
              onClick={() => setShowPaymentModal(true)}
              className="text-xs font-bold text-amber-600 hover:text-amber-700 cursor-pointer"
            >
              + Record New Payment
            </button>
          )}
        </div>

        {invoicePayments.length === 0 ? (
          <div className="p-8 text-center text-neutral-400 text-xs">
            No payments have been recorded for this invoice yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold text-[11px] border-b border-neutral-200">
                <tr>
                  <th className="p-3">Receipt No.</th>
                  <th className="p-3">Payment Date</th>
                  <th className="p-3">Method</th>
                  <th className="p-3">Txn / Ref No.</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {invoicePayments.map((p) => {
                  const isVoided = p.status === 'voided';
                  const receiptNo = formatReceiptNumber(p);

                  return (
                    <tr key={p.id} className={`hover:bg-neutral-50/70 transition-colors ${isVoided ? 'opacity-60 bg-neutral-50/40' : ''}`}>
                      <td className="p-3 font-mono font-bold text-neutral-800">
                        {receiptNo}
                      </td>
                      <td className="p-3 text-neutral-600 font-medium">
                        {formatDate(p.paymentDate)}
                      </td>
                      <td className="p-3 text-neutral-700">
                        {p.paymentMethod}
                      </td>
                      <td className="p-3 font-mono text-neutral-600">
                        {p.referenceNumber || '—'}
                      </td>
                      <td className={`p-3 text-right font-mono font-bold ${isVoided ? 'line-through text-neutral-400' : 'text-emerald-700'}`}>
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="p-3">
                        {isVoided ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800" title={`Reason: ${p.voidReason || 'Cancelled'}`}>
                            Voided
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setReceiptPayment(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                            title="View / Print Receipt"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                          {!isVoided && (
                            <button
                              onClick={() => handleOpenVoidModal(p)}
                              className="p-1 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Void Payment (Preserves Audit Trail)"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Official A4 Invoice Preview with immutable companySnapshot preference */}
      <InvoicePreview invoice={resolvedInvoice} company={resolvedInvoice.companySnapshot || companyDetails} />

      {/* Payment Entry Modal */}
      <PaymentEntryModal
        isOpen={showPaymentModal}
        invoice={resolvedInvoice}
        existingPayments={invoicePayments}
        onClose={() => setShowPaymentModal(false)}
      />

      {/* Payment Receipt Modal */}
      {(() => {
        const receiptRemainingBalance = receiptPayment
          ? Math.max(
              0,
              Math.round(
                ((resolvedInvoice.grandTotal || 0) -
                  invoicePayments
                    .filter(
                      (p) =>
                        p.status !== 'voided' &&
                        new Date(p.createdAt || p.paymentDate).getTime() <=
                          new Date(receiptPayment.createdAt || receiptPayment.paymentDate).getTime()
                    )
                    .reduce((s, p) => s + (p.amount || 0), 0)) *
                  100
              ) / 100
            )
          : paymentSummary.outstandingBalance;

        return (
          <PaymentReceiptModal
            isOpen={!!receiptPayment}
            payment={receiptPayment}
            invoice={resolvedInvoice}
            company={resolvedInvoice.companySnapshot || companyDetails}
            remainingBalance={receiptRemainingBalance}
            onClose={() => setReceiptPayment(null)}
          />
        );
      })()}

      {/* WhatsApp Share / Payment Reminder Modal */}
      <WhatsAppShareModal
        isOpen={showWhatsAppModal}
        mode={whatsAppMode}
        invoice={resolvedInvoice}
        summary={paymentSummary}
        companyName={resolvedInvoice.companySnapshot?.name || companyDetails.name}
        onClose={() => setShowWhatsAppModal(false)}
        onTriggerPdfDownload={handlePrint}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Tax Invoice"
        message={`Are you sure you want to permanently delete invoice ${resolvedInvoice.invoiceNumber}?`}
        confirmLabel="Delete"
        isDestructive={true}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      {/* Edit Confirmation for Paid Invoices */}
      <ConfirmDialog
        isOpen={showPaidEditConfirm}
        title="Edit Paid Invoice"
        message="This invoice has recorded payments or is marked as PAID. Are you sure you want to edit it?"
        confirmLabel="Continue Editing"
        cancelLabel="Cancel"
        onConfirm={() => {
          setShowPaidEditConfirm(false);
          onNavigate(appRoutes.editInvoice(invoice.id));
        }}
        onCancel={() => setShowPaidEditConfirm(false)}
      />

      {/* Void Payment Modal with Reason */}
      {voidTargetPayment && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-neutral-200 p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-neutral-900">Void Payment Record</h3>
              <p className="text-xs text-neutral-500 mt-1">
                Voiding will cancel payment of <span className="font-mono font-bold text-rose-700">{formatCurrency(voidTargetPayment.amount)}</span> while preserving full audit history.
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1">
                Reason for Cancellation / Void <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Cheque bounced / Entered wrong amount / Duplicate entry"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-rose-500 outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                disabled={isVoiding}
                onClick={() => setVoidTargetPayment(null)}
                className="px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isVoiding || !voidReason.trim()}
                onClick={handleConfirmVoid}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-neutral-300 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                {isVoiding ? 'Voiding...' : 'Confirm Void'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
