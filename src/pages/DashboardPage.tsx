import React from 'react';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { 
  FileText, 
  IndianRupee, 
  Users, 
  Clock, 
  PlusCircle, 
  ArrowUpRight,
  Truck,
  TrendingUp
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { invoices, customers, services } = useBilling();

  const totalInvoiced = invoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const totalGst = invoices.reduce((acc, inv) => acc + (inv.totalGstAmount || 0), 0);
  const pendingInvoices = invoices.filter((inv) => inv.status === 'pending');
  const pendingAmount = pendingInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const paidInvoices = invoices.filter((inv) => inv.status === 'paid');
  const paidAmount = paidInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);

  const recentInvoices = [...invoices]
    .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime())
    .slice(0, 5);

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
            onClick={() => onNavigate('new-invoice')}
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
          subtitle={`${invoices.length} invoices generated`}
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
          subtitle={`${pendingInvoices.length} unpaid invoices`}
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
          onClick={() => onNavigate('new-invoice')}
          className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:bg-amber-500/15 transition-colors"
        >
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-amber-950">Generate GST Invoice</h4>
            <p className="text-xs text-amber-800/80">A4 Tax Invoice with CGST/SGST & SAC 9973</p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-amber-700" />
        </div>

        <div 
          onClick={() => onNavigate('customers')}
          className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 flex items-center justify-between cursor-pointer hover:bg-blue-500/15 transition-colors"
        >
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-blue-950">Manage Clients</h4>
            <p className="text-xs text-blue-800/80">Client addresses, GSTIN & site locations</p>
          </div>
          <ArrowUpRight className="w-5 h-5 text-blue-700" />
        </div>

        <div 
          onClick={() => onNavigate('services')}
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
            onClick={() => onNavigate('invoices')}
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
                      {inv.invoiceNumber}
                    </td>
                    <td className="p-3.5 text-neutral-600">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="p-3.5 font-medium text-neutral-800">
                      {inv.customer?.companyName || inv.customer?.name || 'Customer'}
                    </td>
                    <td className="p-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="p-3.5 text-right font-mono text-neutral-700">
                      {formatCurrency(inv.taxableAmount)}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-amber-700">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        onClick={() => onNavigate('invoice-detail', inv.id)}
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
    </div>
  );
};
