import React from 'react';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { isQuotationConverted } from '../utils/quotationStatus';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { appRoutes } from '../utils/routes';
import { QuotationStatus } from '../types';
import { 
  FileText, 
  IndianRupee, 
  Users, 
  Clock, 
  PlusCircle, 
  ArrowUpRight,
  Truck,
  TrendingUp,
  Loader2,
  AlertCircle
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (path: string) => void;
}

interface QuotationStatusBadgeProps {
  status: QuotationStatus | string;
}

const QuotationStatusBadge: React.FC<QuotationStatusBadgeProps> = ({ status }) => {
  const normalized = status.toUpperCase();

  switch (normalized) {
    case 'ACCEPTED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
          <span className="w-1.5 h-1.5 mr-1.5 bg-emerald-500 rounded-full"></span>
          Accepted
        </span>
      );
    case 'SENT':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
          <span className="w-1.5 h-1.5 mr-1.5 bg-amber-500 rounded-full"></span>
          Sent
        </span>
      );
    case 'CONVERTED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 border border-sky-200">
          <span className="w-1.5 h-1.5 mr-1.5 bg-sky-500 rounded-full"></span>
          Converted
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
          <span className="w-1.5 h-1.5 mr-1.5 bg-rose-500 rounded-full"></span>
          Rejected
        </span>
      );
    case 'EXPIRED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-stone-100 text-stone-700 border border-stone-300">
          <span className="w-1.5 h-1.5 mr-1.5 bg-stone-400 rounded-full"></span>
          Expired
        </span>
      );
    case 'DRAFT':
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          <span className="w-1.5 h-1.5 mr-1.5 bg-slate-400 rounded-full"></span>
          Draft
        </span>
      );
  }
};

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const {
    invoices,
    quotations,
    isQuotationsLoading,
    quotationsError,
    customers,
    services,
    getInvoicePaymentSummary,
  } = useBilling();

  // Official issued invoices (draft/review records strictly excluded from outward revenue & customer receivables)
  const officialInvoices = invoices.filter((inv) => inv.status !== 'draft');
  const totalInvoiced = officialInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const totalGst = officialInvoices.reduce((acc, inv) => acc + (inv.totalGstAmount || 0), 0);

  // Compute pending receivables from verified invoice balances (excluding drafts)
  const invoiceSummaries = officialInvoices.map((inv) => ({
    invoice: inv,
    summary: typeof getInvoicePaymentSummary === 'function'
      ? getInvoicePaymentSummary(inv.id)
      : {
          totalPaid: inv.status === 'paid' ? (inv.grandTotal || 0) : 0,
          outstandingBalance: inv.status === 'paid' ? 0 : (inv.grandTotal || 0),
          paymentStatus: (inv.status === 'paid' ? 'paid' : 'unpaid') as any,
          isOverdue: false,
          displayStatus: (inv.status || 'unpaid') as any,
          payments: [],
        },
  }));
  const pendingAmount = invoiceSummaries.reduce((acc, { summary }) => acc + summary.outstandingBalance, 0);
  const pendingCount = invoiceSummaries.filter(({ summary }) => summary.outstandingBalance > 0).length;

  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.invoiceDate || 0).getTime() - new Date(a.invoiceDate || 0).getTime())
    .slice(0, 5);

  const recentQuotations = [...quotations]
    .sort((a, b) => {
      const timeB = new Date(b.quotationDate || b.createdAt || 0).getTime();
      const timeA = new Date(a.quotationDate || a.createdAt || 0).getTime();
      if (timeB !== timeA) return timeB - timeA;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    })
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Top Welcome Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
            Billing Overview & Analytics
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Real-time tax tracking, receivables, and earthmoving rental metrics.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigate(appRoutes.newInvoice)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-amber-600/20 transition-all cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Tax Invoice</span>
          </button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Billed Revenue"
          value={formatCurrency(totalInvoiced)}
          subtitle={`${officialInvoices.length} official invoice${officialInvoices.length !== 1 ? 's' : ''}`}
          icon={IndianRupee}
          color="amber"
        />
        <StatCard
          title="Total GST Collected"
          value={formatCurrency(totalGst)}
          subtitle="CGST + SGST (SAC 9973)"
          icon={TrendingUp}
          color="blue"
        />
        <StatCard
          title="Pending Receivables"
          value={formatCurrency(pendingAmount)}
          subtitle={`${pendingCount} unpaid / pending balance`}
          icon={Clock}
          color="rose"
        />
        <StatCard
          title="Active Clients"
          value={customers.length}
          subtitle={`${services.length} catalog services`}
          icon={Users}
          color="emerald"
        />
      </div>

      {/* Quick Access & Machinery catalog shortcuts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div 
          onClick={() => onNavigate(appRoutes.newInvoice)}
          className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:bg-amber-500/15 transition-colors"
        >
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-amber-950">Generate GST Invoice</h4>
            <p className="text-xs text-amber-800/80">A4 Tax Invoice with CGST/SGST & SAC 9973</p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-amber-700" />
        </div>

        <div 
          onClick={() => onNavigate(appRoutes.customers)}
          className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:bg-blue-500/15 transition-colors"
        >
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-blue-950">Manage Clients</h4>
            <p className="text-xs text-blue-800/80">Client addresses, GSTIN & site locations</p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-blue-700" />
        </div>

        <div 
          onClick={() => onNavigate(appRoutes.services)}
          className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:bg-emerald-500/15 transition-colors"
        >
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-emerald-950">Services & Rates</h4>
            <p className="text-xs text-emerald-800/80">Configure machinery tariffs & rental units</p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-emerald-700" />
        </div>
      </div>

      {/* Recent Invoices Table */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Recent Tax Invoices</h3>
            <p className="text-xs text-neutral-500">Latest heavy machinery billing records</p>
          </div>
          <button
            onClick={() => onNavigate(appRoutes.invoices)}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700 cursor-pointer"
          >
            View All Invoices
          </button>
        </div>

        {recentInvoices.length === 0 ? (
          <div className="p-12 text-center text-neutral-400 text-xs">
            No invoices generated yet. Click &quot;New Tax Invoice&quot; to issue your first bill.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold border-b border-neutral-200">
                <tr>
                  <th className="p-3.5">Invoice #</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Customer / Company</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Taxable Amount</th>
                  <th className="p-3.5 text-right">Grand Total</th>
                  <th className="p-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {recentInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-50/70 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-neutral-900">
                      {inv.invoiceNumber || <span className="text-amber-700 italic font-sans font-normal text-[11px]">Unnumbered (Review)</span>}
                    </td>
                    <td className="p-3.5 text-neutral-600">
                      {formatDate(inv.invoiceDate) || <span className="text-amber-700 italic font-sans font-normal text-[11px]">No Date (Review)</span>}
                    </td>
                    <td className="p-3.5 font-medium text-neutral-800">
                      {inv.customer?.companyName || inv.customer?.name || 'Customer'}
                    </td>
                    <td className="p-3.5">
                      <StatusBadge status={typeof getInvoicePaymentSummary === 'function' ? getInvoicePaymentSummary(inv.id).displayStatus : inv.status} />
                    </td>
                    <td className="p-3.5 text-right font-mono text-neutral-700">
                      {formatCurrency(inv.taxableAmount)}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-amber-700">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        onClick={() => onNavigate(appRoutes.invoice(inv.id))}
                        className="text-amber-600 hover:text-amber-800 font-semibold text-xs cursor-pointer"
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

      {/* Recent Quotations Table */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-neutral-900">Recent Quotations</h3>
            <p className="text-xs text-neutral-500">Latest machinery rental and earthworks quotations</p>
          </div>
          <button
            onClick={() => onNavigate(appRoutes.quotations)}
            className="text-xs font-semibold text-amber-600 hover:text-amber-700 cursor-pointer"
          >
            View All Quotations
          </button>
        </div>

        {isQuotationsLoading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-2 text-neutral-400 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
            <span>Loading recent quotations...</span>
          </div>
        ) : quotationsError ? (
          <div className="p-8 text-center text-xs text-rose-600 bg-rose-50/40">
            <AlertCircle className="w-5 h-5 mx-auto mb-1 text-rose-500" />
            <p className="font-semibold">Unable to load recent quotations</p>
            <p className="text-neutral-500 text-[11px] mt-0.5">{quotationsError}</p>
          </div>
        ) : recentQuotations.length === 0 ? (
          <div className="p-12 text-center text-neutral-400 text-xs">
            No quotations created yet.{' '}
            <button
              onClick={() => onNavigate(appRoutes.newQuotation)}
              className="text-amber-600 hover:text-amber-700 font-semibold underline cursor-pointer"
            >
              Create your first quotation
            </button>
            {' '}to prepare machinery rental estimates.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold border-b border-neutral-200">
                <tr>
                  <th className="p-3.5">Quotation #</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Customer / Company</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Valid Until</th>
                  <th className="p-3.5 text-right">Grand Total</th>
                  <th className="p-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {recentQuotations.map((quotation) => {
                  const displayStatus = isQuotationConverted(quotation) ? 'CONVERTED' : quotation.status;
                  return (
                    <tr key={quotation.id} className="hover:bg-neutral-50/70 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-neutral-900">
                        {quotation.quotationNumber}
                      </td>
                      <td className="p-3.5 text-neutral-600">
                        {formatDate(quotation.quotationDate)}
                      </td>
                      <td className="p-3.5 font-medium text-neutral-800">
                        {quotation.customer?.companyName || quotation.customer?.name || 'Customer'}
                      </td>
                      <td className="p-3.5">
                        <QuotationStatusBadge status={displayStatus} />
                      </td>
                      <td className="p-3.5 text-neutral-600">
                        {formatDate(quotation.validUntil)}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-amber-700">
                        {formatCurrency(quotation.grandTotal)}
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={() => onNavigate(appRoutes.quotation(quotation.id))}
                          className="text-amber-600 hover:text-amber-800 font-semibold text-xs cursor-pointer"
                        >
                          View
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
    </div>
  );
};
