import React, { useRef, useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { QuotationStatus } from '../types';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { isQuotationConverted } from '../utils/quotationStatus';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { appRoutes } from '../utils/routes';
import { ArrowRightLeft, Copy, Edit, Eye, FileText, Filter, PlusCircle, Printer, Search, Trash2 } from 'lucide-react';

interface QuotationsPageProps {
  onNavigate: (path: string) => void;
}

const statuses: QuotationStatus[] = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED'];

export const QuotationsPage: React.FC<QuotationsPageProps> = ({ onNavigate }) => {
  const { quotations, deleteQuotation } = useBilling();
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const deletingRef = useRef(false);

  const filtered = quotations.filter((quotation) => {
    const matchesSearch = quotation.quotationNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (quotation.customer.companyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      quotation.customer.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch && (statusFilter === 'all' || quotation.status === statusFilter);
  });

  const handleDelete = async () => {
    if (!deleteTargetId || deletingRef.current) return;
    deletingRef.current = true;
    try {
      await deleteQuotation(deleteTargetId);
      showToast('Quotation deleted', 'success');
    } catch (error) {
      console.error('Failed to delete quotation:', error);
      showToast('Failed to delete quotation', 'error');
    } finally {
      deletingRef.current = false;
      setDeleteTargetId(null);
    }
  };

  const statusClass = (status: QuotationStatus) => {
    if (status === 'ACCEPTED') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (status === 'REJECTED' || status === 'EXPIRED') return 'bg-rose-50 text-rose-800 border-rose-200';
    if (status === 'CONVERTED') return 'bg-sky-50 text-sky-800 border-sky-200';
    if (status === 'SENT') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-neutral-100 text-neutral-700 border-neutral-200';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">Quotations</h1>
          <p className="text-xs text-neutral-500 mt-0.5">Prepare and track customer estimates before invoicing.</p>
        </div>
        <button onClick={() => onNavigate(appRoutes.newQuotation)} className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer">
          <PlusCircle className="w-4 h-4" />
          <span>Create Quotation</span>
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input type="text" placeholder="Search by quotation number or client..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} className="w-full pl-10 pr-4 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-neutral-400" />
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 outline-none">
            <option value="all">All Statuses</option>
            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No Quotations Found"
          description={searchTerm ? 'No quotations match your search.' : 'No quotations have been created yet.'}
          actionText="Create Quotation"
          onAction={() => onNavigate(appRoutes.newQuotation)}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold border-b border-neutral-200">
                <tr>
                  <th className="p-3.5">Quotation No.</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Valid Until</th>
                  <th className="p-3.5 text-right">Amount</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((quotation) => {
                  const displayStatus = isQuotationConverted(quotation) ? 'CONVERTED' : quotation.status;
                  return (
                  <tr key={quotation.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-neutral-900">{quotation.quotationNumber}</td>
                    <td className="p-3.5 text-neutral-600">{formatDate(quotation.quotationDate)}</td>
                    <td className="p-3.5">
                      <p className="font-bold text-neutral-900">{quotation.customer.companyName || quotation.customer.name}</p>
                      <p className="text-[11px] text-neutral-500">{quotation.customer.city}, {quotation.customer.state}</p>
                    </td>
                    <td className="p-3.5 text-neutral-600">{formatDate(quotation.validUntil)}</td>
                    <td className="p-3.5 text-right font-mono font-bold text-amber-700">{formatCurrency(quotation.grandTotal)}</td>
                    <td className="p-3.5"><span className={`inline-flex px-2 py-1 border rounded-lg text-[10px] font-bold ${statusClass(displayStatus)}`}>{displayStatus}</span></td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => onNavigate(appRoutes.quotation(quotation.id))} className="p-1.5 text-neutral-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer" title="View quotation"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => onNavigate(appRoutes.editQuotation(quotation.id))} disabled={isQuotationConverted(quotation)} className="p-1.5 text-neutral-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer disabled:opacity-40" title="Edit quotation"><Edit className="w-4 h-4" /></button>
                        <button onClick={() => onNavigate(appRoutes.duplicateQuotation(quotation.id))} className="p-1.5 text-neutral-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer" title="Duplicate quotation"><Copy className="w-4 h-4" /></button>
                        <button onClick={() => onNavigate(appRoutes.printQuotation(quotation.id))} className="p-1.5 text-neutral-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer" title="Print / Save as PDF"><Printer className="w-4 h-4" /></button>
                        <button onClick={() => onNavigate(appRoutes.convertQuotation(quotation.id))} disabled={isQuotationConverted(quotation)} className="p-1.5 text-neutral-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer disabled:opacity-40" title="Convert to invoice"><ArrowRightLeft className="w-4 h-4" /></button>
                        <button onClick={() => setDeleteTargetId(quotation.id)} className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" title="Delete quotation"><Trash2 className="w-4 h-4" /></button>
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

      <ConfirmDialog
        isOpen={!!deleteTargetId}
        title="Delete Quotation"
        message="Are you sure you want to permanently delete this quotation? Related customers, services, and invoices will not be changed."
        confirmLabel="Delete Quotation"
        isDestructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
