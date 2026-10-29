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
  TrendingUp 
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
      color: 'amber',
      action: () => exportKpiSummaryCsv(kpis, companyFilter, dateRange),
    },
    {
      id: 'gst',
      title: 'GST & GSTR-1 Classification',
      description: 'B2B/B2C breakup, intra-state vs inter-state tax liabilities for reconciliation.',
      icon: Receipt,
      color: 'blue',
      action: () => exportGstSummaryCsv(treatments, companyFilter, dateRange),
    },
    {
      id: 'hsn',
      title: 'HSN / SAC 9973 Summary',
      description: 'Equipment rental services summary by HSN/SAC code, quantity, and tax components.',
      icon: Layers,
      color: 'indigo',
      action: () => exportHsnSummaryCsv(hsnSummary, companyFilter, dateRange),
    },
    {
      id: 'invoices',
      title: 'Outward Invoices Register',
      description: 'Complete tax invoice line listing with GSTIN, place of supply, and individual tax breakdowns.',
      icon: FileText,
      color: 'emerald',
      action: () => exportInvoiceTaxRegisterCsv(invoiceTaxRows, companyFilter, dateRange),
    },
    {
      id: 'receivables',
      title: 'Receivables & Ageing Register',
      description: 'Itemized balances, due dates, days overdue, and ageing bucket distributions.',
      icon: Clock,
      color: 'rose',
      action: () => exportReceivablesRegisterCsv(receivables, companyFilter, dateRange),
    },
    {
      id: 'payments',
      title: 'Payment Transactions Ledger',
      description: 'Active and voided payment records, transaction methods, references, and audit dates.',
      icon: CheckCircle2,
      color: 'emerald',
      action: () => exportPaymentTransactionsCsv(payments, companyFilter, dateRange),
    },
    {
      id: 'customers',
      title: 'Customer Portfolio Analytics',
      description: 'Turnover, valid collections, outstanding balances, and exposure per client entity.',
      icon: Users,
      color: 'blue',
      action: () => exportCustomerAnalyticsCsv(customers, companyFilter, dateRange),
    },
    {
      id: 'trends',
      title: 'Monthly Financial Trends',
      description: 'Month-by-month trajectory of invoiced sales, valid collections, and SJEM vs MNTS totals.',
      icon: TrendingUp,
      color: 'amber',
      action: () => exportMonthlyTrendsCsv(monthlyTrends, companyFilter, dateRange),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Master Workbook Card */}
      <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-emerald-100">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Complete Master Workbook</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Export All Financial Reports (.xlsx)
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            Generates a comprehensive multi-sheet Microsoft Excel workbook containing all 8 financial modules with formatted numbers, active filters applied ({companyFilter.toUpperCase()} | {dateRange.label}), and formula injection protections.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAll}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white hover:bg-neutral-100 text-emerald-950 font-black text-xs sm:text-sm rounded-2xl shadow-lg transition-all hover:scale-[1.02] cursor-pointer shrink-0"
        >
          <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
          <span>Download Master Excel (.xlsx)</span>
        </button>
      </div>

      {/* Security & Sanitization Assurance Banner */}
      <div className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-4 text-xs text-neutral-600 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-neutral-900">Spreadsheet Security & Formula Injection Protections Enforced</p>
          <p className="text-[11px] leading-relaxed text-neutral-500">
            All exports are sanitized to neutralize Dynamic Data Exchange (DDE) and CSV formula injection risks (CWE-1236). Any untrusted client or note fields starting with '=', '+', '-', or '@' are escaped with a leading quote. In addition, UTF-8 Byte Order Marks (BOM) are prepended so Rupee symbols (₹) and Indian regional text open cleanly in Microsoft Excel without character corruption.
          </p>
        </div>
      </div>

      {/* Grid of Individual CSV Exporters */}
      <div>
        <h3 className="text-sm font-bold text-neutral-900 mb-3">Individual Report Datasets (CSV)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {exportCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col justify-between space-y-4 hover:border-neutral-300 transition-all"
              >
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-neutral-100 text-neutral-800 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-neutral-700" />
                  </div>
                  <h4 className="font-bold text-sm text-neutral-900">{card.title}</h4>
                  <p className="text-[11px] text-neutral-500 leading-relaxed">{card.description}</p>
                </div>

                <button
                  type="button"
                  onClick={card.action}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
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

