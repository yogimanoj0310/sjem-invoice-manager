import React from 'react';
import { useBilling } from '../contexts/BillingContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Eye,
  FileText,
  FileCheck2,
  Plus,
} from 'lucide-react';

interface CustomerDetailPageProps {
  customerId?: string;
  onNavigate: (page: string, id?: string) => void;
}

export const CustomerDetailPage: React.FC<CustomerDetailPageProps> = ({
  customerId,
  onNavigate,
}) => {
  const {
    getCustomerById,
    invoices,
    quotations,
    getInvoicePaymentSummary,
  } = useBilling();

  const customer = customerId ? getCustomerById(customerId) : undefined;

  if (!customer) {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
        <p className="text-slate-600 font-semibold">Customer not found.</p>
        <button
          onClick={() => onNavigate('customers')}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl cursor-pointer"
        >
          Back to Customers
        </button>
      </div>
    );
  }

  const customerInvoices = invoices.filter((inv) => inv.customerId === customer.id);
  const customerQuotations = quotations.filter((qtn) => qtn.customerId === customer.id);
  const activeCustomerInvoices = customerInvoices.filter((inv) => inv.status !== 'draft');

  const totalBilled = activeCustomerInvoices.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const totalPaid = activeCustomerInvoices.reduce(
    (acc, inv) => acc + getInvoicePaymentSummary(inv).totalPaid,
    0
  );
  const totalPending = activeCustomerInvoices.reduce(
    (acc, inv) => acc + getInvoicePaymentSummary(inv).outstandingBalance,
    0
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('customers')}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{customer.companyName}</h1>
            <p className="text-xs text-slate-500">
              Customer Account Ledger, Invoices & Quotations History
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('new-quotation')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-blue-600" />
            <span>New Quotation</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-invoice')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Invoice</span>
          </button>
        </div>
      </div>

      {/* Customer Info & Financial Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{customer.companyName}</h3>
              <p className="text-slate-500">Contact: {customer.name}</p>
            </div>
          </div>
          <div className="pt-2 space-y-2 text-slate-600 border-t border-slate-100">
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                {customer.address}, {customer.city}, {customer.state} ({customer.stateCode}){' '}
                {customer.pincode}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-slate-400" />
              <span>{customer.phone}</span>
            </p>
            {customer.email && (
              <p className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400" />
                <span>{customer.email}</span>
              </p>
            )}
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono font-bold text-slate-800">
              GSTIN: {customer.gstin || 'Unregistered'}
            </span>
            {customer.pan && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono font-semibold text-slate-700">
                PAN: {customer.pan}
              </span>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Billed
            </span>
            <p className="text-2xl font-extrabold text-slate-900 font-mono mt-2">
              {formatCurrency(totalBilled)}
            </p>
            <span className="text-xs text-slate-500 mt-1">
              {customerInvoices.length} total invoice(s)
            </span>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Paid Amount
            </span>
            <p className="text-2xl font-extrabold text-emerald-700 font-mono mt-2">
              {formatCurrency(totalPaid)}
            </p>
            <span className="text-xs text-slate-500 mt-1">Settled bills</span>
          </div>
          <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-600">
              Balance Due
            </span>
            <p className="text-2xl font-extrabold text-rose-700 font-mono mt-2">
              {formatCurrency(totalPending)}
            </p>
            <span className="text-xs text-slate-500 mt-1">Pending receivables</span>
          </div>
        </div>
      </div>

      {/* Invoice History Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Invoice History</h2>
            <span className="px-2 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-700 rounded-full">
              {customerInvoices.length}
            </span>
          </div>
        </div>

        {customerInvoices.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs">
            No invoices found for this customer.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Site / Vehicle</th>
                  <th className="py-3.5 px-4 text-right">Taxable</th>
                  <th className="py-3.5 px-4 text-right">GST</th>
                  <th className="py-3.5 px-4 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerInvoices.map((inv) => {
                  const summary = getInvoicePaymentSummary(inv);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => onNavigate('invoice-detail', inv.id)}
                      className="hover:bg-blue-50/30 cursor-pointer"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {formatDate(inv.invoiceDate)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {inv.siteLocation || inv.vehicleNumber || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        {formatCurrency(inv.taxableAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        {formatCurrency(inv.totalGstAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <StatusBadge status={summary.displayStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onNavigate('invoice-detail', inv.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quotation History Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-bold text-slate-900">Quotation History</h2>
            <span className="px-2 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-700 rounded-full">
              {customerQuotations.length}
            </span>
          </div>
        </div>

        {customerQuotations.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs">
            No quotations found for this customer.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Quotation #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Valid Until</th>
                  <th className="py-3.5 px-4 text-right">Taxable</th>
                  <th className="py-3.5 px-4 text-right">GST</th>
                  <th className="py-3.5 px-4 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerQuotations.map((qtn) => (
                  <tr
                    key={qtn.id}
                    onClick={() => onNavigate('quotation-detail', qtn.id)}
                    className="hover:bg-blue-50/30 cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {qtn.quotationNumber}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {formatDate(qtn.quotationDate)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {qtn.validUntil ? formatDate(qtn.validUntil) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      {formatCurrency(qtn.totalTaxableAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      {formatCurrency(qtn.totalGst)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(qtn.grandTotal)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <StatusBadge status={qtn.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onNavigate('quotation-detail', qtn.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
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
