import React from 'react';
import { BusinessOverviewKPIs, CompanyFilterOption, DateRange } from '../../utils/reportCalculations';
import { formatCurrency } from '../../utils/currency';
import { StatCard } from '../ui/StatCard';
import {
  IndianRupee,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Receipt,
  Layers,
  ArrowUpRight,
  ShieldAlert,
  Info,
} from 'lucide-react';

interface ReportsOverviewTabProps {
  kpis: BusinessOverviewKPIs;
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
  onNavigateToTab: (tabId: string) => void;
}

export const ReportsOverviewTab: React.FC<ReportsOverviewTabProps> = ({
  kpis,
  onNavigateToTab,
}) => {
  const collectionRatio =
    kpis.totalInvoicedAmount > 0
      ? Math.min(100, Math.round((kpis.totalCollectedAmount / kpis.totalInvoicedAmount) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Draft Segregation Banner */}
      {kpis.draftInvoiceCount > 0 && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0" />
            <div>
              <p className="font-bold text-slate-900">
                {kpis.draftInvoiceCount} Draft / Unfinalized Record{kpis.draftInvoiceCount !== 1 ? 's' : ''} Strictly Excluded
              </p>
              <p className="text-[11px] text-slate-500">
                In accordance with statutory accounting rules, drafts are segregated and excluded from official sales, turnover, and GST liabilities.
              </p>
            </div>
          </div>
          <div className="font-mono font-bold text-slate-700 text-xs bg-white px-3 py-1.5 rounded-xl border border-slate-200 shrink-0">
            {formatCurrency(kpis.draftTotalAmount)} excluded
          </div>
        </div>
      )}

      {/* Discrepancy Alert Banner */}
      {kpis.overpaymentCount > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <p className="font-bold text-rose-950">
                Payment Discrepancy Flagged: {kpis.overpaymentCount} Invoice{kpis.overpaymentCount !== 1 ? 's' : ''}
              </p>
              <p className="text-[11px] text-rose-700">
                Verified payment ledger records exceed invoice grand totals by a net total of {formatCurrency(kpis.overpaymentTotal)}. Please review linked payments.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToTab('receivables')}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs transition-colors cursor-pointer shrink-0"
          >
            Review in Receivables
          </button>
        </div>
      )}

      {/* Primary KPI Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Billed Amount"
          value={formatCurrency(kpis.totalInvoicedAmount)}
          subtitle={`${kpis.eligibleInvoiceCount} eligible tax invoice${kpis.eligibleInvoiceCount !== 1 ? 's' : ''}`}
          icon={IndianRupee}
          color="blue"
        />
        <StatCard
          title="Taxable Turnover"
          value={formatCurrency(kpis.totalTaxableTurnover)}
          subtitle="Net value before taxes"
          icon={TrendingUp}
          color="indigo"
        />
        <StatCard
          title="Total GST Liability"
          value={formatCurrency(kpis.totalGstAmount)}
          subtitle={`CGST: ${formatCurrency(kpis.totalCgstAmount)} | SGST: ${formatCurrency(kpis.totalSgstAmount)}`}
          icon={Receipt}
          color="blue"
        />
        <StatCard
          title="Total Valid Collections"
          value={formatCurrency(kpis.totalCollectedAmount)}
          subtitle={`${collectionRatio}% realized of billed revenue`}
          icon={CheckCircle2}
          color="emerald"
        />
      </div>

      {/* Secondary Status & Receivables Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Outstanding Receivables"
          value={formatCurrency(kpis.totalOutstandingAmount)}
          subtitle={`${kpis.partiallyPaidCount + kpis.unpaidCount} unpaid/partial invoice(s)`}
          icon={Clock}
          color="rose"
        />
        <StatCard
          title="Fully Paid Invoices"
          value={kpis.fullyPaidCount}
          subtitle="Zero remaining balance"
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          title="Partially Paid Invoices"
          value={kpis.partiallyPaidCount}
          subtitle="Partially settled payments"
          icon={Layers}
          color="blue"
        />
        <StatCard
          title="Pending / Unpaid Invoices"
          value={kpis.unpaidCount}
          subtitle={`${kpis.overdueCount} currently overdue`}
          icon={AlertCircle}
          color="amber"
        />
      </div>

      {/* Financial Health & Realization Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Realization Progress Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Revenue Realization Rate</h3>
            <span className="text-xs font-bold font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {collectionRatio}%
            </span>
          </div>

          <p className="text-xs text-slate-500">
            Portion of eligible billed revenue verified as received via bank transfer, UPI, or cash.
          </p>

          <div className="space-y-2">
            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${collectionRatio}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-slate-600 font-mono">
              <span>Collected: {formatCurrency(kpis.totalCollectedAmount)}</span>
              <span>Due: {formatCurrency(kpis.totalOutstandingAmount)}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Total Billed:</span>
            <span className="font-bold text-slate-900 font-mono">
              {formatCurrency(kpis.totalInvoicedAmount)}
            </span>
          </div>
        </div>

        {/* GST Tax Composition Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Tax Liability Composition</h3>
            <button
              type="button"
              onClick={() => onNavigateToTab('gst')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>GSTR-1 Details</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-slate-500">
            Breakdown across Central Tax (CGST), State Tax (SGST), and Integrated Tax (IGST).
          </p>

          <div className="space-y-2.5 text-xs font-mono">
            <div className="flex justify-between items-center text-slate-700">
              <span className="text-slate-500 font-sans">Central GST (CGST):</span>
              <span className="font-bold">{formatCurrency(kpis.totalCgstAmount)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-700">
              <span className="text-slate-500 font-sans">State GST (SGST):</span>
              <span className="font-bold">{formatCurrency(kpis.totalSgstAmount)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-700">
              <span className="text-slate-500 font-sans">Integrated GST (IGST):</span>
              <span className="font-bold">{formatCurrency(kpis.totalIgstAmount)}</span>
            </div>
            <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-slate-900 font-bold">
              <span className="font-sans">Total GST Liability:</span>
              <span className="text-blue-600">{formatCurrency(kpis.totalGstAmount)}</span>
            </div>
          </div>
        </div>

        {/* Invoices Status Breakdown Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Invoice Settlement Status</h3>
            <span className="text-xs text-slate-500 font-medium">
              {kpis.eligibleInvoiceCount} Invoices
            </span>
          </div>

          <p className="text-xs text-slate-500">
            Distribution of active tax invoices by payment realization state.
          </p>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center p-2.5 rounded-xl bg-emerald-50 text-emerald-900 font-medium">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Fully Paid Invoices
              </span>
              <span className="font-bold font-mono">{kpis.fullyPaidCount}</span>
            </div>

            <div className="flex justify-between items-center p-2.5 rounded-xl bg-blue-50 text-blue-900 font-medium">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Partially Paid Invoices
              </span>
              <span className="font-bold font-mono">{kpis.partiallyPaidCount}</span>
            </div>

            <div className="flex justify-between items-center p-2.5 rounded-xl bg-amber-50 text-amber-900 font-medium">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Unpaid Invoices (Pending)
              </span>
              <span className="font-bold font-mono">{kpis.unpaidCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Financial Clarification Note */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-xs text-slate-500 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-slate-700">Important Accounting Definition:</p>
          <p className="text-[11px] leading-relaxed">
            Total Invoiced Amount reflects gross outward billings and must not be interpreted as net business profit. Profit cannot be reliably determined without operational expenses, fuel costs, operator payroll, and machinery depreciation.
          </p>
        </div>
      </div>
    </div>
  );
};
