import React, { useState, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import {
  FileCheck2,
  Plus,
  Search,
  Eye,
  Edit3,
  Trash2,
  Copy,
  ArrowRightLeft,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { Quotation } from '../types';

interface QuotationsPageProps {
  onNavigate: (page: string, id?: string) => void;
}

export const QuotationsPage: React.FC<QuotationsPageProps> = ({ onNavigate }) => {
  const {
    quotations,
    isQuotationsLoading,
    deleteQuotation,
    addQuotation,
    convertQuotationToInvoice,
    companyDetails,
    updateCompanyDetails,
  } = useBilling();
  const { showToast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [convertTarget, setConvertTarget] = useState<Quotation | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const filteredQuotations = useMemo(() => {
    return quotations.filter((qtn) => {
      if (statusFilter !== 'ALL' && qtn.status !== statusFilter) {
        return false;
      }
      if (startDate && qtn.quotationDate < startDate) {
        return false;
      }
      if (endDate && qtn.quotationDate > endDate) {
        return false;
      }
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        qtn.quotationNumber.toLowerCase().includes(q) ||
        (qtn.customer?.companyName || '').toLowerCase().includes(q) ||
        (qtn.customer?.name || '').toLowerCase().includes(q) ||
        (qtn.customer?.gstin || '').toLowerCase().includes(q)
      );
    });
  }, [quotations, statusFilter, startDate, endDate, searchTerm]);

  const metrics = useMemo(() => {
    const totalValue = filteredQuotations.reduce((sum, q) => sum + (q.grandTotal || 0), 0);
    const acceptedCount = filteredQuotations.filter((q) => q.status === 'ACCEPTED').length;
    const convertedCount = filteredQuotations.filter((q) => q.status === 'CONVERTED').length;
    return { totalValue, acceptedCount, convertedCount };
  }, [filteredQuotations]);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
    setStartDate('');
    setEndDate('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    setIsProcessing(true);
    try {
      await deleteQuotation(deleteId);
      showToast('Quotation deleted successfully', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Error deleting quotation', 'error');
    } finally {
      setIsProcessing(false);
      setDeleteId(null);
    }
  };

  const handleDuplicate = async (qtn: Quotation) => {
    setIsProcessing(true);
    try {
      const prefix = companyDetails.quotationPrefix || 'SJEM/QTN/26-27/';
      const nextNum = quotations.length + 1;
      const newNumber = prefix.endsWith('/')
        ? `${prefix}${String(nextNum).padStart(3, '0')}`
        : `${prefix}/${String(nextNum).padStart(3, '0')}`;

      const newId = await addQuotation({
        quotationNumber: newNumber,
        quotationDate: new Date().toISOString().split('T')[0],
        validUntil: qtn.validUntil,
        status: 'DRAFT',
        customerId: qtn.customerId,
        customer: qtn.customer,
        placeOfSupply: qtn.placeOfSupply,
        placeOfSupplyCode: qtn.placeOfSupplyCode,
        companySnapshot: companyDetails,
        items: qtn.items,
        subtotal: qtn.subtotal,
        totalTaxableAmount: qtn.totalTaxableAmount,
        cgst: qtn.cgst,
        sgst: qtn.sgst,
        igst: qtn.igst,
        totalGst: qtn.totalGst,
        roundOff: qtn.roundOff,
        grandTotal: qtn.grandTotal,
        amountInWords: qtn.amountInWords,
        notes: qtn.notes,
        termsAndConditions: qtn.termsAndConditions,
      });

      showToast(`Duplicated as ${newNumber}`, 'success');
      onNavigate('quotation-detail', newId);
    } catch (err: any) {
      showToast(err?.message || 'Failed to duplicate quotation', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmConvert = async () => {
    if (!convertTarget) return;
    setIsProcessing(true);
    try {
      const convertedInvoice = await convertQuotationToInvoice(convertTarget.id);
      showToast(`Converted to Invoice ${convertedInvoice.invoiceNumber}!`, 'success');
      setConvertTarget(null);
      onNavigate('invoice-detail', convertedInvoice.id);
    } catch (err: any) {
      showToast(err?.message || 'Error converting quotation to invoice', 'error');
      setConvertTarget(null);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Quotations & Commercial Proposals
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create machinery rental estimates, track approvals, and convert accepted proposals into GST tax invoices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new-quotation')}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Create Quotation</span>
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Filtered Quotations
          </p>
          <p className="text-xl font-bold font-mono text-slate-900 mt-1">
            {filteredQuotations.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Quoted Pipeline Value
          </p>
          <p className="text-xl font-bold font-mono text-blue-600 mt-1">
            {formatCurrency(metrics.totalValue)}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Accepted Proposals
          </p>
          <p className="text-xl font-bold font-mono text-emerald-700 mt-1">
            {metrics.acceptedCount}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Converted to Invoice
          </p>
          <p className="text-xl font-bold font-mono text-indigo-700 mt-1">
            {metrics.convertedCount}
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search quotation #, customer name, GSTIN..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-800 transition-colors"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="ALL">All Statuses ({quotations.length})</option>
              <option value="DRAFT">Draft</option>
              <option value="SENT">Sent</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="REJECTED">Rejected</option>
              <option value="EXPIRED">Expired</option>
              <option value="CONVERTED">Converted</option>
            </select>
          </div>

          <div className="lg:col-span-4 flex items-center gap-1.5">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              title="From Date"
              className="w-1/2 px-2 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700"
            />
            <span className="text-xs text-slate-400">–</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              title="To Date"
              className="w-1/2 px-2 py-2 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl outline-none text-slate-700"
            />
            {(searchTerm || statusFilter !== 'ALL' || startDate || endDate) && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset Filters"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      {isQuotationsLoading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          <p className="text-xs font-medium">Loading quotations...</p>
        </div>
      ) : filteredQuotations.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No quotations found"
          description={
            quotations.length === 0
              ? 'You have not created any quotations yet. Create your first quotation to send machinery rental proposals to customers.'
              : 'No quotations match your current search or filter criteria.'
          }
          actionText={quotations.length === 0 ? 'Create First Quotation' : 'Reset Filters'}
          onAction={quotations.length === 0 ? () => onNavigate('new-quotation') : resetFilters}
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Quotation #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Valid Until</th>
                  <th className="py-3.5 px-4">Customer / Company</th>
                  <th className="py-3.5 px-4 text-right">Taxable</th>
                  <th className="py-3.5 px-4 text-right">GST</th>
                  <th className="py-3.5 px-4 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredQuotations.map((qtn) => (
                  <tr
                    key={qtn.id}
                    className="hover:bg-blue-50/30 transition-colors cursor-pointer"
                    onClick={() => onNavigate('quotation-detail', qtn.id)}
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 font-mono">
                        {qtn.quotationNumber}
                      </div>
                      {qtn.convertedInvoiceNumber && (
                        <div className="text-[10px] text-indigo-600 font-semibold mt-0.5">
                          → {qtn.convertedInvoiceNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatDate(qtn.quotationDate)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {qtn.validUntil ? formatDate(qtn.validUntil) : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 max-w-[180px] truncate">
                        {qtn.customer?.companyName || qtn.customer?.name}
                      </div>
                      {qtn.customer?.gstin && (
                        <div className="text-[10px] text-slate-500 font-mono">
                          GSTIN: {qtn.customer.gstin}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 font-mono">
                      {formatCurrency(qtn.totalTaxableAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 font-mono">
                      {formatCurrency(qtn.totalGst)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 font-mono">
                      {formatCurrency(qtn.grandTotal)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <StatusBadge status={qtn.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onNavigate('quotation-detail', qtn.id)}
                          title="View / Print Quotation"
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {qtn.status !== 'CONVERTED' && (
                          <button
                            type="button"
                            onClick={() => onNavigate('new-quotation', qtn.id)}
                            title="Edit Quotation"
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => handleDuplicate(qtn)}
                          title="Duplicate Quotation"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        {qtn.status !== 'CONVERTED' && (
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => setConvertTarget(qtn)}
                            title="Convert to Tax Invoice"
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteId(qtn.id)}
                          title="Delete Quotation"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteId}
        title="Delete Quotation"
        message="Are you sure you want to permanently delete this quotation? This action cannot be undone."
        confirmLabel="Delete Quotation"
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteId(null)}
      />

      <ConfirmDialog
        isOpen={!!convertTarget}
        title="Convert Quotation to Tax Invoice"
        message={`Convert quotation ${convertTarget?.quotationNumber} into an official GST Tax Invoice? All customer details, HSN/SAC items, and tax calculations will be copied.`}
        confirmLabel="Convert to Invoice"
        isDestructive={false}
        onConfirm={handleConfirmConvert}
        onCancel={() => setConvertTarget(null)}
      />
    </div>
  );
};
