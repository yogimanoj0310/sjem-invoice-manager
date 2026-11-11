import React, { useState } from 'react';
import {
  ReceivablesItem,
  AgeingBucketSummary,
  CompanyFilterOption,
  DateRange,
} from '../../utils/reportCalculations';
import { formatCurrency } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { StatusBadge } from '../ui/StatusBadge';
import { exportReceivablesRegisterCsv } from '../../utils/reportExports';
import {
  Search,
  Download,
  ShieldAlert,
  ExternalLink,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { appRoutes } from '../../utils/routes';

interface ReportsReceivablesTabProps {
  receivables: ReceivablesItem[];
  ageingBuckets: AgeingBucketSummary[];
  totalOutstanding: number;
  totalOverdue: number;
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
}

export const ReportsReceivablesTab: React.FC<ReportsReceivablesTabProps> = ({
  receivables,
  ageingBuckets,
  totalOutstanding,
  totalOverdue,
  companyFilter,
  dateRange,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [bucketFilter, setBucketFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('outstanding_only');

  const sjemOutstanding = receivables
    .filter((r) => r.companyId === 'sjem')
    .reduce((acc, r) => acc + r.outstandingBalance, 0);

  const mntsOutstanding = receivables
    .filter((r) => r.companyId === 'mnts')
    .reduce((acc, r) => acc + r.outstandingBalance, 0);

  const filteredRows = receivables.filter((r) => {
    if (statusFilter === 'outstanding_only' && r.outstandingBalance <= 0) return false;
    if (statusFilter === 'paid' && r.paymentStatus !== 'paid') return false;
    if (statusFilter === 'overdue' && !r.isOverdue) return false;

    if (bucketFilter !== 'all' && r.ageingBucket !== bucketFilter) return false;

    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      r.invoiceNumber.toLowerCase().includes(term) ||
      r.customerName.toLowerCase().includes(term) ||
      (r.customerPhone && r.customerPhone.includes(term))
    );
  });

  const discrepancies = receivables.filter((r) => r.hasDiscrepancy);

  return (
    <div className="space-y-6">
      {discrepancies.length > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <p className="font-bold text-rose-950">
                Payment Verification Alerts: {discrepancies.length} Invoice Discrepanc{discrepancies.length !== 1 ? 'ies' : 'y'}
              </p>
              <p className="text-[11px] text-rose-700">
                Payment totals exceed invoice amounts or show ledger conflict. Discrepant invoices are highlighted below for manual audit.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Ageing Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {ageingBuckets.map((b, idx) => {
          const colorStyles = [
            'border-emerald-200 bg-emerald-50 text-emerald-800',
            'border-blue-200 bg-blue-50 text-blue-800',
            'border-amber-200 bg-amber-50 text-amber-800',
            'border-orange-200 bg-orange-50 text-orange-800',
            'border-rose-200 bg-rose-50 text-rose-800',
          ][idx % 5];

          const isSelected = bucketFilter === b.bucket;

          return (
            <div
              key={b.bucket}
              onClick={() => setBucketFilter(isSelected ? 'all' : b.bucket)}
              className={`p-4 rounded-xl border shadow-2xs transition-all cursor-pointer ${
                isSelected
                  ? 'ring-2 ring-blue-600 border-blue-600 shadow-sm bg-white'
                  : 'border-slate-200/90 bg-white hover:border-blue-300'
              }`}
            >
              <p className="text-[11px] font-bold text-slate-500 uppercase">{b.bucket}</p>
              <p className="text-lg font-extrabold font-mono text-slate-900 mt-1">
                {formatCurrency(b.outstandingAmount)}
              </p>
              <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <span>{b.invoiceCount} Invoice{b.invoiceCount !== 1 ? 's' : ''}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${colorStyles}`}>
                  {b.invoiceCount > 0 ? `${Math.round((b.outstandingAmount / (totalOutstanding || 1)) * 100)}%` : '0%'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Company Breakdown & Due Date Fallback Notice */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Outstanding
            </span>
            <p className="text-2xl font-black font-mono text-slate-900 mt-1">
              {formatCurrency(totalOutstanding)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Across all eligible uncollected bills</p>
          </div>
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-rose-700 font-bold">
            <span>Overdue Amount:</span>
            <span className="font-mono">{formatCurrency(totalOverdue)}</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Company Attribution
          </span>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between items-center text-slate-700">
              <span className="font-sans font-semibold text-slate-800">SJEM Outstanding:</span>
              <span className="font-bold">{formatCurrency(sjemOutstanding)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-700">
              <span className="font-sans font-semibold text-slate-800">MNTS Outstanding:</span>
              <span className="font-bold">{formatCurrency(mntsOutstanding)}</span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-sans">
            <span>Active Filter:</span>
            <span className="font-bold text-blue-600 uppercase">{companyFilter}</span>
          </div>
        </div>

        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/80 flex flex-col justify-between text-xs text-slate-600">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Due Date Audit Policy
            </span>
            <p className="mt-1 leading-relaxed text-[11px]">
              When an invoice does not record an explicit due date, the system applies the company standard credit term (<strong>Invoice Date + 15 days</strong>) as a transparent fallback policy.
            </p>
          </div>
          <p className="text-[10px] text-slate-400 mt-2 font-mono">
            Fully paid invoices are strictly exempt from overdue classification.
          </p>
        </div>
      </div>

      {/* Receivables Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Receivables & Ageing Register</h3>
            <p className="text-xs text-slate-500">
              Invoice balances computed as max(Invoice Total − Valid Active Payments, 0)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search invoice or client..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-slate-800 outline-none w-44 sm:w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-800 outline-none cursor-pointer"
            >
              <option value="outstanding_only">Outstanding Only</option>
              <option value="all">All Invoices</option>
              <option value="overdue">Overdue Only</option>
              <option value="paid">Fully Paid</option>
            </select>

            <select
              value={bucketFilter}
              onChange={(e) => setBucketFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-800 outline-none cursor-pointer"
            >
              <option value="all">All Ageing Buckets</option>
              <option value="Not yet due">Not yet due</option>
              <option value="1–30 days overdue">1–30 days overdue</option>
              <option value="31–60 days overdue">31–60 days overdue</option>
              <option value="61–90 days overdue">61–90 days overdue</option>
              <option value="More than 90 days overdue">More than 90 days overdue</option>
            </select>

            <button
              type="button"
              onClick={() => exportReceivablesRegisterCsv(filteredRows, companyFilter, dateRange)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="p-3">Invoice #</th>
                <th className="p-3">Company</th>
                <th className="p-3">Customer Name</th>
                <th className="p-3">Invoice Date</th>
                <th className="p-3">Due Date</th>
                <th className="p-3 text-right">Invoice Total</th>
                <th className="p-3 text-right">Valid Paid</th>
                <th className="p-3 text-right">Outstanding</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-center">Days Overdue</th>
                <th className="p-3">Ageing Bucket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-400 font-sans">
                    No receivables found for the active filter selection.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={r.invoiceId}
                    className={`hover:bg-blue-50/20 transition-colors ${
                      r.hasDiscrepancy ? 'bg-rose-50/40' : ''
                    }`}
                  >
                    <td className="p-3 font-bold text-slate-900">
                      <NavLink
                        to={appRoutes.invoice(r.invoiceId)}
                        className="hover:text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <span>{r.invoiceNumber}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </NavLink>
                    </td>
                    <td className="p-3 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.companyId === 'mnts'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {r.companyId.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 font-sans font-medium text-slate-900 max-w-xs truncate" title={r.customerName}>
                      {r.customerId ? (
                        <NavLink
                          to={appRoutes.customer(r.customerId)}
                          className="hover:text-blue-600 hover:underline"
                        >
                          {r.customerName}
                        </NavLink>
                      ) : (
                        r.customerName
                      )}
                    </td>
                    <td className="p-3 font-sans text-slate-600">{formatDate(r.invoiceDate)}</td>
                    <td className="p-3 font-sans text-slate-600">
                      <span>{formatDate(r.dueDate)}</span>
                      {r.dueDateFallbackUsed && (
                        <span className="text-[10px] text-slate-400 ml-1 italic">(15d)</span>
                      )}
                    </td>
                    <td className="p-3 text-right font-medium text-slate-900">{formatCurrency(r.invoiceTotal)}</td>
                    <td className="p-3 text-right text-emerald-700 font-semibold">{formatCurrency(r.validPaymentsReceived)}</td>
                    <td className="p-3 text-right font-bold text-rose-700">{formatCurrency(r.outstandingBalance)}</td>
                    <td className="p-3 text-center font-sans">
                      <StatusBadge status={r.paymentStatus} />
                    </td>
                    <td className="p-3 text-center font-sans">
                      {r.isOverdue ? (
                        <span className="font-bold text-rose-700 font-mono">+{r.daysOverdue}d</span>
                      ) : (
                        <span className="text-slate-400 font-mono">-</span>
                      )}
                    </td>
                    <td className="p-3 font-sans text-[11px]">
                      {r.outstandingBalance > 0 ? (
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium ${
                            r.isOverdue
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {r.ageingBucket}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Settled</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
