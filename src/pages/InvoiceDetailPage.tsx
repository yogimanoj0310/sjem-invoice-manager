import React, { useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { InvoicePreview } from '../components/InvoicePreview';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PaymentEntryModal } from '../components/PaymentEntryModal';
import { PaymentReceiptModal } from '../components/PaymentReceiptModal';
import { WhatsAppShareModal } from '../components/WhatsAppShareModal';
import { Payment } from '../types';
import { formatDate } from '../utils/date';
import { formatCurrency } from '../utils/currency';
import {
  ArrowLeft,
  Printer,
  Edit3,
  Trash2,
  PlusCircle,
  MessageSquare,
  BellRing,
  Receipt,
  Ban,
  AlertCircle,
} from 'lucide-react';

interface InvoiceDetailPageProps {
  invoiceId?: string;
  onNavigate: (page: string, id?: string) => void;
}

export const InvoiceDetailPage: React.FC<InvoiceDetailPageProps> = ({
  invoiceId,
  onNavigate,
}) => {
  const {
    getInvoiceById,
    companyDetails,
    deleteInvoice,
    getInvoiceDeletionPreview,
    voidInvoice,
    recordPayment,
    voidPayment,
    getInvoicePaymentSummary,
  } = useBilling();
  const { showToast } = useToast();

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showVoidInvoiceModal, setShowVoidInvoiceModal] = useState(false);
  const [invoiceVoidReason, setInvoiceVoidReason] = useState('');
  const [isVoidingInvoice, setIsVoidingInvoice] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<Payment | null>(null);
  const [whatsAppModalMode, setWhatsAppModalMode] = useState<'share_invoice' | 'payment_reminder' | null>(null);
  const [paymentToVoid, setPaymentToVoid] = useState<Payment | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  const invoice = invoiceId ? getInvoiceById(invoiceId) : undefined;
  const deletePreview = invoice ? getInvoiceDeletionPreview(invoice.id) : null;

  if (!invoice) {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
        <p className="text-slate-600 font-semibold">Invoice not found.</p>
        <button
          onClick={() => onNavigate('invoices')}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl cursor-pointer"
        >
          Back to Invoices
        </button>
      </div>
    );
  }

  const summary = getInvoicePaymentSummary(invoice);

  const handlePrint = () => {
    window.print();
  };

  const handleConfirmVoid = async () => {
    if (!paymentToVoid) return;
    if (!voidReason.trim()) {
      showToast('Please enter a reason for voiding this payment', 'error');
      return;
    }
    setIsVoiding(true);
    try {
      await voidPayment(paymentToVoid.id, voidReason.trim());
      showToast(`Receipt ${paymentToVoid.receiptNumber} voided`, 'info');
      setPaymentToVoid(null);
      setVoidReason('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to void payment', 'error');
    } finally {
      setIsVoiding(false);
    }
  };

  const handleConfirmVoidInvoice = async () => {
    if (!invoice || !invoiceVoidReason.trim()) return;
    setIsVoidingInvoice(true);
    try {
      await voidInvoice(invoice.id, invoiceVoidReason.trim());
      showToast(`Invoice ${invoice.invoiceNumber} and all linked payments marked as VOID`, 'info');
      setShowVoidInvoiceModal(false);
      setInvoiceVoidReason('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to void invoice', 'error');
    } finally {
      setIsVoidingInvoice(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!invoice) return;
    setIsDeleting(true);
    try {
      const result = await deleteInvoice(invoice.id);
      if (result.deletedVoidedPaymentIds.length > 0) {
        showToast(
          `Invoice ${invoice.invoiceNumber} and ${result.deletedVoidedPaymentIds.length} linked VOID payment record(s) deleted permanently`,
          'success'
        );
      } else {
        showToast(`Invoice ${invoice.invoiceNumber} deleted`, 'info');
      }
      setShowDeleteConfirm(false);
      onNavigate('invoices');
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete invoice', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Action Header (Hidden in Print) */}
      <div className="no-print bg-white p-4 sm:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('invoices')}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-lg font-bold text-slate-900 font-mono">
                {invoice.invoiceNumber}
              </h1>
              <StatusBadge status={summary.displayStatus} />
            </div>
            <p className="text-xs text-slate-500">
              Issued on {formatDate(invoice.invoiceDate)} to{' '}
              <span className="font-semibold text-slate-700">
                {invoice.customer?.companyName || invoice.customer?.name}
              </span>
              {invoice.dueDate && ` • Due: ${formatDate(invoice.dueDate)}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status !== 'draft' && summary.outstandingBalance > 0 && (
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Record Payment</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setWhatsAppModalMode('share_invoice')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>

          {invoice.status !== 'draft' && summary.outstandingBalance > 0 && (
            <button
              type="button"
              onClick={() => setWhatsAppModalMode('payment_reminder')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>Reminder</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigate('new-invoice', invoice.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>

          {invoice.status !== 'void' && invoice.status !== 'draft' && (
            <button
              type="button"
              onClick={() => {
                setShowVoidInvoiceModal(true);
                setInvoiceVoidReason('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Void Invoice</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Payment Summary & Ledger Section (Hidden in Print) */}
      <div className="no-print space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              Total Invoice Amount
            </span>
            <span className="text-lg font-extrabold font-mono text-slate-900 mt-1 block">
              {formatCurrency(invoice.grandTotal)}
            </span>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 block">
              Total Paid
            </span>
            <span className="text-lg font-extrabold font-mono text-emerald-700 mt-1 block">
              {formatCurrency(summary.totalPaid)}
            </span>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 block">
              Outstanding Balance
            </span>
            <span className="text-lg font-extrabold font-mono text-rose-700 mt-1 block">
              {formatCurrency(summary.outstandingBalance)}
            </span>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              Payment Status
            </span>
            <div className="mt-1.5 flex items-center gap-2">
              <StatusBadge status={summary.displayStatus} />
              {summary.isOverdue && (
                <span className="text-[11px] font-semibold text-rose-600 flex items-center gap-0.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Past Due
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Payment History Table */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">Payment History & Receipts</h2>
              <span className="px-2 py-0.5 text-[11px] font-bold bg-slate-200/70 text-slate-700 rounded-full">
                {summary.payments.filter((p) => p.status === 'active').length} Active
              </span>
            </div>
            {invoice.status !== 'draft' && summary.outstandingBalance > 0 && (
              <button
                type="button"
                onClick={() => setIsPaymentModalOpen(true)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                + Record Payment
              </button>
            )}
          </div>

          {summary.payments.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No payments recorded for this invoice yet.
              {invoice.status !== 'draft' && summary.outstandingBalance > 0 && (
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="ml-1.5 font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Record first payment
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="py-2.5 px-4">Receipt #</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Method</th>
                    <th className="py-2.5 px-4">Reference</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-center">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.payments.map((payment) => {
                    const isVoided = payment.status === 'voided';
                    return (
                      <tr
                        key={payment.id}
                        className={isVoided ? 'bg-slate-50/70 text-slate-400' : 'hover:bg-blue-50/20'}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          <span className={isVoided ? 'line-through text-slate-400' : ''}>
                            {payment.receiptNumber}
                          </span>
                        </td>
                        <td className="py-3 px-4">{formatDate(payment.paymentDate)}</td>
                        <td className="py-3 px-4 font-semibold">{payment.paymentMethod}</td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          {payment.referenceNumber || '—'}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-bold ${
                            isVoided ? 'line-through text-slate-400' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrency(payment.amount)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <StatusBadge status={payment.status} />
                          {isVoided && payment.voidReason && (
                            <p
                              className="text-[10px] text-rose-600 mt-0.5 max-w-[140px] truncate mx-auto"
                              title={payment.voidReason}
                            >
                              Reason: {payment.voidReason}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedReceiptPayment(payment)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                            {!isVoided && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPaymentToVoid(payment);
                                  setVoidReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Void Payment"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Void</span>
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
      </div>

      {/* Printable A4 Invoice Document */}
      <InvoicePreview invoice={invoice} company={companyDetails} />

      {/* Modals */}
      <PaymentEntryModal
        isOpen={isPaymentModalOpen}
        invoice={invoice}
        summary={summary}
        onClose={() => setIsPaymentModalOpen(false)}
        onSubmit={async (payload) => {
          await recordPayment(payload);
          showToast('Payment recorded and receipt generated!', 'success');
        }}
      />

      {selectedReceiptPayment && (
        <PaymentReceiptModal
          isOpen={!!selectedReceiptPayment}
          payment={selectedReceiptPayment}
          invoice={invoice}
          summary={summary}
          companyDetails={companyDetails}
          onClose={() => setSelectedReceiptPayment(null)}
        />
      )}

      {whatsAppModalMode && (
        <WhatsAppShareModal
          isOpen={!!whatsAppModalMode}
          mode={whatsAppModalMode}
          invoice={invoice}
          summary={summary}
          companyName={companyDetails.name}
          onClose={() => setWhatsAppModalMode(null)}
          onTriggerPdfDownload={handlePrint}
        />
      )}

      {/* Void Payment Modal */}
      {paymentToVoid && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Void Payment Receipt {paymentToVoid.receiptNumber}
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              Voiding this payment of {formatCurrency(paymentToVoid.amount)} will restore the balance on{' '}
              {invoice.invoiceNumber} while keeping an audit record.
            </p>
            <div className="mb-4">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Reason for Voiding *
              </label>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g., Duplicate entry / Cheque dishonoured"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-rose-500 outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentToVoid(null);
                  setVoidReason('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isVoiding || !voidReason.trim()}
                onClick={handleConfirmVoid}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {isVoiding ? 'Voiding...' : 'Confirm Void'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Invoice Modal */}
      {showVoidInvoiceModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Void Invoice {invoice.invoiceNumber}
            </h3>
            <p className="text-xs text-slate-600 mb-4">
              Marking this invoice as VOID will also mark all linked active payment receipts as VOID. The records will be preserved for audit history and will not be deleted until the invoice itself is deleted.
            </p>
            <div className="mb-4">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Reason for Voiding *
              </label>
              <input
                type="text"
                value={invoiceVoidReason}
                onChange={(e) => setInvoiceVoidReason(e.target.value)}
                placeholder="e.g., Billing error / Work order cancelled"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-rose-500 outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowVoidInvoiceModal(false);
                  setInvoiceVoidReason('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isVoidingInvoice || !invoiceVoidReason.trim()}
                onClick={handleConfirmVoidInvoice}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {isVoidingInvoice ? 'Voiding...' : 'Confirm Void Invoice'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title={deletePreview?.confirmationTitle || 'Delete Tax Invoice'}
        message={deletePreview?.confirmationMessage || `Are you sure you want to delete invoice ${invoice.invoiceNumber}?`}
        confirmLabel={isDeleting ? 'Deleting...' : (deletePreview?.confirmButtonLabel || 'Delete')}
        showConfirmButton={!deletePreview?.isBlocked}
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setShowDeleteConfirm(false);
        }}
      />
    </div>
  );
};
