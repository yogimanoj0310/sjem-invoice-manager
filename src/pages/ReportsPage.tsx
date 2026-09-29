import React, { useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { StatCard } from '../components/ui/StatCard';
import { 
  BarChart3, 
  Download, 
  Printer, 
  Calendar, 
  FileSpreadsheet,
  IndianRupee,
  TrendingUp,
  Receipt
} from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { invoices, companyDetails } = useBilling();
  const [filterMonth, setFilterMonth] = useState('');

  const filteredInvoices = invoices.filter((inv) => {
    if (!filterMonth) return true;
    return inv.invoiceDate.startsWith(filterMonth);
  });

  const totalTaxable = filteredInvoices.reduce((acc, inv) => acc + (inv.taxableAmount || 0), 0);
  const totalCgst = filteredInvoices.reduce((acc, inv) => acc + (inv.cgstAmount || 0), 0);
  const totalSgst = filteredInvoices.reduce((acc, inv) => acc + (inv.sgstAmount || 0), 0);
  const totalIgst = filteredInvoices.reduce((acc, inv) => acc + (inv.igstAmount || 0), 0);
  const totalGst = filteredInvoices.reduce((acc, inv) => acc + (inv.totalGstAmount || 0), 0);
  const grandTotal = filteredInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);

  // B2B vs B2C breakdown
  const b2bInvoices = filteredInvoices.filter((inv) => !!inv.customer?.gstin);
  const b2cInvoices = filteredInvoices.filter((inv) => !inv.customer?.gstin);

  const b2bTaxable = b2bInvoices.reduce((acc, inv) => acc + (inv.taxableAmount || 0), 0);
  const b2cTaxable = b2cInvoices.reduce((acc, inv) => acc + (inv.taxableAmount || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
            GST Reports & GSTR-1 Summary
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Outward supplies, B2B/B2C breakup, and tax liabilities under SAC 9973.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white outline-none"
          />
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Taxable Turnover"
          value={formatCurrency(totalTaxable)}
          subtitle={`${filteredInvoices.length} invoices`}
          icon={IndianRupee}
          color="amber"
        />
        <StatCard
          title="Central GST (CGST)"
          value={formatCurrency(totalCgst)}
          subtitle="9% Intra-State"
          icon={TrendingUp}
          color="blue"
        />
        <StatCard
          title="State GST (SGST)"
          value={formatCurrency(totalSgst)}
          subtitle={`9% ${companyDetails.state || 'State'}`}
          icon={TrendingUp}
          color="indigo"
        />
        <StatCard
          title="Total Tax Value"
          value={formatCurrency(grandTotal)}
          subtitle={`GST: ${formatCurrency(totalGst)}`}
          icon={Receipt}
          color="emerald"
        />
      </div>

      {/* GSTR-1 B2B / B2C Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-neutral-900">Table 4: B2B Invoices</h3>
            <span className="text-xs bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full">
              {b2bInvoices.length} Invoices
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            Supplies made to registered persons with valid GSTIN numbers.
          </p>
          <div className="pt-2 border-t border-neutral-100 space-y-2 text-xs">
            <div className="flex justify-between text-neutral-600">
              <span>Taxable Value:</span>
              <span className="font-mono font-semibold">{formatCurrency(b2bTaxable)}</span>
            </div>
            <div className="flex justify-between text-neutral-600">
              <span>GST Amount:</span>
              <span className="font-mono font-semibold">
                {formatCurrency(b2bInvoices.reduce((a, b) => a + (b.totalGstAmount || 0), 0))}
              </span>
            </div>
            <div className="flex justify-between font-bold text-neutral-900 pt-1 border-t border-neutral-100">
              <span>Total Invoice Value:</span>
              <span className="font-mono text-amber-700">
                {formatCurrency(b2bInvoices.reduce((a, b) => a + (b.grandTotal || 0), 0))}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-neutral-900">Table 5 & 7: B2C Invoices</h3>
            <span className="text-xs bg-neutral-100 text-neutral-800 font-bold px-2 py-0.5 rounded-full">
              {b2cInvoices.length} Invoices
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            Supplies made to unregistered individuals or private sites.
          </p>
          <div className="pt-2 border-t border-neutral-100 space-y-2 text-xs">
            <div className="flex justify-between text-neutral-600">
              <span>Taxable Value:</span>
              <span className="font-mono font-semibold">{formatCurrency(b2cTaxable)}</span>
            </div>
            <div className="flex justify-between text-neutral-600">
              <span>GST Amount:</span>
              <span className="font-mono font-semibold">
                {formatCurrency(b2cInvoices.reduce((a, b) => a + (b.totalGstAmount || 0), 0))}
              </span>
            </div>
            <div className="flex justify-between font-bold text-neutral-900 pt-1 border-t border-neutral-100">
              <span>Total Invoice Value:</span>
              <span className="font-mono text-amber-700">
                {formatCurrency(b2cInvoices.reduce((a, b) => a + (b.grandTotal || 0), 0))}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Invoice Register Table */}
      <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-neutral-100">
          <h3 className="text-sm font-bold text-neutral-900">Outward Tax Invoice Register</h3>
          <p className="text-xs text-neutral-500">Listing of tax invoices for GST filing</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 text-neutral-600 uppercase font-semibold border-b border-neutral-200">
              <tr>
                <th className="p-3">Invoice #</th>
                <th className="p-3">Date</th>
                <th className="p-3">Recipient GSTIN</th>
                <th className="p-3">Customer Name</th>
                <th className="p-3 text-right">Taxable</th>
                <th className="p-3 text-right">CGST</th>
                <th className="p-3 text-right">SGST</th>
                <th className="p-3 text-right">IGST</th>
                <th className="p-3 text-right">Grand Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 font-mono">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-neutral-400 font-sans">
                    No outward invoices for the selected period.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-50">
                    <td className="p-3 font-bold text-neutral-900">{inv.invoiceNumber}</td>
                    <td className="p-3 text-neutral-600 font-sans">{formatDate(inv.invoiceDate)}</td>
                    <td className="p-3 text-neutral-700">{inv.customer?.gstin || 'URP'}</td>
                    <td className="p-3 font-sans font-medium text-neutral-900">{inv.customer?.companyName || inv.customer?.name}</td>
                    <td className="p-3 text-right">{formatCurrency(inv.taxableAmount)}</td>
                    <td className="p-3 text-right text-neutral-600">{formatCurrency(inv.cgstAmount)}</td>
                    <td className="p-3 text-right text-neutral-600">{formatCurrency(inv.sgstAmount)}</td>
                    <td className="p-3 text-right text-neutral-600">{formatCurrency(inv.igstAmount)}</td>
                    <td className="p-3 text-right font-bold text-amber-700">{formatCurrency(inv.grandTotal)}</td>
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
