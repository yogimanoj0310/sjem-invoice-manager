import React, { useState, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import {
  FileText,
  Plus,
  Search,
  Eye,
  Edit3,
  Trash2,
  Printer,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface InvoicesPageProps {
  onNavigate: (page: string, id?: string) => void;
}

const PAGE_SIZE = 15;

export const InvoicesPage: React.FC<InvoicesPageProps> = ({ onNavigate }) => {
  const { invoices, customers, deleteInvoice, getInvoiceDeletionPreview, getInvoicePaymentSummary } = useBilling();
  const { showToast } = useToast();

  // Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [customerFilter, setCustomerFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const deletePreview = useMemo(() => {
    return deleteId ? getInvoiceDeletionPreview(deleteId) : null;
  }, [deleteId, getInvoiceDeletionPreview]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const summary = getInvoicePaymentSummary(inv);

      if (statusFilter !== 'all') {
        if (statusFilter === 'overdue') {
          if (!summary.isOverdue) return false;
        } else if (statusFilter === 'draft') {
          if (inv.status !== 'draft') return false;
        } else if (summary.paymentStatus !== statusFilter) {
          return false;
        }
      }

      if (customerFilter !== 'all' && inv.customerId !== customerFilter) {
        return false;
      }

      if (startDate && inv.invoiceDate < startDate) {
        return false;
      }

      if (endDate && inv.invoiceDate > endDate) {
        return false;
      }

      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (inv.customer?.companyName || '').toLowerCase().includes(q) ||
        (inv.customer?.name || '').toLowerCase().includes(q) ||
        (inv.customer?.gstin || '').toLowerCase().includes(q) ||
        (inv.vehicleNumber || '').toLowerCase().includes(q) ||
        (inv.siteLocation || '').toLowerCase().includes(q)
      );
    });
  }, [invoices, statusFilter, customerFilter, startDate, endDate, searchTerm, getInvoicePaymentSummary]);

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredInvoices.slice(start, start + PAGE_SIZE);
  }, [filteredInvoices, safePage]);

  // Filtered Summary Metrics
  const summaryStats = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalBalance = 0;

    filteredInvoices.forEach((inv) => {
      if (inv.status === 'draft') return;
      const s = getInvoicePaymentSummary(inv);
      totalBilled += inv.grandTotal;
      totalPaid += s.totalPaid;
      totalBalance += s.outstandingBalance;
    });

    return { totalBilled, totalPaid, totalBalance };
  }, [filteredInvoices, getInvoicePaymentSummary]);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setCustomerFilter('all');
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    try {
      setIsDeleting(true);
      const result = await deleteInvoice(deleteId);
      if (result.deletedVoidedPaymentIds.length > 0) {
        showToast(
          `Invoice and ${result.deletedVoidedPaymentIds.length} linked VOID payment record(s) deleted successfully`,
          'success'
        );
      } else {
        showToast('Invoice deleted successfully', 'info');
      }
      setDeleteId(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete invoice', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const hasActiveFilters =
    searchTerm !== '' ||
    statusFilter !== 'all' ||
    customerFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Tax Invoices
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage GST tax invoices, customer receivables, and payment settlement tracking.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new-invoice')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Invoice</span>
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Filtered Invoices
          </p>
          <p className="text-xl font-bold font-mono text-slate-900 mt-1">
            {filteredInvoices.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Billed Value
          </p>
          <p className="text-xl font-bold font-mono text-blue-600 mt-1">
            {formatCurrency(summaryStats.totalBilled)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Collected Amount
          </p>
          <p className="text-xl font-bold font-mono text-emerald-700 mt-1">
            {formatCurrency(summaryStats.totalPaid)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Balance Receivable
          </p>
          <p className="text-xl font-bold font-mono text-rose-700 mt-1">
            {formatCurrency(summaryStats.totalBalance)}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Search */}
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search invoice #, customer, GSTIN, vehicle..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-800 transition-colors"
            />
          </div>

          {/* Customer Filter */}
          <div className="lg:col-span-3">
            <select
              value={customerFilter}
              onChange={(e) => {
                setCustomerFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="all">All Customers ({customers.length})</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName || c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="overdue">Overdue</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          {/* Date Range */}
          <div className="lg:col-span-3 flex items-center gap-1.5">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(1);
              }}
              title="From Date"
              className="w-1/2 px-2 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700"
            />
            <span className="text-xs text-slate-400">–</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(1);
              }}
              title="To Date"
              className="w-1/2 px-2 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700"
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

      {/* Invoices Data Table */}
      {filteredInvoices.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No tax invoices found"
          description={
            invoices.length === 0
              ? 'You have not created any GST tax invoices yet. Click below to generate your first invoice.'
              : 'No invoices match your current search or filter criteria.'
          }
          actionText={invoices.length === 0 ? 'Create First Invoice' : 'Reset Filters'}
          onAction={invoices.length === 0 ? () => onNavigate('new-invoice') : resetFilters}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Customer / Company</th>
                  <th className="py-3.5 px-4">Place of Supply</th>
                  <th className="py-3.5 px-4 text-right">Taxable</th>
                  <th className="py-3.5 px-4 text-right">GST</th>
                  <th className="py-3.5 px-4 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 text-right">Paid</th>
                  <th className="py-3.5 px-4 text-right">Balance</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedInvoices.map((inv) => {
                  const summary = getInvoicePaymentSummary(inv);
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-blue-50/30 transition-colors cursor-pointer"
                      onClick={() => onNavigate('invoice-detail', inv.id)}
                    >
                      <td className="py-3.5 px-4 font-bold text-slate-900 font-mono">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        <div>{formatDate(inv.invoiceDate)}</div>
                        {inv.dueDate && (
                          <div className="text-[10px] text-slate-400">
                            Due: {formatDate(inv.dueDate)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 max-w-[180px] truncate">
                          {inv.customer?.companyName || inv.customer?.name}
                        </div>
                        {inv.customer?.gstin && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            GSTIN: {inv.customer.gstin}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <div>
                          {inv.placeOfSupply} ({inv.placeOfSupplyCode})
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {inv.isInterState ? 'IGST (Inter-State)' : 'CGST+SGST'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 font-mono">
                        {formatCurrency(inv.taxableAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 font-mono">
                        {formatCurrency(inv.totalGstAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 font-mono">
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-emerald-700 font-mono">
                        {formatCurrency(summary.totalPaid)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-rose-700 font-mono">
                        {formatCurrency(summary.outstandingBalance)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={summary.displayStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onNavigate('invoice-detail', inv.id)}
                            title="View / Print Invoice"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onNavigate('new-invoice', inv.id)}
                            title="Edit Invoice"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(inv.id)}
                            title="Delete Invoice"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page <span className="font-bold text-slate-900">{safePage}</span> of {totalPages} ({filteredInvoices.length} invoices)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteId}
        title={deletePreview?.confirmationTitle || 'Delete Tax Invoice'}
        message={deletePreview?.confirmationMessage || 'Are you sure you want to permanently delete this invoice?'}
        confirmLabel={isDeleting ? 'Deleting...' : (deletePreview?.confirmButtonLabel || 'Delete Invoice')}
        showConfirmButton={!deletePreview?.isBlocked}
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteId(null);
        }}
      />
    </div>
  );
};
