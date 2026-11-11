import React from 'react';
import {
  BusinessOverviewKPIs,
  GstTaxTreatmentSummary,
  HsnSacSummaryItem,
  InvoiceTaxRow,
  ReceivablesItem,
  MonthlyTrendItem,
  CustomerAnalyticsItem,
  CompanyFilterOption,
  DateRange,
} from '../../utils/reportCalculations';
import { Payment } from '../../types';
import {
  exportCompleteExcelWorkbook,
  exportKpiSummaryCsv,
  exportGstSummaryCsv,
  exportHsnSummaryCsv,
  exportInvoiceTaxRegisterCsv,
  exportReceivablesRegisterCsv,
  exportPaymentTransactionsCsv,
  exportCustomerAnalyticsCsv,
  exportMonthlyTrendsCsv,
} from '../../utils/reportExports';
import {
  FileSpreadsheet,
  Download,
  ShieldCheck,
  FileText,
  Layers,
  CheckCircle2,
  Receipt,
  Clock,
  Users,
  TrendingUp,
} from 'lucide-react';

interface ReportsExportCenterTabProps {
  kpis: BusinessOverviewKPIs;
  treatments: GstTaxTreatmentSummary[];
  hsnSummary: HsnSacSummaryItem[];
  invoiceTaxRows: InvoiceTaxRow[];
  receivables: ReceivablesItem[];
  payments: Payment[];
  customers: CustomerAnalyticsItem[];
  monthlyTrends: MonthlyTrendItem[];
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
}

export const ReportsExportCenterTab: React.FC<ReportsExportCenterTabProps> = ({
  kpis,
  treatments,
  hsnSummary,
  invoiceTaxRows,
  receivables,
  payments,
  customers,
  monthlyTrends,
  companyFilter,
  dateRange,
}) => {
  const handleExportAll = () => {
    exportCompleteExcelWorkbook({
      kpis,
      treatments,
      hsnItems: hsnSummary,
      taxRows: invoiceTaxRows,
      receivables,
      payments,
      customers,
      trends: monthlyTrends,
      companyFilter,
      range: dateRange,
    });
  };

  const exportCards = [
    {
      id: 'kpis',
      title: 'Business Overview & KPIs',
      description: 'High-level financial summaries, turnover, tax liability, collections, and receivables counts.',
      icon: TrendingUp,
      action: () => exportKpiSummaryCsv(kpis, companyFilter, dateRange),
    },
    {
      id: 'gst',
      title: 'GST & GSTR-1 Classification',
      description: 'B2B/B2C breakup, intra-state vs inter-state tax liabilities for reconciliation.',
      icon: Receipt,
      action: () => exportGstSummaryCsv(treatments, companyFilter, dateRange),
    },
    {
      id: 'hsn',
      title: 'HSN / SAC 9973 Summary',
      description: 'Equipment rental services summary by HSN/SAC code, quantity, and tax components.',
      icon: Layers,
      action: () => exportHsnSummaryCsv(hsnSummary, companyFilter, dateRange),
    },
    {
      id: 'invoices',
      title: 'Outward Invoices Register',
      description: 'Complete tax invoice line listing with GSTIN, place of supply, and individual tax breakdowns.',
      icon: FileText,
      action: () => exportInvoiceTaxRegisterCsv(invoiceTaxRows, companyFilter, dateRange),
    },
    {
      id: 'receivables',
      title: 'Receivables & Ageing Register',
      description: 'Itemized balances, due dates, days overdue, and ageing bucket distributions.',
      icon: Clock,
      action: () => exportReceivablesRegisterCsv(receivables, companyFilter, dateRange),
    },
    {
      id: 'payments',
      title: 'Payment Transactions Ledger',
      description: 'Active and voided payment records, transaction methods, references, and audit dates.',
      icon: CheckCircle2,
      action: () => exportPaymentTransactionsCsv(payments, companyFilter, dateRange),
    },
    {
      id: 'customers',
      title: 'Customer Portfolio Analytics',
      description: 'Turnover, valid collections, outstanding balances, and exposure per client entity.',
      icon: Users,
      action: () => exportCustomerAnalyticsCsv(customers, companyFilter, dateRange),
    },
    {
      id: 'trends',
      title: 'Monthly Financial Trends',
      description: 'Month-by-month trajectory of invoiced sales, valid collections, and SJEM vs MNTS totals.',
      icon: TrendingUp,
      action: () => exportMonthlyTrendsCsv(monthlyTrends, companyFilter, dateRange),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Master Workbook Card */}
      <div className="bg-blue-600 text-white rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 rounded-full text-xs font-semibold text-blue-50">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Complete Master Workbook</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Export All Financial Reports (.xlsx)
          </h2>
          <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
            Generates a comprehensive multi-sheet Microsoft Excel workbook containing all 8 financial modules with formatted numbers, active filters applied ({companyFilter.toUpperCase()} | {dateRange.label}), and formula injection protections.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAll}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white hover:bg-slate-50 text-blue-700 font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all cursor-pointer shrink-0"
        >
          <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
          <span>Download Master Excel (.xlsx)</span>
        </button>
      </div>

      {/* Security & Sanitization Assurance Banner */}
      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-600 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-slate-900">Spreadsheet Security & Formula Injection Protections Enforced</p>
          <p className="text-[11px] leading-relaxed text-slate-500">
            All exports are sanitized to neutralize Dynamic Data Exchange (DDE) and CSV formula injection risks (CWE-1236). Any untrusted client or note fields starting with &lsquo;=&rsquo;, &lsquo;+&rsquo;, &lsquo;-&rsquo;, or &lsquo;@&rsquo; are escaped with a leading quote. In addition, UTF-8 Byte Order Marks (BOM) are prepended so Rupee symbols (₹) and Indian regional text open cleanly in Microsoft Excel without character corruption.
          </p>
        </div>
      </div>

      {/* Grid of Individual CSV Exporters */}
      <div>
        <h3 className="text-sm font-bold text-slate-900 mb-3">Individual Report Datasets (CSV)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {exportCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col justify-between space-y-4 hover:border-blue-300 transition-all"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-900">{card.title}</h4>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{card.description}</p>
                </div>

                <button
                  type="button"
                  onClick={card.action}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-800 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
