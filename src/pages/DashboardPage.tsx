import React, { useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import {
  IndianRupee,
  FileText,
  FileCheck2,
  Users,
  Truck,
  Clock,
  CheckCircle2,
  Plus,
  ArrowRight,
  Eye,
  TrendingUp,
  Loader2,
  AlertCircle,
  Wallet,
  BarChart3,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (page: string, id?: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const {
    invoices,
    quotations,
    isQuotationsLoading,
    quotationsError,
    customers,
    services,
    payments,
    companyDetails,
    getInvoicePaymentSummary,
  } = useBilling();

  // Core Financial Metrics from real application data
  const metrics = useMemo(() => {
    const activeInvoices = invoices.filter((inv) => inv.status !== 'draft');
    const totalRevenue = activeInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
    const totalTaxable = activeInvoices.reduce((sum, inv) => sum + inv.taxableAmount, 0);
    const totalGst = activeInvoices.reduce((sum, inv) => sum + inv.totalGstAmount, 0);

    let paidTotal = 0;
    let pendingTotal = 0;
    let paidCount = 0;
    let partiallyPaidCount = 0;
    let unpaidCount = 0;
    let overdueCount = 0;
    const draftCount = invoices.filter((inv) => inv.status === 'draft').length;

    activeInvoices.forEach((inv) => {
      const summary = getInvoicePaymentSummary(inv);
      paidTotal += summary.totalPaid;
      pendingTotal += summary.outstandingBalance;
      if (summary.paymentStatus === 'paid') {
        paidCount += 1;
      } else if (summary.paymentStatus === 'partially_paid') {
        partiallyPaidCount += 1;
      } else {
        unpaidCount += 1;
      }
      if (summary.isOverdue) {
        overdueCount += 1;
      }
    });

    const collectionRate =
      totalRevenue > 0 ? Math.min(100, Math.round((paidTotal / totalRevenue) * 100)) : 0;

    return {
      totalRevenue,
      totalTaxable,
      totalGst,
      paidTotal,
      pendingTotal,
      paidCount,
      partiallyPaidCount,
      unpaidCount,
      overdueCount,
      draftCount,
      activeInvoiceCount: activeInvoices.length,
      collectionRate,
    };
  }, [invoices, getInvoicePaymentSummary]);

  // Monthly Revenue vs Collection Chart Data (last 6 active months from actual invoices & payments)
  const monthlyChartData = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; billed: number; collected: number }
    >();

    const getMonthInfo = (dateStr: string) => {
      if (!dateStr || dateStr.length < 7) return null;
      const key = dateStr.slice(0, 7);
      const [y, m] = key.split('-').map(Number);
      if (!y || !m) return null;
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return { key, label: `${monthNames[(m - 1) % 12]} '${String(y).slice(-2)}` };
    };

    invoices
      .filter((inv) => inv.status !== 'draft')
      .forEach((inv) => {
        const info = getMonthInfo(inv.invoiceDate);
        if (!info) return;
        const existing = map.get(info.key) || { ...info, billed: 0, collected: 0 };
        existing.billed += inv.grandTotal;
        map.set(info.key, existing);
      });

    (payments || [])
      .filter((p) => p.status === 'active')
      .forEach((p) => {
        const info = getMonthInfo(p.paymentDate);
        if (!info) return;
        const existing = map.get(info.key) || { ...info, billed: 0, collected: 0 };
        existing.collected += p.amount;
        map.set(info.key, existing);
      });

    const sorted = Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-6);

    const maxVal = sorted.reduce(
      (max, item) => Math.max(max, item.billed, item.collected),
      1
    );

    return { items: sorted, maxVal };
  }, [invoices, payments]);

  // Quotation Status Summary
  const quotationSummary = useMemo(() => {
    const counts = {
      DRAFT: 0,
      SENT: 0,
      ACCEPTED: 0,
      CONVERTED: 0,
      REJECTED: 0,
      EXPIRED: 0,
    };
    let totalQuotedValue = 0;
    quotations.forEach((q) => {
      totalQuotedValue += q.grandTotal || 0;
      if (q.status in counts) {
        counts[q.status as keyof typeof counts] += 1;
      }
    });
    return { counts, totalQuotedValue };
  }, [quotations]);

  const recentInvoices = useMemo(() => invoices.slice(0, 5), [invoices]);

  const recentPayments = useMemo(
    () => (payments || []).filter((p) => p.status === 'active').slice(0, 5),
    [payments]
  );

  // Recent 3 quotations sorted newest first (preserving exact sorting logic)
  const recentQuotations = useMemo(() => {
    return [...quotations]
      .sort((a, b) => {
        const dateA = a.createdAt || a.quotationDate || '';
        const dateB = b.createdAt || b.quotationDate || '';
        if (dateB !== dateA) return dateB.localeCompare(dateA);
        return (b.quotationNumber || '').localeCompare(a.quotationNumber || '');
      })
      .slice(0, 3);
  }, [quotations]);

  return (
    <div className="space-y-6 pb-8">
      {/* Executive Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>GST BILLING SITE</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            {companyDetails.name || 'GST BILLING SITE'}
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl">
            Proprietor: <span className="font-semibold text-slate-700">{companyDetails.proprietor}</span>
            {' • '}GSTIN: <span className="font-mono font-semibold text-slate-700">{companyDetails.gstin}</span>
            {' • '}Location: <span className="font-medium text-slate-700">{companyDetails.city}, {companyDetails.state}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('payments')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
          >
            <Wallet className="w-4 h-4 text-slate-600" />
            <span>Payments</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-quotation')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs rounded-xl border border-slate-200 shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-blue-600" />
            <span>Create Quotation</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-invoice')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Invoice</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(metrics.totalRevenue)}
          subtitle={`Taxable: ${formatCurrency(metrics.totalTaxable)}`}
          icon={IndianRupee}
          color="blue"
          onClick={() => onNavigate('invoices')}
        />
        <StatCard
          title="Collected Amount"
          value={formatCurrency(metrics.paidTotal)}
          subtitle={`${metrics.collectionRate}% realization • ${metrics.paidCount} paid`}
          icon={CheckCircle2}
          color="emerald"
          onClick={() => onNavigate('payments')}
        />
        <StatCard
          title="Pending Payments"
          value={formatCurrency(metrics.pendingTotal)}
          subtitle={
            metrics.overdueCount > 0
              ? `${metrics.overdueCount} overdue • ${metrics.unpaidCount + metrics.partiallyPaidCount} open`
              : `${metrics.unpaidCount + metrics.partiallyPaidCount} open invoice(s)`
          }
          icon={Clock}
          color="amber"
          onClick={() => onNavigate('invoices')}
        />
        <StatCard
          title="Total Invoices"
          value={invoices.length}
          subtitle={`${metrics.activeInvoiceCount} issued • ${metrics.draftCount} draft`}
          icon={FileText}
          color="indigo"
          onClick={() => onNavigate('invoices')}
        />
      </div>

      {/* Secondary Operational & Financial Insights Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('reports')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Total GST Billed</p>
            <p className="text-base font-bold text-slate-900 font-mono truncate">{formatCurrency(metrics.totalGst)}</p>
          </div>
        </div>

        <div
          onClick={() => onNavigate('quotations')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Quotations</p>
            <p className="text-base font-bold text-slate-900 font-mono truncate">
              {quotations.length} <span className="text-xs font-sans font-normal text-slate-500">({quotationSummary.counts.CONVERTED} converted)</span>
            </p>
          </div>
        </div>

        <div
          onClick={() => onNavigate('customers')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Active Clients</p>
            <p className="text-base font-bold text-slate-900 font-mono truncate">{customers.length}</p>
          </div>
        </div>

        <div
          onClick={() => onNavigate('services')}
          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs flex items-center gap-3.5 cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="p-2.5 bg-slate-100 text-slate-700 rounded-xl border border-slate-200">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">Services & Fleet</p>
            <p className="text-base font-bold text-slate-900 font-mono truncate">{services.length}</p>
          </div>
        </div>
      </div>

      {/* Revenue & Collection Overview + Status Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Revenue & Collection Trajectory Chart (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                <span>Revenue & Collection Overview</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Monthly billed turnover vs. verified cash collections
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600" />
                Billed Revenue
              </span>
              <span className="flex items-center gap-1.5 text-slate-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                Collected
              </span>
            </div>
          </div>

          {monthlyChartData.items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Issue your first tax invoice to visualize monthly revenue and collection trends.
            </div>
          ) : (
            <div className="pt-6 pb-2">
              <div className="grid grid-cols-6 gap-3 items-end h-44 px-2 border-b border-slate-100">
                {monthlyChartData.items.map((item) => {
                  const billedPct = Math.max(
                    6,
                    Math.round((item.billed / monthlyChartData.maxVal) * 100)
                  );
                  const collectedPct =
                    item.collected > 0
                      ? Math.max(6, Math.round((item.collected / monthlyChartData.maxVal) * 100))
                      : 0;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-col items-center h-full justify-end group"
                    >
                      <div className="w-full flex items-end justify-center gap-1.5 h-36">
                        <div
                          style={{ height: `${billedPct}%` }}
                          title={`Billed (${item.label}): ${formatCurrency(item.billed)}`}
                          className="w-4 sm:w-5 bg-blue-600 hover:bg-blue-700 rounded-t-md transition-all"
                        />
                        <div
                          style={{ height: `${collectedPct}%` }}
                          title={`Collected (${item.label}): ${formatCurrency(item.collected)}`}
                          className="w-4 sm:w-5 bg-emerald-500 hover:bg-emerald-600 rounded-t-md transition-all"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-6 gap-3 pt-2 px-2 text-center">
                {monthlyChartData.items.map((item) => (
                  <div key={item.key} className="text-[11px] font-medium text-slate-500 truncate">
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Collection Realization Progress Footer */}
          <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">Overall Collection Realization</span>
              <span className="font-mono font-bold text-slate-900">{metrics.collectionRate}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${metrics.collectionRate}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Invoice Status Summary & Quotation Status Summary */}
        <div className="lg:col-span-5 grid grid-cols-1 gap-5">
          {/* Invoice Status Summary */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Invoice Status Summary</h3>
                <p className="text-xs text-slate-500">Settlement distribution across {invoices.length} invoices</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Full Report</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Paid</p>
                <p className="text-lg font-bold font-mono text-emerald-900 mt-0.5">{metrics.paidCount}</p>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100">
                <p className="text-[10px] font-bold uppercase text-blue-700">Partial</p>
                <p className="text-lg font-bold font-mono text-blue-900 mt-0.5">{metrics.partiallyPaidCount}</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100">
                <p className="text-[10px] font-bold uppercase text-amber-700">Unpaid</p>
                <p className="text-lg font-bold font-mono text-amber-900 mt-0.5">{metrics.unpaidCount}</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100">
                <p className="text-[10px] font-bold uppercase text-rose-700">Overdue</p>
                <p className="text-lg font-bold font-mono text-rose-900 mt-0.5">{metrics.overdueCount}</p>
              </div>
            </div>
          </div>

          {/* Quotation Status Summary */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Quotation Status Summary</h3>
                <p className="text-xs text-slate-500">
                  Pipeline value: <span className="font-mono font-semibold text-slate-700">{formatCurrency(quotationSummary.totalQuotedValue)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('quotations')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Pipeline</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase text-slate-500">Draft</p>
                <p className="text-lg font-bold font-mono text-slate-800 mt-0.5">{quotationSummary.counts.DRAFT}</p>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100">
                <p className="text-[10px] font-bold uppercase text-blue-700">Sent</p>
                <p className="text-lg font-bold font-mono text-blue-900 mt-0.5">{quotationSummary.counts.SENT}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Accepted</p>
                <p className="text-lg font-bold font-mono text-emerald-900 mt-0.5">{quotationSummary.counts.ACCEPTED}</p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100">
                <p className="text-[10px] font-bold uppercase text-indigo-700">Converted</p>
                <p className="text-lg font-bold font-mono text-indigo-900 mt-0.5">{quotationSummary.counts.CONVERTED}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Tax Invoices & Recent Payments Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Tax Invoices (7 cols) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Tax Invoices</h2>
              <p className="text-xs text-slate-500">Latest machinery rental and earthwork bills</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              <span>View All Invoices</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-xs flex-1 flex flex-col items-center justify-center">
              <p>No invoices created yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('new-invoice')}
                className="mt-2 text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                Create your first GST invoice
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Customer / Company</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentInvoices.map((inv) => {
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
                          {formatDate(inv.invoiceDate)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 truncate max-w-[180px]">
                            {inv.customer?.companyName || inv.customer?.name}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 font-mono">
                          {formatCurrency(inv.grandTotal)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <StatusBadge status={summary.displayStatus} />
                        </td>
                        <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onNavigate('invoice-detail', inv.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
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

        {/* Recent Payments (5 cols) */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Payments</h2>
              <p className="text-xs text-slate-500">Latest verified customer collections</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              <span>All Payments</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {recentPayments.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-xs flex-1 flex flex-col items-center justify-center">
              <Wallet className="w-7 h-7 text-slate-300 mb-2" />
              <p>No payment receipts recorded yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('payments')}
                className="mt-2 text-blue-600 font-semibold hover:underline cursor-pointer"
              >
                Open Payments Ledger
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPayments.map((payment) => (
                <div
                  key={payment.id}
                  onClick={() => onNavigate('invoice-detail', payment.invoiceId)}
                  className="p-4 hover:bg-blue-50/30 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold font-mono text-slate-900">
                        {payment.receiptNumber}
                      </span>
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 rounded-md">
                        {payment.paymentMethod}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 truncate mt-0.5">
                      {payment.customerName}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDate(payment.paymentDate)} • Inv {payment.invoiceNumber}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold font-mono text-emerald-700">
                      +{formatCurrency(payment.amount)}
                    </p>
                    <span className="text-[10px] font-semibold text-emerald-600">Verified</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Quotations Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Quotations</h2>
            <p className="text-xs text-slate-500">Latest machinery rental and earthworks quotations</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('quotations')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            <span>View All Quotations</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {isQuotationsLoading ? (
          <div className="p-10 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            <span>Loading recent quotations...</span>
          </div>
        ) : quotationsError ? (
          <div className="p-8 flex flex-col items-center justify-center gap-2 text-center">
            <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800">Unable to load recent quotations</p>
            <p className="text-xs text-slate-500 max-w-md">{quotationsError}</p>
          </div>
        ) : recentQuotations.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            <p>No quotations created yet.</p>
            <button
              type="button"
              onClick={() => onNavigate('new-quotation')}
              className="mt-2 text-blue-600 font-semibold hover:underline cursor-pointer"
            >
              Create your first quotation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Quotation #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Customer / Company</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4">Valid Until</th>
                  <th className="py-3.5 px-4 text-right">Grand Total</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recentQuotations.map((qtn) => (
                  <tr
                    key={qtn.id}
                    className="hover:bg-blue-50/30 transition-colors cursor-pointer"
                    onClick={() => onNavigate('quotation-detail', qtn.id)}
                  >
                    <td className="py-3.5 px-4 font-bold text-slate-900 font-mono">
                      {qtn.quotationNumber}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {formatDate(qtn.quotationDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {qtn.customer?.companyName || qtn.customer?.name}
                      </div>
                      <div className="text-[11px] text-slate-500">{qtn.customer?.city}</div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <StatusBadge status={qtn.status} />
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {qtn.validUntil ? formatDate(qtn.validUntil) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 font-mono">
                      {formatCurrency(qtn.grandTotal)}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onNavigate('quotation-detail', qtn.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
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
