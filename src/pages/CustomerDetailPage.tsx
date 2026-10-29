import React from 'react';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { StatusBadge } from '../components/ui/StatusBadge';
import { appRoutes } from '../utils/routes';
import { ArrowLeft, Building, MapPin, Phone, Mail, FileText, PlusCircle } from 'lucide-react';

interface CustomerDetailPageProps {
  customerId: string;
  onNavigate: (path: string) => void;
}

export const CustomerDetailPage: React.FC<CustomerDetailPageProps> = ({ customerId, onNavigate }) => {
  const { getCustomerById, invoices } = useBilling();
  const customer = getCustomerById(customerId);

  if (!customer) {
    return (
      <div className="text-center py-16 space-y-3">
        <p className="text-sm font-semibold text-neutral-600">Client not found.</p>
        <button
          onClick={() => onNavigate(appRoutes.customers)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Clients
        </button>
      </div>
    );
  }

  const clientInvoices = invoices.filter((inv) => inv.customerId === customer.id);
  const totalBilled = clientInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const paidBilled = clientInvoices.filter((inv) => inv.status === 'paid').reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const pendingBilled = clientInvoices.filter((inv) => inv.status === 'pending').reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate(appRoutes.customers)}
            className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
              {customer.companyName || customer.name}
            </h1>
            <p className="text-xs text-neutral-500">
              GSTIN: <span className="font-mono font-bold text-neutral-700">{customer.gstin || 'Unregistered'}</span>
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigate(appRoutes.newInvoice)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Invoice for this Client</span>
        </button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80">
          <p className="text-xs text-neutral-500 font-semibold uppercase">Total Billed</p>
          <p className="text-xl font-bold text-neutral-900 mt-1">{formatCurrency(totalBilled)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80">
          <p className="text-xs text-neutral-500 font-semibold uppercase">Paid Received</p>
          <p className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(paidBilled)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/80">
          <p className="text-xs text-neutral-500 font-semibold uppercase">Pending Due</p>
          <p className="text-xl font-bold text-rose-700 mt-1">{formatCurrency(pendingBilled)}</p>
        </div>
      </div>

      {/* Details Box */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-3 text-xs">
        <h3 className="font-bold text-sm text-neutral-900">Registered Address & Contact</h3>
        <p className="text-neutral-700">{customer.address}, {customer.city}, {customer.state} - {customer.pincode || customer.stateCode}</p>
        <p className="text-neutral-600">Phone: {customer.phone} {customer.email && `• Email: ${customer.email}`}</p>
      </div>

      {/* Invoice History */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-neutral-100">
          <h3 className="text-sm font-bold text-neutral-900">Billing & Invoice History</h3>
        </div>
        {clientInvoices.length === 0 ? (
          <div className="p-8 text-center text-neutral-400 text-xs">
            No invoices generated for this client yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold border-b border-neutral-200">
                <tr>
                  <th className="p-3.5">Invoice #</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Taxable Amount</th>
                  <th className="p-3.5 text-right">Grand Total</th>
                  <th className="p-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {clientInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-50">
                    <td className="p-3.5 font-mono font-bold text-neutral-900">
                      {inv.invoiceNumber || <span className="text-amber-700 italic font-sans font-normal text-[11px]">Unnumbered (Review)</span>}
                    </td>
                    <td className="p-3.5 text-neutral-600">
                      {formatDate(inv.invoiceDate) || <span className="text-amber-700 italic font-sans font-normal text-[11px]">No Date (Review)</span>}
                    </td>
                    <td className="p-3.5"><StatusBadge status={inv.status} /></td>
                    <td className="p-3.5 text-right font-mono">{formatCurrency(inv.taxableAmount)}</td>
                    <td className="p-3.5 text-right font-mono font-bold text-amber-700">{formatCurrency(inv.grandTotal)}</td>
                    <td className="p-3.5 text-center">
                      <button
                        onClick={() => onNavigate(appRoutes.invoice(inv.id))}
                        className="text-amber-600 hover:text-amber-800 font-semibold"
                      >
                        View / Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
