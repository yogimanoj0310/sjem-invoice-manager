import React from 'react';
import {
  MonthlyTrendItem,
  CompanyFilterOption,
  DateRange,
} from '../../utils/reportCalculations';
import { formatCurrency, formatNumber } from '../../utils/currency';
import { exportMonthlyTrendsCsv } from '../../utils/reportExports';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { Download, TrendingUp, BarChart3, Info } from 'lucide-react';

interface ReportsMonthlyTrendsTabProps {
  monthlyTrends: MonthlyTrendItem[];
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
}

export const ReportsMonthlyTrendsTab: React.FC<ReportsMonthlyTrendsTabProps> = ({
  monthlyTrends,
  companyFilter,
  dateRange,
}) => {
  const totalInvoiced = monthlyTrends.reduce((acc, m) => acc + m.invoicedAmount, 0);
  const totalCollections = monthlyTrends.reduce((acc, m) => acc + m.collectionsAmount, 0);
  const totalGst = monthlyTrends.reduce((acc, m) => acc + m.totalGst, 0);

  // Custom Recharts Tooltip formatter
  const renderTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-neutral-200 rounded-xl shadow-lg text-xs font-sans space-y-1 z-50">
          <p className="font-bold text-neutral-900 border-b border-neutral-100 pb-1">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={`item-${index}`} className="flex justify-between items-center gap-4 text-xs font-mono">
              <span style={{ color: entry.color }} className="font-sans font-medium">
                {entry.name}:
              </span>
              <span className="font-bold">{formatCurrency(entry.value)}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
        <div>
          <h3 className="text-sm font-bold text-neutral-900">Monthly Billing & Collections Trajectory</h3>
          <p className="text-xs text-neutral-500">
            Invoiced revenue grouped by invoice date; verified collections grouped by payment transaction date.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportMonthlyTrendsCsv(monthlyTrends, companyFilter, dateRange)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-neutral-800 hover:bg-neutral-900 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Monthly Trends CSV</span>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: Invoiced Revenue vs Valid Collections */}
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-sm font-bold text-neutral-900">Invoiced Revenue vs. Collections</h4>
              <p className="text-[11px] text-neutral-500">Realized cash collection vs billed tax invoices</p>
            </div>
          </div>

          <div className="h-72 w-full pt-2">
            {monthlyTrends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-neutral-400">
                No monthly data in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrends} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#666' }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#666' }}
                    tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
                  />
                  <Tooltip content={renderTooltip} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="invoicedAmount" name="Invoiced Revenue" fill="#d97706" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="collectionsAmount" name="Valid Collections" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Monthly GST Liabilities */}
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-3">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-sm font-bold text-neutral-900">Monthly GST Tax Output</h4>
              <p className="text-[11px] text-neutral-500">Total GST liabilities (CGST + SGST + IGST)</p>
            </div>
          </div>

          <div className="h-72 w-full pt-2">
            {monthlyTrends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-neutral-400">
                No monthly data in this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyTrends} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <defs>
                    <linearGradient id="gstGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#666' }} />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#666' }}
                    tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
                  />
                  <Tooltip content={renderTooltip} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Area
                    type="monotone"
                    dataKey="totalGst"
                    name="Total GST Liability"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#gstGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Chart 3: SJEM vs MNTS Comparative Chart (Visible when Both or either is selected) */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-3">
        <div className="flex justify-between items-center">
          <div>
            <h4 className="text-sm font-bold text-neutral-900">Company Comparison: SJEM vs. MNTS Invoicing</h4>
            <p className="text-[11px] text-neutral-500">Outward billings side-by-side comparison across business entities</p>
          </div>
        </div>

        <div className="h-72 w-full pt-2">
          {monthlyTrends.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-neutral-400">
              No monthly data in this period.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrends} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#666' }} />
                <YAxis
                  tick={{ fontSize: 10, fill: '#666' }}
                  tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip content={renderTooltip} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Bar dataKey="sjemInvoicedAmount" name="SJEM Billed" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="mntsInvoicedAmount" name="MNTS Billed" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Monthly Data Register Table */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-neutral-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-neutral-900">Month-by-Month Financial Summary</h3>
          <span className="text-xs text-neutral-500 font-mono">
            {monthlyTrends.length} Reporting Months
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 text-neutral-500 uppercase font-semibold border-b border-neutral-200">
              <tr>
                <th className="p-3.5">Month</th>
                <th className="p-3.5">Financial Year</th>
                <th className="p-3.5 text-center">Invoices</th>
                <th className="p-3.5 text-right">Invoiced Amount</th>
                <th className="p-3.5 text-right">Taxable Turnover</th>
                <th className="p-3.5 text-right">Total GST</th>
                <th className="p-3.5 text-right">Valid Collections</th>
                <th className="p-3.5 text-right">SJEM Billed</th>
                <th className="p-3.5 text-right">MNTS Billed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-mono">
              {monthlyTrends.map((m) => (
                <tr key={m.monthKey} className="hover:bg-neutral-50/70 transition-colors">
                  <td className="p-3.5 font-sans font-bold text-neutral-900">{m.monthLabel}</td>
                  <td className="p-3.5 font-sans text-neutral-600">FY {m.financialYear}</td>
                  <td className="p-3.5 text-center font-bold text-neutral-800">{m.invoiceCount}</td>
                  <td className="p-3.5 text-right font-bold text-neutral-900">{formatCurrency(m.invoicedAmount)}</td>
                  <td className="p-3.5 text-right text-neutral-700">{formatCurrency(m.taxableAmount)}</td>
                  <td className="p-3.5 text-right font-semibold text-indigo-700">{formatCurrency(m.totalGst)}</td>
                  <td className="p-3.5 text-right font-bold text-emerald-700">{formatCurrency(m.collectionsAmount)}</td>
                  <td className="p-3.5 text-right text-amber-700">{formatCurrency(m.sjemInvoicedAmount)}</td>
                  <td className="p-3.5 text-right text-blue-700">{formatCurrency(m.mntsInvoicedAmount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-neutral-100 font-mono font-bold text-neutral-900 border-t border-neutral-300">
              <tr>
                <td className="p-3.5 font-sans" colSpan={2}>Grand Total for Period</td>
                <td className="p-3.5 text-center">{monthlyTrends.reduce((a, b) => a + b.invoiceCount, 0)}</td>
                <td className="p-3.5 text-right">{formatCurrency(totalInvoiced)}</td>
                <td className="p-3.5 text-right">{formatCurrency(monthlyTrends.reduce((a, b) => a + b.taxableAmount, 0))}</td>
                <td className="p-3.5 text-right text-indigo-700">{formatCurrency(totalGst)}</td>
                <td className="p-3.5 text-right text-emerald-700">{formatCurrency(totalCollections)}</td>
                <td className="p-3.5 text-right text-amber-700">{formatCurrency(monthlyTrends.reduce((a, b) => a + b.sjemInvoicedAmount, 0))}</td>
                <td className="p-3.5 text-right text-blue-700">{formatCurrency(monthlyTrends.reduce((a, b) => a + b.mntsInvoicedAmount, 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Historical Methodological Note */}
      <div className="bg-neutral-50 border border-neutral-200/60 rounded-xl p-3.5 text-xs text-neutral-500 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-neutral-700">Audit Methodology Notice:</p>
          <p className="text-[11px] leading-relaxed">
            Collection trends strictly reflect the recorded payment date of active ledger receipts, not retroactive invoice dates. Current outstanding receivables are calculated per active invoice and are not conflated with historical end-of-month point-in-time snapshots.
          </p>
        </div>
      </div>
    </div>
  );
};

