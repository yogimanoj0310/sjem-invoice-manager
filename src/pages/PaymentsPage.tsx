import React, { useState, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Payment, Invoice } from '../types';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { PaymentEntryModal } from '../components/PaymentEntryModal';
import { PaymentReceiptModal } from '../components/PaymentReceiptModal';
import {
  Wallet,
  CheckCircle2,
  Clock,
  Ban,
  Search,
  Plus,
  Printer,
  ExternalLink,
  RotateCcw,
  FileText,
  Filter,
  X,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

interface PaymentsPageProps {
  onNavigate: (page: string, id?: string) => void;
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({ onNavigate }) => {
  const {
    payments,
    invoices,
    companyDetails,
    recordPayment,
    voidPayment,
    deleteVoidPayment,
    getInvoicePaymentSummary,
  } = useBilling();
  const { showToast } = useToast();

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Modal states
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState<Payment | null>(null);
  const [isInvoicePickerOpen, setIsInvoicePickerOpen] = useState(false);
  const [invoiceForNewPayment, setInvoiceForNewPayment] = useState<Invoice | null>(null);
  const [paymentToVoid, setPaymentToVoid] = useState<Payment | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState<Payment | null>(null);
  const [isDeletingPayment, setIsDeletingPayment] = useState(false);

  // Invoice lookup map
  const invoiceMap = useMemo(() => {
    const map = new Map<string, Invoice>();
    invoices.forEach((inv) => map.set(inv.id, inv));
    return map;
  }, [invoices]);

  // Invoices eligible for recording a new payment (non-draft with outstanding balance > 0)
  const payableInvoices = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== 'draft')
      .map((inv) => ({
        invoice: inv,
        summary: getInvoicePaymentSummary(inv),
      }))
      .filter((item) => item.summary.outstandingBalance > 0);
  }, [invoices, getInvoicePaymentSummary]);

  // Summary KPIs
  const metrics = useMemo(() => {
    const activePayments = payments.filter((p) => p.status === 'active');
    const voidedPayments = payments.filter((p) => p.status === 'voided');
    const totalCollected = activePayments.reduce((sum, p) => sum + p.amount, 0);
    const totalVoidedAmount = voidedPayments.reduce((sum, p) => sum + p.amount, 0);

    const pendingReceivables = invoices
      .filter((inv) => inv.status !== 'draft')
      .reduce((sum, inv) => {
        const s = getInvoicePaymentSummary(inv);
        return sum + s.outstandingBalance;
      }, 0);

    return {
      totalCollected,
      activeCount: activePayments.length,
      voidedCount: voidedPayments.length,
      totalVoidedAmount,
      pendingReceivables,
    };
  }, [payments, invoices, getInvoicePaymentSummary]);

  // Filtered payments list
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (methodFilter !== 'all' && p.paymentMethod !== methodFilter) return false;
      if (startDate && p.paymentDate < startDate) return false;
      if (endDate && p.paymentDate > endDate) return false;

      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        (p.receiptNumber || `RCT-${p.invoiceNumber}-${p.id.slice(-4)}`).toLowerCase().includes(q) ||
        p.invoiceNumber.toLowerCase().includes(q) ||
        (p.customerName || '').toLowerCase().includes(q) ||
        (p.referenceNumber || '').toLowerCase().includes(q) ||
        p.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [payments, statusFilter, methodFilter, startDate, endDate, searchTerm]);

  const resetFilters = () => {
    setSearchTerm('');
    setMethodFilter('all');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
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

  const handleConfirmDeleteVoidPayment = async () => {
    if (!paymentToDelete) return;
    setIsDeletingPayment(true);
    try {
      const receiptNum = paymentToDelete.receiptNumber || paymentToDelete.id;
      await deleteVoidPayment(paymentToDelete.id);
      showToast(`Payment receipt ${receiptNum} permanently deleted successfully`, 'success');
      setPaymentToDelete(null);
    } catch (err: any) {
      console.error('Failed to delete VOID payment:', err);
      showToast(err?.message || 'Failed to delete VOID payment', 'error');
    } finally {
      setIsDeletingPayment(false);
    }
  };

  const hasActiveFilters =
    searchTerm !== '' ||
    methodFilter !== 'all' ||
    statusFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Payments & Receipts
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Verified payment ledger, customer receipt vouchers, and settlement audit trail for{' '}
            <span className="font-semibold text-slate-700">{companyDetails.name}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsInvoicePickerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Collected Amount"
          value={formatCurrency(metrics.totalCollected)}
          subtitle={`${metrics.activeCount} active payment receipt${metrics.activeCount !== 1 ? 's' : ''}`}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="Pending Receivables"
          value={formatCurrency(metrics.pendingReceivables)}
          subtitle={`${payableInvoices.length} open invoice${payableInvoices.length !== 1 ? 's' : ''} awaiting collection`}
          icon={Clock}
          color="amber"
        />
        <StatCard
          title="Total Receipts Issued"
          value={payments.length}
          subtitle={`${metrics.activeCount} active • ${metrics.voidedCount} voided`}
          icon={Wallet}
          color="blue"
        />
        <StatCard
          title="Voided Entries"
          value={formatCurrency(metrics.totalVoidedAmount)}
          subtitle={`${metrics.voidedCount} reversed ledger record${metrics.voidedCount !== 1 ? 's' : ''}`}
          icon={Ban}
          color="slate"
        />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Search Input */}
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search receipt #, invoice #, customer, UTR..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-800 transition-colors"
            />
          </div>

          {/* Payment Method Filter */}
          <div className="lg:col-span-2">
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="all">All Methods</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="NEFT">NEFT</option>
              <option value="RTGS">RTGS</option>
              <option value="IMPS">IMPS</option>
              <option value="Cash">Cash</option>
              <option value="Cheque">Cheque</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="voided">Voided Only</option>
            </select>
          </div>

          {/* Date Range */}
          <div className="lg:col-span-4 flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              title="From Date"
              className="w-1/2 px-2.5 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              title="To Date"
              className="w-1/2 px-2.5 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset Filters"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Payments Table */}
      {filteredPayments.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No payment receipts found"
          description={
            payments.length === 0
              ? 'Record your first customer payment against an issued tax invoice to generate official payment receipts.'
              : 'No payment transactions match your current search or filter criteria.'
          }
          actionText={payments.length === 0 ? 'Record Payment' : 'Reset Filters'}
          onAction={payments.length === 0 ? () => setIsInvoicePickerOpen(true) : resetFilters}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <span className="text-xs font-semibold text-slate-600">
              Showing <span className="font-bold text-slate-900">{filteredPayments.length}</span> of{' '}
              {payments.length} payment records
            </span>
            <span className="text-xs font-mono font-bold text-emerald-700">
              Filtered Active Total:{' '}
              {formatCurrency(
                filteredPayments
                  .filter((p) => p.status === 'active')
                  .reduce((sum, p) => sum + p.amount, 0)
              )}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Receipt #</th>
                  <th className="py-3.5 px-4">Payment Date</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Linked Invoice</th>
                  <th className="py-3.5 px-4">Method</th>
                  <th className="py-3.5 px-4">Reference / UTR</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredPayments.map((payment) => {
                  const isVoided = payment.status === 'voided';
                  const linkedInvoice = invoiceMap.get(payment.invoiceId);

                  return (
                    <tr
                      key={payment.id}
                      className={`transition-colors ${
                        isVoided
                          ? 'bg-slate-50/60 text-slate-400'
                          : 'hover:bg-blue-50/30 text-slate-700'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        <span className={isVoided ? 'line-through text-slate-400' : ''}>
                          {payment.receiptNumber}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {formatDate(payment.paymentDate)}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 max-w-[200px] truncate">
                        {payment.customerName}
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <button
                          type="button"
                          onClick={() => onNavigate('invoice-detail', payment.invoiceId)}
                          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                        >
                          <span>{payment.invoiceNumber}</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {payment.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        {payment.referenceNumber || '—'}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-bold ${
                          isVoided ? 'line-through text-slate-400' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(payment.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={payment.status} />
                        {isVoided && payment.voidReason && (
                          <p
                            className="text-[10px] text-rose-600 mt-0.5 max-w-[140px] truncate mx-auto"
                            title={payment.voidReason}
                          >
                            {payment.voidReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {linkedInvoice && (
                            <button
                              type="button"
                              onClick={() => setSelectedReceiptPayment(payment)}
                              title="View / Print Official Receipt"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Receipt</span>
                            </button>
                          )}
                          {!isVoided && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentToVoid(payment);
                                setVoidReason('');
                              }}
                              title="Void Payment Entry"
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {isVoided && (
                            <button
                              type="button"
                              onClick={() => setPaymentToDelete(payment)}
                              title="Permanently Delete VOID Payment"
                              aria-label={`Delete void payment ${payment.receiptNumber}`}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        </div>
      )}

      {/* Invoice Picker Modal for Recording a New Payment */}
      {isInvoicePickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Select Invoice to Record Payment</h3>
                  <p className="text-xs text-slate-500">Choose an unpaid or partially paid tax invoice</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsInvoicePickerOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 max-h-96 overflow-y-auto divide-y divide-slate-100 custom-scrollbar">
              {payableInvoices.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-800">All eligible invoices are settled!</p>
                  <p className="text-xs text-slate-500">
                    There are currently no unpaid or partially paid invoices with an outstanding balance.
                  </p>
                </div>
              ) : (
                payableInvoices.map(({ invoice, summary }) => (
                  <button
                    key={invoice.id}
                    type="button"
                    onClick={() => {
                      setIsInvoicePickerOpen(false);
                      setInvoiceForNewPayment(invoice);
                    }}
                    className="w-full py-3 px-3 flex items-center justify-between hover:bg-blue-50/60 rounded-xl transition-colors text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-bold font-mono text-slate-900">{invoice.invoiceNumber}</p>
                      <p className="text-xs text-slate-600 font-medium">
                        {invoice.customer?.companyName || invoice.customer?.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Dated {formatDate(invoice.invoiceDate)} • Total {formatCurrency(invoice.grandTotal)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                        Balance Due
                      </span>
                      <span className="text-sm font-extrabold font-mono text-rose-700">
                        {formatCurrency(summary.outstandingBalance)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
              <button
                type="button"
                onClick={() => setIsInvoicePickerOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Entry Modal */}
      {invoiceForNewPayment && (
        <PaymentEntryModal
          isOpen={!!invoiceForNewPayment}
          invoice={invoiceForNewPayment}
          summary={getInvoicePaymentSummary(invoiceForNewPayment)}
          onClose={() => setInvoiceForNewPayment(null)}
          onSubmit={async (payload) => {
            await recordPayment(payload);
            showToast('Payment recorded and receipt generated!', 'success');
          }}
        />
      )}

      {/* Payment Receipt Preview Modal */}
      {selectedReceiptPayment && invoiceMap.get(selectedReceiptPayment.invoiceId) && (
        <PaymentReceiptModal
          isOpen={!!selectedReceiptPayment}
          payment={selectedReceiptPayment}
          invoice={invoiceMap.get(selectedReceiptPayment.invoiceId)!}
          summary={getInvoicePaymentSummary(invoiceMap.get(selectedReceiptPayment.invoiceId)!)}
          companyDetails={companyDetails}
          onClose={() => setSelectedReceiptPayment(null)}
        />
      )}

      {/* Void Payment Modal */}
      {paymentToVoid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Void Payment Receipt</h3>
                <p className="text-xs text-slate-500 font-mono">{paymentToVoid.receiptNumber}</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              Voiding this receipt of{' '}
              <span className="font-bold font-mono text-slate-900">
                {formatCurrency(paymentToVoid.amount)}
              </span>{' '}
              will restore the balance on invoice{' '}
              <span className="font-mono font-semibold">{paymentToVoid.invoiceNumber}</span> while keeping
              an audit record.
            </p>

            <div className="mb-5">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reason for Voiding <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g., Cheque dishonoured / Duplicate entry"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-rose-500 outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPaymentToVoid(null);
                  setVoidReason('');
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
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

      {/* Delete VOID Payment Confirmation Modal */}
      {paymentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Permanently Delete VOID Payment</h3>
                  <p className="text-xs text-slate-500 font-mono">{paymentToDelete.receiptNumber}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentToDelete(null)}
                disabled={isDeletingPayment}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Target Record Details */}
            <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/80 mb-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Receipt Number:</span>
                <span className="font-mono font-bold text-slate-900">{paymentToDelete.receiptNumber}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Customer Name:</span>
                <span className="font-semibold text-slate-900">{paymentToDelete.customerName || '—'}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Linked Invoice Number:</span>
                <span className="font-mono font-semibold text-slate-900">{paymentToDelete.invoiceNumber}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Payment Amount:</span>
                <span className="font-mono font-bold text-rose-700">{formatCurrency(paymentToDelete.amount)}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 font-medium">Payment Method:</span>
                <span className="font-medium text-slate-800">{paymentToDelete.paymentMethod}</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-slate-500 font-medium">Payment Date:</span>
                <span className="text-slate-800">{formatDate(paymentToDelete.paymentDate)}</span>
              </div>
            </div>

            {/* Warning Box */}
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 mb-6">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <p className="text-xs text-rose-900 font-medium leading-relaxed">
                This payment receipt is already VOID. Permanently deleting it will remove this payment record from the payment ledger. This action cannot be undone. Continue?
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingPayment}
                onClick={() => setPaymentToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingPayment}
                onClick={handleConfirmDeleteVoidPayment}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isDeletingPayment ? 'Deleting...' : 'Permanently Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
