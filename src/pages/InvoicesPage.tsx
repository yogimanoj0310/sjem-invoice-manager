import React, { useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { useToast } from '../contexts/ToastContext';
import { appRoutes } from '../utils/routes';
import { 
  PlusCircle, 
  Search, 
  FileText, 
  Eye, 
  Trash2, 
  Filter,
  CheckCircle2
} from 'lucide-react';

interface InvoicesPageProps {
  onNavigate: (path: string) => void;
}

export const InvoicesPage: React.FC<InvoicesPageProps> = ({ onNavigate }) => {
  const { invoices, deleteInvoice, updateInvoice } = useBilling();
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filtered = invoices.filter((inv) => {
    const matchesSearch =
      inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.customer?.companyName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inv.customer?.name || '').toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    try {
      await deleteInvoice(deleteTargetId);
      showToast('Invoice deleted successfully', 'success');
    } catch (err) {
      showToast('Failed to delete invoice', 'error');
    } finally {
      setDeleteTargetId(null);
    }
  };

  const handleStatusToggle = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === 'paid' ? 'pending' : 'paid';
    await updateInvoice(id, { status: newStatus as any });
    showToast(`Invoice marked as ${newStatus}`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
            GST Tax Invoices
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manage, filter, and print official A4 tax invoices for earthmoving contracts.
          </p>
        </div>
        <button
          onClick={() => onNavigate(appRoutes.newInvoice)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Create New Invoice</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            placeholder="Search by invoice number or client name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-neutral-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Invoices List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No Invoices Found"
          description={searchTerm ? "No tax invoices match your search query." : "You haven't issued any invoices yet."}
          actionText="Create First Invoice"
          onAction={() => onNavigate(appRoutes.newInvoice)}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold border-b border-neutral-200">
                <tr>
                  <th className="p-3.5">Invoice #</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Customer / Company</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Taxable</th>
                  <th className="p-3.5 text-right">GST Taxes</th>
                  <th className="p-3.5 text-right">Grand Total</th>
                  <th className="p-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-neutral-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="p-3.5 text-neutral-600">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="p-3.5">
                      <p className="font-bold text-neutral-900">{inv.customer?.companyName || inv.customer?.name}</p>
                      <p className="text-[11px] text-neutral-500">{inv.customer?.city}, {inv.customer?.state}</p>
                    </td>
                    <td className="p-3.5">
                      <button
                        onClick={() => handleStatusToggle(inv.id, inv.status)}
                        className="cursor-pointer hover:opacity-80"
                        title="Click to toggle Paid/Pending"
                      >
                        <StatusBadge status={inv.status} />
                      </button>
                    </td>
                    <td className="p-3.5 text-right font-mono text-neutral-700">
                      {formatCurrency(inv.taxableAmount)}
                    </td>
                    <td className="p-3.5 text-right font-mono text-neutral-700">
                      {formatCurrency(inv.totalGstAmount)}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-amber-700">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => onNavigate(appRoutes.invoice(inv.id))}
                          className="p-1.5 text-neutral-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer"
                          title="View / Print Tax Invoice"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(inv.id)}
                          className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Delete Invoice"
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

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={!!deleteTargetId}
        title="Delete Tax Invoice"
        message="Are you sure you want to delete this invoice? This action cannot be undone."
        confirmLabel="Delete Invoice"
        isDestructive={true}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};
