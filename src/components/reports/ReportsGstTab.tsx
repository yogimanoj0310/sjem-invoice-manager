import React, { useState } from 'react';
import {
  GstTaxTreatmentSummary,
  HsnSacSummaryItem,
  InvoiceTaxRow,
  CompanyFilterOption,
  DateRange,
} from '../../utils/reportCalculations';
import { formatCurrency } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import {
  exportGstSummaryCsv,
  exportHsnSummaryCsv,
  exportInvoiceTaxRegisterCsv,
} from '../../utils/reportExports';
import {
  Download,
  Search,
  AlertTriangle,
  CheckCircle,
  FileCheck2,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { appRoutes } from '../../utils/routes';

interface ReportsGstTabProps {
  treatments: GstTaxTreatmentSummary[];
  hsnSummary: HsnSacSummaryItem[];
  invoiceTaxRows: InvoiceTaxRow[];
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
}

export const ReportsGstTab: React.FC<ReportsGstTabProps> = ({
  treatments,
  hsnSummary,
  invoiceTaxRows,
  companyFilter,
  dateRange,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [treatmentFilter, setTreatmentFilter] = useState<string>('all');
  const [warningFilterOnly, setWarningFilterOnly] = useState(false);

  const totalTaxable = invoiceTaxRows.reduce((acc, r) => acc + r.taxableAmount, 0);
  const totalCgst = invoiceTaxRows.reduce((acc, r) => acc + r.cgstAmount, 0);
  const totalSgst = invoiceTaxRows.reduce((acc, r) => acc + r.sgstAmount, 0);
  const totalIgst = invoiceTaxRows.reduce((acc, r) => acc + r.igstAmount, 0);
  const totalGst = invoiceTaxRows.reduce((acc, r) => acc + r.totalGstAmount, 0);
  const grandTotal = invoiceTaxRows.reduce((acc, r) => acc + r.grandTotal, 0);

  const filteredRows = invoiceTaxRows.filter((r) => {
    if (treatmentFilter !== 'all') {
      if (treatmentFilter === 'b2b' && !r.isB2B) return false;
      if (treatmentFilter === 'b2c' && r.isB2B) return false;
      if (treatmentFilter === 'inter' && !r.isInterState) return false;
      if (treatmentFilter === 'intra' && r.isInterState) return false;
    }

    if (warningFilterOnly && r.validationWarnings.length === 0) {
      return false;
    }

    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      r.invoiceNumber.toLowerCase().includes(term) ||
      r.customerName.toLowerCase().includes(term) ||
      r.customerGstin.toLowerCase().includes(term) ||
      r.placeOfSupply.toLowerCase().includes(term)
    );
  });

  const totalWarnings = invoiceTaxRows.filter((r) => r.validationWarnings.length > 0).length;

  return (
    <div className="space-y-6">
      {/* Statutory Disclaimer & Reconciliation Notice */}
      <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 text-xs text-blue-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileCheck2 className="w-5 h-5 text-blue-600 shrink-0" />
          <div>
            <p className="font-bold">GSTR-1 Outward Supplies Reporting & Reconciliation Aid</p>
            <p className="text-[11px] text-blue-800/80 mt-0.5">
              Provides outward tax invoice registers, B2B/B2C classification, and SAC 9973 summaries. This internally computed report serves as an accounting reconciliation aid and must be validated against the official GST portal before filing.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => exportGstSummaryCsv(treatments, companyFilter, dateRange)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>GSTR-1 CSV</span>
          </button>
          <button
            type="button"
            onClick={() => exportHsnSummaryCsv(hsnSummary, companyFilter, dateRange)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>HSN CSV</span>
          </button>
        </div>
      </div>

      {/* Tax Summary Totals Bar */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 font-mono">
        <div>
          <p className="text-[10px] uppercase font-bold text-slate-400 font-sans">Taxable Turnover</p>
          <p className="text-base font-extrabold text-slate-900 mt-1">{formatCurrency(totalTaxable)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-slate-400 font-sans">Central GST (CGST)</p>
          <p className="text-base font-extrabold text-blue-600 mt-1">{formatCurrency(totalCgst)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-slate-400 font-sans">State GST (SGST)</p>
          <p className="text-base font-extrabold text-indigo-600 mt-1">{formatCurrency(totalSgst)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-slate-400 font-sans">Integrated GST (IGST)</p>
          <p className="text-base font-extrabold text-purple-600 mt-1">{formatCurrency(totalIgst)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-slate-400 font-sans">Total GST Liability</p>
          <p className="text-base font-extrabold text-emerald-700 mt-1">{formatCurrency(totalGst)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase font-bold text-slate-400 font-sans">Gross Invoiced Total</p>
          <p className="text-base font-extrabold text-slate-900 mt-1">{formatCurrency(grandTotal)}</p>
        </div>
      </div>

      {/* GSTR-1 Table 4 (B2B) vs Table 5 & 7 (B2C) Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Tax Treatment & Supply Categories</h3>
            <p className="text-xs text-slate-500">Breakup by Registered Recipient (B2B) and Unregistered (B2C)</p>
          </div>
          <span className="text-xs font-mono font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-xl">
            {invoiceTaxRows.length} Total Invoices
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="p-3.5">Tax Treatment Category</th>
                <th className="p-3.5 text-center">Invoices</th>
                <th className="p-3.5 text-right">Taxable Value</th>
                <th className="p-3.5 text-right">CGST</th>
                <th className="p-3.5 text-right">SGST</th>
                <th className="p-3.5 text-right">IGST</th>
                <th className="p-3.5 text-right">Total GST</th>
                <th className="p-3.5 text-right">Invoice Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {treatments.map((t) => (
                <tr key={t.treatment} className="hover:bg-blue-50/20 transition-colors">
                  <td className="p-3.5 font-sans font-bold text-slate-900 flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        t.treatment.startsWith('B2B') ? 'bg-blue-600' : 'bg-indigo-500'
                      }`}
                    />
                    {t.treatment}
                  </td>
                  <td className="p-3.5 text-center text-slate-700 font-bold">{t.invoiceCount}</td>
                  <td className="p-3.5 text-right text-slate-900 font-bold">{formatCurrency(t.taxableAmount)}</td>
                  <td className="p-3.5 text-right text-slate-600">{formatCurrency(t.cgstAmount)}</td>
                  <td className="p-3.5 text-right text-slate-600">{formatCurrency(t.sgstAmount)}</td>
                  <td className="p-3.5 text-right text-slate-600">{formatCurrency(t.igstAmount)}</td>
                  <td className="p-3.5 text-right font-bold text-emerald-700">{formatCurrency(t.totalGst)}</td>
                  <td className="p-3.5 text-right font-bold text-slate-900">{formatCurrency(t.totalInvoiceValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* HSN/SAC Summary Section */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Table 12: HSN/SAC Summary of Outward Supplies</h3>
            <p className="text-xs text-slate-500">Service accounting codes under heavy earthmoving rentals & machinery lease</p>
          </div>
          <button
            type="button"
            onClick={() => exportHsnSummaryCsv(hsnSummary, companyFilter, dateRange)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export HSN CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="p-3.5">HSN/SAC</th>
                <th className="p-3.5">Description</th>
                <th className="p-3.5 text-right">Total Qty</th>
                <th className="p-3.5">UOM</th>
                <th className="p-3.5 text-right">Taxable Value</th>
                <th className="p-3.5 text-right">CGST</th>
                <th className="p-3.5 text-right">SGST</th>
                <th className="p-3.5 text-right">IGST</th>
                <th className="p-3.5 text-right">Total GST</th>
                <th className="p-3.5 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {hsnSummary.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-8 text-center text-slate-400 font-sans">
                    No HSN/SAC items found for the selected period.
                  </td>
                </tr>
              ) : (
                hsnSummary.map((h) => (
                  <tr key={`${h.hsnSac}_${h.unit}`} className="hover:bg-blue-50/20">
                    <td className="p-3.5 font-bold text-blue-600">{h.hsnSac}</td>
                    <td className="p-3.5 font-sans font-medium text-slate-800">{h.description}</td>
                    <td className="p-3.5 text-right">{h.quantity}</td>
                    <td className="p-3.5 font-sans text-slate-600">{h.unit}</td>
                    <td className="p-3.5 text-right font-bold text-slate-900">{formatCurrency(h.taxableAmount)}</td>
                    <td className="p-3.5 text-right text-slate-600">{formatCurrency(h.cgstAmount)}</td>
                    <td className="p-3.5 text-right text-slate-600">{formatCurrency(h.sgstAmount)}</td>
                    <td className="p-3.5 text-right text-slate-600">{formatCurrency(h.igstAmount)}</td>
                    <td className="p-3.5 text-right font-bold text-emerald-700">{formatCurrency(h.totalGstAmount)}</td>
                    <td className="p-3.5 text-right font-bold text-slate-900">{formatCurrency(h.totalAmount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Outward Tax Invoice Register Table */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Outward Tax Invoices Register</h3>
            <p className="text-xs text-slate-500">Complete itemized record of active tax invoices with GSTIN validation</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search invoice, customer, GSTIN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white text-slate-800 outline-none w-48 sm:w-64"
              />
            </div>

            <select
              value={treatmentFilter}
              onChange={(e) => setTreatmentFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-800 outline-none cursor-pointer"
            >
              <option value="all">All Treatments</option>
              <option value="b2b">B2B Only</option>
              <option value="b2c">B2C Only</option>
              <option value="intra">Intra-State</option>
              <option value="inter">Inter-State</option>
            </select>

            {totalWarnings > 0 && (
              <button
                type="button"
                onClick={() => setWarningFilterOnly(!warningFilterOnly)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                  warningFilterOnly
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>{totalWarnings} Issue{totalWarnings !== 1 ? 's' : ''}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => exportInvoiceTaxRegisterCsv(filteredRows, companyFilter, dateRange)}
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
                <th className="p-3">Date</th>
                <th className="p-3">Company</th>
                <th className="p-3">Customer Name</th>
                <th className="p-3">Recipient GSTIN</th>
                <th className="p-3">Place of Supply</th>
                <th className="p-3 text-right">Taxable</th>
                <th className="p-3 text-right">CGST</th>
                <th className="p-3 text-right">SGST</th>
                <th className="p-3 text-right">IGST</th>
                <th className="p-3 text-right">Total GST</th>
                <th className="p-3 text-right">Grand Total</th>
                <th className="p-3">Status / Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-slate-400 font-sans">
                    No tax invoices match the active filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRows.map((inv) => (
                  <tr key={inv.invoiceId} className="hover:bg-blue-50/20 transition-colors">
                    <td className="p-3 font-bold text-slate-900">
                      <NavLink
                        to={appRoutes.invoice(inv.invoiceId)}
                        className="hover:text-blue-600 hover:underline"
                      >
                        {inv.invoiceNumber}
                      </NavLink>
                    </td>
                    <td className="p-3 font-sans text-slate-600">{formatDate(inv.invoiceDate)}</td>
                    <td className="p-3 font-sans">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          inv.companyId === 'mnts'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}
                      >
                        {inv.companyId.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 font-sans font-medium text-slate-900 max-w-xs truncate" title={inv.customerName}>
                      {inv.customerId ? (
                        <NavLink
                          to={appRoutes.customer(inv.customerId)}
                          className="hover:text-blue-600 hover:underline"
                        >
                          {inv.customerName}
                        </NavLink>
                      ) : (
                        inv.customerName
                      )}
                    </td>
                    <td className="p-3 text-slate-700">
                      {inv.isB2B ? (
                        <span className="font-semibold text-slate-900">{inv.customerGstin}</span>
                      ) : (
                        <span className="text-slate-400 italic font-sans text-[11px]">URP (B2C)</span>
                      )}
                    </td>
                    <td className="p-3 font-sans text-slate-600">
                      {inv.placeOfSupply} ({inv.placeOfSupplyCode})
                    </td>
                    <td className="p-3 text-right font-medium text-slate-900">{formatCurrency(inv.taxableAmount)}</td>
                    <td className="p-3 text-right text-slate-600">{formatCurrency(inv.cgstAmount)}</td>
                    <td className="p-3 text-right text-slate-600">{formatCurrency(inv.sgstAmount)}</td>
                    <td className="p-3 text-right text-slate-600">{formatCurrency(inv.igstAmount)}</td>
                    <td className="p-3 text-right font-semibold text-emerald-700">{formatCurrency(inv.totalGstAmount)}</td>
                    <td className="p-3 text-right font-bold text-slate-900">{formatCurrency(inv.grandTotal)}</td>
                    <td className="p-3 font-sans">
                      {inv.validationWarnings.length > 0 ? (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full cursor-help"
                          title={inv.validationWarnings.join('\n')}
                        >
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                          <span>{inv.validationWarnings.length} Alert</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          <span>Valid</span>
                        </span>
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
