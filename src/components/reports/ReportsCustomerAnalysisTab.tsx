import React, { useState } from 'react';
import {
  CustomerAnalyticsItem,
  CompanyFilterOption,
  DateRange,
} from '../../utils/reportCalculations';
import { formatCurrency } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { exportCustomerAnalyticsCsv } from '../../utils/reportExports';
import {
  Search,
  Download,
  ExternalLink,
  TrendingUp,
  Clock,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { appRoutes } from '../../utils/routes';

interface ReportsCustomerAnalysisTabProps {
  customers: CustomerAnalyticsItem[];
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
}

export const ReportsCustomerAnalysisTab: React.FC<ReportsCustomerAnalysisTabProps> = ({
  customers,
  companyFilter,
  dateRange,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'invoiced' | 'collected' | 'outstanding' | 'invoices'>('invoiced');

  const filteredCustomers = customers
    .filter((c) => {
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      return (
        c.customerName.toLowerCase().includes(term) ||
        c.companyName.toLowerCase().includes(term) ||
        c.gstin.toLowerCase().includes(term) ||
        c.phone.includes(term)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'invoiced') return b.totalInvoiced - a.totalInvoiced;
      if (sortBy === 'collected') return b.totalCollected - a.totalCollected;
      if (sortBy === 'outstanding') return b.outstandingBalance - a.outstandingBalance;
      if (sortBy === 'invoices') return b.invoiceCount - a.invoiceCount;
      return 0;
    });

  const topInvoiced = [...customers].sort((a, b) => b.totalInvoiced - a.totalInvoiced).slice(0, 3);
  const topOutstanding = [...customers].sort((a, b) => b.outstandingBalance - a.outstandingBalance).slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Client Portfolio Analytics & Exposure</h3>
          <p className="text-xs text-slate-500">
            Performance metrics, billing concentration, collections, and overdue risk by customer entity.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportCustomerAnalyticsCsv(filteredCustomers, companyFilter, dateRange)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Customer Analytics CSV</span>
        </button>
      </div>

      {/* Top Highlights Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <span>Top Clients by Invoiced Turnover</span>
            </h4>
            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
              Highest Turnover
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {topInvoiced.map((c, i) => (
              <div key={c.customerId} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5 max-w-[65%]">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="truncate">
                    <p className="font-bold text-slate-900 truncate">{c.companyName || c.customerName}</p>
                    <p className="text-[10px] text-slate-400">{c.invoiceCount} Invoices | {c.gstin || 'URP'}</p>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold text-slate-900">{formatCurrency(c.totalInvoiced)}</p>
                  <p className="text-[10px] text-emerald-700 font-semibold">{formatCurrency(c.totalCollected)} paid</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex justify-between items-center">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-rose-600" />
              <span>Highest Outstanding Exposure</span>
            </h4>
            <span className="text-[11px] font-bold text-rose-800 bg-rose-50 px-2 py-0.5 rounded-full">
              Receivables Risk
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {topOutstanding.map((c, i) => (
              <div key={c.customerId} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5 max-w-[65%]">
                  <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="truncate">
                    <p className="font-bold text-slate-900 truncate">{c.companyName || c.customerName}</p>
                    <p className="text-[10px] text-rose-700 font-semibold">
                      {c.overdueInvoiceCount > 0 ? `${c.overdueInvoiceCount} Overdue Invoice(s)` : 'Within Credit Period'}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono">
                  <p className="font-bold text-rose-700">{formatCurrency(c.outstandingBalance)}</p>
                  <p className="text-[10px] text-slate-400 font-sans">
                    Total Billed: {formatCurrency(c.totalInvoiced)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Customers Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Customer Performance Register</h3>
            <p className="text-xs text-slate-500">
              Preserves specific entity identity; shared clients billed by both SJEM and MNTS are cross-attributed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by client or GSTIN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-slate-800 outline-none w-48 sm:w-60"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <span className="text-[10px] font-bold text-slate-500 uppercase px-1.5">Sort:</span>
              <button
                type="button"
                onClick={() => setSortBy('invoiced')}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  sortBy === 'invoiced' ? 'bg-white text-blue-600 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Turnover
              </button>
              <button
                type="button"
                onClick={() => setSortBy('collected')}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  sortBy === 'collected' ? 'bg-white text-blue-600 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Collections
              </button>
              <button
                type="button"
                onClick={() => setSortBy('outstanding')}
                className={`px-2 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  sortBy === 'outstanding' ? 'bg-white text-blue-600 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Outstanding
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="p-3">Customer Entity</th>
                <th className="p-3">GSTIN</th>
                <th className="p-3">State</th>
                <th className="p-3 text-center">Billed By</th>
                <th className="p-3 text-center">Invoices</th>
                <th className="p-3 text-right">Total Invoiced</th>
                <th className="p-3 text-right">Valid Collections</th>
                <th className="p-3 text-right">Outstanding</th>
                <th className="p-3 text-right">Avg Invoice</th>
                <th className="p-3">Last Activity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400 font-sans">
                    No customers found matching the search criteria.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((c) => (
                  <tr key={c.customerId} className="hover:bg-blue-50/20 transition-colors">
                    <td className="p-3 font-sans font-bold text-slate-900 max-w-xs truncate">
                      {c.customerId && c.customerId !== 'unknown' ? (
                        <NavLink
                          to={appRoutes.customer(c.customerId)}
                          className="hover:text-blue-600 hover:underline flex items-center gap-1"
                        >
                          <span>{c.companyName || c.customerName}</span>
                          <ExternalLink className="w-3 h-3 text-slate-400" />
                        </NavLink>
                      ) : (
                        <span>{c.companyName || c.customerName}</span>
                      )}
                    </td>
                    <td className="p-3 text-slate-700">
                      {c.gstin ? (
                        <span className="font-semibold text-slate-900">{c.gstin}</span>
                      ) : (
                        <span className="text-slate-400 font-sans italic text-[11px]">Unregistered (URP)</span>
                      )}
                    </td>
                    <td className="p-3 font-sans text-slate-600">{c.state || 'Andhra Pradesh'}</td>
                    <td className="p-3 text-center font-sans">
                      <div className="flex items-center justify-center gap-1">
                        {c.companiesBilled.map((b) => (
                          <span
                            key={b}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                              b === 'mnts'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 text-center font-bold text-slate-800">{c.invoiceCount}</td>
                    <td className="p-3 text-right font-bold text-slate-900">{formatCurrency(c.totalInvoiced)}</td>
                    <td className="p-3 text-right font-semibold text-emerald-700">{formatCurrency(c.totalCollected)}</td>
                    <td className="p-3 text-right font-bold text-rose-700">{formatCurrency(c.outstandingBalance)}</td>
                    <td className="p-3 text-right text-slate-600">{formatCurrency(c.averageInvoiceValue)}</td>
                    <td className="p-3 font-sans text-slate-500 text-[11px]">
                      {c.lastInvoiceDate ? formatDate(c.lastInvoiceDate) : 'No billings'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-slate-100 font-mono font-bold text-slate-900 border-t border-slate-200">
              <tr>
                <td className="p-3 font-sans" colSpan={4}>Totals for {filteredCustomers.length} Client(s)</td>
                <td className="p-3 text-center">{filteredCustomers.reduce((a, b) => a + b.invoiceCount, 0)}</td>
                <td className="p-3 text-right">{formatCurrency(filteredCustomers.reduce((a, b) => a + b.totalInvoiced, 0))}</td>
                <td className="p-3 text-right text-emerald-700">{formatCurrency(filteredCustomers.reduce((a, b) => a + b.totalCollected, 0))}</td>
                <td className="p-3 text-right text-rose-700">{formatCurrency(filteredCustomers.reduce((a, b) => a + b.outstandingBalance, 0))}</td>
                <td className="p-3 text-right" colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
