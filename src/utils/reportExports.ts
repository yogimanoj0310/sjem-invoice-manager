import * as XLSX from 'xlsx';
import {
  BusinessOverviewKPIs,
  GstTaxTreatmentSummary,
  HsnSacSummaryItem,
  InvoiceTaxRow,
  ReceivablesItem,
  MonthlyTrendItem,
  CustomerAnalyticsItem,
  DateRange,
  CompanyFilterOption,
} from './reportCalculations';
import { Payment } from '../types';

/**
 * Sanitizes untrusted text for CSV/Excel to prevent Formula Injection (CSV Injection / CWE-1236).
 * Any text beginning with '=', '+', '-', '@', '\t', '\r' is prefixed with a single apostrophe.
 */
export function sanitizeSpreadsheetField(value: any): any {
  if (value === null || value === undefined) {
    return '';
  }

  // Preserve booleans and numbers
  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : '';
  }

  const str = String(value);
  if (str.length === 0) return '';

  const firstChar = str.charAt(0);
  if (['=', '+', '-', '@', '\t', '\r'].includes(firstChar)) {
    // Escape risky formula triggers
    return `'${str}`;
  }

  return str;
}

/**
 * Encodes CSV cell following RFC 4180
 */
export function formatCsvCell(value: any): string {
  const sanitized = sanitizeSpreadsheetField(value);
  const str = String(sanitized);

  // If contains delimiter, quote, or newline, wrap in quotes and escape internal quotes
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Converts array of rows (objects or arrays) into standard RFC 4180 CSV with UTF-8 BOM
 */
export function generateCsvString(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
  metadataLines: string[] = []
): string {
  const lines: string[] = [];

  // Add metadata comments / header block if any
  for (const meta of metadataLines) {
    lines.push(formatCsvCell(meta));
  }
  if (metadataLines.length > 0) {
    lines.push(''); // blank row after metadata
  }

  // Header row
  lines.push(headers.map(formatCsvCell).join(','));

  // Data rows
  for (const row of rows) {
    lines.push(row.map(formatCsvCell).join(','));
  }

  // Prepend UTF-8 BOM (\uFEFF) for proper Unicode display (e.g., ₹ symbol and Indian text) in Excel
  return '\uFEFF' + lines.join('\r\n');
}

/**
 * Triggers browser download of text/csv content
 */
export function downloadFile(content: BlobPart, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Helper to get clean export file prefix
 */
export function getExportFilenamePrefix(companyFilter: CompanyFilterOption, range: DateRange): string {
  const comp = companyFilter === 'all' ? 'SJEM_MNTS_COMBINED' : companyFilter.toUpperCase();
  const dateTag = `${range.startDate}_to_${range.endDate}`;
  return `${comp}_Report_${dateTag}`;
}

// -------------------------------------------------------------
// Individual CSV Exporters
// -------------------------------------------------------------

export function exportKpiSummaryCsv(
  kpis: BusinessOverviewKPIs,
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = ['Metric', 'Value'];
  const rows = [
    ['Company Filter', companyFilter === 'all' ? 'Both (SJEM & MNTS)' : companyFilter.toUpperCase()],
    ['Reporting Period', range.label],
    ['Date Range', `${range.startDate} to ${range.endDate}`],
    ['Generated At', new Date().toLocaleString('en-IN')],
    ['Eligible Tax Invoices', kpis.eligibleInvoiceCount],
    ['Total Invoiced Amount (₹)', kpis.totalInvoicedAmount],
    ['Total Taxable Turnover (₹)', kpis.totalTaxableTurnover],
    ['Total GST Amount (₹)', kpis.totalGstAmount],
    ['Total CGST (₹)', kpis.totalCgstAmount],
    ['Total SGST (₹)', kpis.totalSgstAmount],
    ['Total IGST (₹)', kpis.totalIgstAmount],
    ['Total Valid Collections (₹)', kpis.totalCollectedAmount],
    ['Outstanding Receivables (₹)', kpis.totalOutstandingAmount],
    ['Fully Paid Invoices', kpis.fullyPaidCount],
    ['Partially Paid Invoices', kpis.partiallyPaidCount],
    ['Unpaid Invoices', kpis.unpaidCount],
    ['Overdue Invoices', kpis.overdueCount],
    ['Overpayment Discrepancies Count', kpis.overpaymentCount],
    ['Overpayment Total (₹)', kpis.overpaymentTotal],
    ['Segregated Draft Records (Excluded)', kpis.draftInvoiceCount],
    ['Draft Value Excluded (₹)', kpis.draftTotalAmount],
  ];

  const csv = generateCsvString(headers, rows);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Overview_KPIs.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportGstSummaryCsv(
  treatments: GstTaxTreatmentSummary[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'Tax Treatment',
    'Invoice Count',
    'Taxable Value (₹)',
    'CGST (₹)',
    'SGST (₹)',
    'IGST (₹)',
    'Total GST (₹)',
    'Total Invoice Value (₹)',
  ];

  const rows = treatments.map((t) => [
    t.treatment,
    t.invoiceCount,
    t.taxableAmount,
    t.cgstAmount,
    t.sgstAmount,
    t.igstAmount,
    t.totalGst,
    t.totalInvoiceValue,
  ]);

  const meta = [
    `GST Summary & GSTR-1 Aid (${companyFilter.toUpperCase()})`,
    `Period: ${range.label} (${range.startDate} to ${range.endDate})`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
    `Note: This internally generated report is a reconciliation aid, not a substitute for GST portal filing.`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_GST_Summary.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportHsnSummaryCsv(
  hsnItems: HsnSacSummaryItem[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'HSN/SAC Code',
    'Description',
    'Total Quantity',
    'Unit (UOM)',
    'Taxable Value (₹)',
    'CGST (₹)',
    'SGST (₹)',
    'IGST (₹)',
    'Total GST (₹)',
    'Total Amount (₹)',
    'Line Items Count',
  ];

  const rows = hsnItems.map((h) => [
    h.hsnSac,
    h.description,
    h.quantity,
    h.unit,
    h.taxableAmount,
    h.cgstAmount,
    h.sgstAmount,
    h.igstAmount,
    h.totalGstAmount,
    h.totalAmount,
    h.lineItemCount,
  ]);

  const meta = [
    `HSN/SAC 12-Digit Summary (${companyFilter.toUpperCase()})`,
    `Period: ${range.label}`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_HSN_SAC_Summary.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportInvoiceTaxRegisterCsv(
  taxRows: InvoiceTaxRow[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'Invoice Number',
    'Invoice Date',
    'Company',
    'Customer Name',
    'Recipient GSTIN',
    'Place of Supply',
    'Supply Type',
    'B2B / B2C',
    'Taxable Amount (₹)',
    'CGST (₹)',
    'SGST (₹)',
    'IGST (₹)',
    'Total GST (₹)',
    'Round Off (₹)',
    'Grand Total (₹)',
    'Validation Warnings',
  ];

  const rows = taxRows.map((r) => [
    r.invoiceNumber,
    r.invoiceDate,
    r.companyName,
    r.customerName,
    r.customerGstin,
    `${r.placeOfSupply} (${r.placeOfSupplyCode})`,
    r.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)',
    r.isB2B ? 'B2B' : 'B2C',
    r.taxableAmount,
    r.cgstAmount,
    r.sgstAmount,
    r.igstAmount,
    r.totalGstAmount,
    r.roundOff,
    r.grandTotal,
    r.validationWarnings.join(' | ') || 'OK',
  ]);

  const meta = [
    `Outward Tax Invoice Register (${companyFilter.toUpperCase()})`,
    `Period: ${range.label}`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Invoice_Tax_Register.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportReceivablesRegisterCsv(
  receivables: ReceivablesItem[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'Invoice Number',
    'Invoice Date',
    'Due Date',
    'Due Date Policy',
    'Company',
    'Customer Name',
    'Customer Phone',
    'Invoice Total (₹)',
    'Valid Payments (₹)',
    'Outstanding Balance (₹)',
    'Payment Status',
    'Overdue?',
    'Days Overdue',
    'Ageing Bucket',
    'Discrepancy Flags',
  ];

  const rows = receivables.map((r) => [
    r.invoiceNumber,
    r.invoiceDate,
    r.dueDate,
    r.dueDateFallbackUsed ? 'Standard 15 Days Fallback' : 'Explicit Due Date',
    r.companyName,
    r.customerName,
    r.customerPhone || '',
    r.invoiceTotal,
    r.validPaymentsReceived,
    r.outstandingBalance,
    r.paymentStatus.toUpperCase(),
    r.isOverdue ? 'YES' : 'NO',
    r.daysOverdue,
    r.ageingBucket,
    r.discrepancyNote || 'None',
  ]);

  const meta = [
    `Receivables & Ageing Analysis (${companyFilter.toUpperCase()})`,
    `Period: ${range.label}`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Receivables_Ageing.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportPaymentTransactionsCsv(
  payments: Payment[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'Payment ID',
    'Invoice Number',
    'Payment Date',
    'Company',
    'Customer Name',
    'Amount (₹)',
    'Payment Method',
    'Reference / UTR Number',
    'Status',
    'Void Reason',
    'Recorded At',
  ];

  const rows = payments.map((p) => [
    p.id,
    p.invoiceNumber,
    p.paymentDate,
    p.companyId === 'mnts' ? 'M N TRADING AND SERVICES' : 'SAI JYOTHI EARTH MOVERS',
    p.customerName || '',
    p.amount,
    p.paymentMethod,
    p.referenceNumber || '',
    p.status.toUpperCase(),
    p.voidReason || '',
    p.createdAt || '',
  ]);

  const meta = [
    `Payment Transactions Ledger (${companyFilter.toUpperCase()})`,
    `Period: ${range.label}`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Payment_Transactions.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportCustomerAnalyticsCsv(
  customers: CustomerAnalyticsItem[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'Customer Name',
    'Company Name',
    'GSTIN',
    'Phone',
    'State',
    'Companies Billed',
    'Invoice Count',
    'Total Invoiced (₹)',
    'Total Taxable (₹)',
    'Total GST (₹)',
    'Total Collected (₹)',
    'Outstanding Balance (₹)',
    'Average Invoice Value (₹)',
    'Overdue Invoices Count',
    'Overdue Exposure (₹)',
    'Last Invoice Date',
    'Last Payment Date',
  ];

  const rows = customers.map((c) => [
    c.customerName,
    c.companyName,
    c.gstin,
    c.phone,
    c.state,
    c.companiesBilled.map((b) => b.toUpperCase()).join(', '),
    c.invoiceCount,
    c.totalInvoiced,
    c.totalTaxable,
    c.totalGst,
    c.totalCollected,
    c.outstandingBalance,
    c.averageInvoiceValue,
    c.overdueInvoiceCount,
    c.overdueAmount,
    c.lastInvoiceDate,
    c.lastPaymentDate || 'None recorded',
  ]);

  const meta = [
    `Customer Performance & Exposure Analytics (${companyFilter.toUpperCase()})`,
    `Period: ${range.label}`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Customer_Analytics.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

export function exportMonthlyTrendsCsv(
  trends: MonthlyTrendItem[],
  companyFilter: CompanyFilterOption,
  range: DateRange
) {
  const headers = [
    'Month',
    'Financial Year',
    'Invoice Count',
    'Invoiced Amount (₹)',
    'Taxable Turnover (₹)',
    'Total GST (₹)',
    'Valid Collections (₹)',
    'SJEM Invoiced (₹)',
    'MNTS Invoiced (₹)',
    'SJEM Collections (₹)',
    'MNTS Collections (₹)',
  ];

  const rows = trends.map((t) => [
    t.monthLabel,
    t.financialYear,
    t.invoiceCount,
    t.invoicedAmount,
    t.taxableAmount,
    t.totalGst,
    t.collectionsAmount,
    t.sjemInvoicedAmount,
    t.mntsInvoicedAmount,
    t.sjemCollectionsAmount,
    t.mntsCollectionsAmount,
  ]);

  const meta = [
    `Monthly Trends & Comparative Analysis (${companyFilter.toUpperCase()})`,
    `Period: ${range.label}`,
    `Generated: ${new Date().toLocaleString('en-IN')}`,
  ];

  const csv = generateCsvString(headers, rows, meta);
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Monthly_Trends.csv`;
  downloadFile(csv, filename, 'text/csv;charset=utf-8;');
}

// -------------------------------------------------------------
// Comprehensive Multi-Sheet Excel Workbook Export (.xlsx)
// -------------------------------------------------------------

export function exportCompleteExcelWorkbook(params: {
  kpis: BusinessOverviewKPIs;
  treatments: GstTaxTreatmentSummary[];
  hsnItems: HsnSacSummaryItem[];
  taxRows: InvoiceTaxRow[];
  receivables: ReceivablesItem[];
  payments: Payment[];
  customers: CustomerAnalyticsItem[];
  trends: MonthlyTrendItem[];
  companyFilter: CompanyFilterOption;
  range: DateRange;
}) {
  const {
    kpis,
    treatments,
    hsnItems,
    taxRows,
    receivables,
    payments,
    customers,
    trends,
    companyFilter,
    range,
  } = params;

  const workbook = XLSX.utils.book_new();

  // Helper to convert objects to sanitized 2D arrays with formula protection
  const buildSanitizedSheet = (
    headers: string[],
    dataRows: (string | number | boolean | null | undefined)[][]
  ) => {
    const sanitizedData = [
      headers.map(sanitizeSpreadsheetField),
      ...dataRows.map((r) => r.map(sanitizeSpreadsheetField)),
    ];
    return XLSX.utils.aoa_to_sheet(sanitizedData);
  };

  // 1. Overview KPIs Sheet
  const kpiRows = [
    ['Company Filter', companyFilter === 'all' ? 'Both (SJEM & MNTS)' : companyFilter.toUpperCase()],
    ['Reporting Period', range.label],
    ['Date Range', `${range.startDate} to ${range.endDate}`],
    ['Generated At', new Date().toLocaleString('en-IN')],
    ['Eligible Tax Invoices', kpis.eligibleInvoiceCount],
    ['Total Invoiced Amount (₹)', kpis.totalInvoicedAmount],
    ['Total Taxable Turnover (₹)', kpis.totalTaxableTurnover],
    ['Total GST Amount (₹)', kpis.totalGstAmount],
    ['Total CGST (₹)', kpis.totalCgstAmount],
    ['Total SGST (₹)', kpis.totalSgstAmount],
    ['Total IGST (₹)', kpis.totalIgstAmount],
    ['Total Valid Collections (₹)', kpis.totalCollectedAmount],
    ['Outstanding Receivables (₹)', kpis.totalOutstandingAmount],
    ['Fully Paid Invoices', kpis.fullyPaidCount],
    ['Partially Paid Invoices', kpis.partiallyPaidCount],
    ['Unpaid Invoices', kpis.unpaidCount],
    ['Overdue Invoices', kpis.overdueCount],
    ['Overpayment Discrepancies Count', kpis.overpaymentCount],
    ['Overpayment Total (₹)', kpis.overpaymentTotal],
    ['Segregated Draft Records (Excluded)', kpis.draftInvoiceCount],
    ['Draft Value Excluded (₹)', kpis.draftTotalAmount],
  ];
  const kpiSheet = buildSanitizedSheet(['Metric', 'Value'], kpiRows);
  XLSX.utils.book_append_sheet(workbook, kpiSheet, 'Overview KPIs');

  // 2. GST Summary Sheet
  const gstHeaders = ['Tax Treatment', 'Invoice Count', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total GST', 'Total Invoice Value'];
  const gstRows = treatments.map((t) => [
    t.treatment,
    t.invoiceCount,
    t.taxableAmount,
    t.cgstAmount,
    t.sgstAmount,
    t.igstAmount,
    t.totalGst,
    t.totalInvoiceValue,
  ]);
  const gstSheet = buildSanitizedSheet(gstHeaders, gstRows);
  XLSX.utils.book_append_sheet(workbook, gstSheet, 'GST Summary');

  // 3. HSN/SAC Summary Sheet
  const hsnHeaders = ['HSN/SAC', 'Description', 'Quantity', 'Unit', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Total GST', 'Total Amount', 'Line Items'];
  const hsnRows = hsnItems.map((h) => [
    h.hsnSac,
    h.description,
    h.quantity,
    h.unit,
    h.taxableAmount,
    h.cgstAmount,
    h.sgstAmount,
    h.igstAmount,
    h.totalGstAmount,
    h.totalAmount,
    h.lineItemCount,
  ]);
  const hsnSheet = buildSanitizedSheet(hsnHeaders, hsnRows);
  XLSX.utils.book_append_sheet(workbook, hsnSheet, 'HSN SAC');

  // 4. Invoices Register Sheet
  const invHeaders = [
    'Invoice Number',
    'Date',
    'Company',
    'Customer Name',
    'Recipient GSTIN',
    'Place of Supply',
    'Supply Type',
    'B2B/B2C',
    'Taxable Amount',
    'CGST',
    'SGST',
    'IGST',
    'Total GST',
    'Round Off',
    'Grand Total',
    'Validation Warnings',
  ];
  const invRows = taxRows.map((r) => [
    r.invoiceNumber,
    r.invoiceDate,
    r.companyName,
    r.customerName,
    r.customerGstin,
    `${r.placeOfSupply} (${r.placeOfSupplyCode})`,
    r.isInterState ? 'Inter-State' : 'Intra-State',
    r.isB2B ? 'B2B' : 'B2C',
    r.taxableAmount,
    r.cgstAmount,
    r.sgstAmount,
    r.igstAmount,
    r.totalGstAmount,
    r.roundOff,
    r.grandTotal,
    r.validationWarnings.join(' | ') || 'OK',
  ]);
  const invSheet = buildSanitizedSheet(invHeaders, invRows);
  XLSX.utils.book_append_sheet(workbook, invSheet, 'Invoices Register');

  // 5. Receivables Ageing Sheet
  const recHeaders = [
    'Invoice Number',
    'Date',
    'Due Date',
    'Due Date Policy',
    'Company',
    'Customer Name',
    'Customer Phone',
    'Invoice Total',
    'Valid Payments',
    'Outstanding Balance',
    'Status',
    'Overdue',
    'Days Overdue',
    'Ageing Bucket',
    'Discrepancy Flags',
  ];
  const recRows = receivables.map((r) => [
    r.invoiceNumber,
    r.invoiceDate,
    r.dueDate,
    r.dueDateFallbackUsed ? '15 Days Fallback' : 'Explicit Due Date',
    r.companyName,
    r.customerName,
    r.customerPhone || '',
    r.invoiceTotal,
    r.validPaymentsReceived,
    r.outstandingBalance,
    r.paymentStatus.toUpperCase(),
    r.isOverdue ? 'YES' : 'NO',
    r.daysOverdue,
    r.ageingBucket,
    r.discrepancyNote || 'None',
  ]);
  const recSheet = buildSanitizedSheet(recHeaders, recRows);
  XLSX.utils.book_append_sheet(workbook, recSheet, 'Receivables Ageing');

  // 6. Payments Ledger Sheet
  const pmtHeaders = [
    'Payment ID',
    'Invoice Number',
    'Payment Date',
    'Company',
    'Customer Name',
    'Amount',
    'Method',
    'Reference / UTR',
    'Status',
    'Void Reason',
    'Recorded At',
  ];
  const pmtRows = payments.map((p) => [
    p.id,
    p.invoiceNumber,
    p.paymentDate,
    p.companyId === 'mnts' ? 'M N TRADING AND SERVICES' : 'SAI JYOTHI EARTH MOVERS',
    p.customerName || '',
    p.amount,
    p.paymentMethod,
    p.referenceNumber || '',
    p.status.toUpperCase(),
    p.voidReason || '',
    p.createdAt || '',
  ]);
  const pmtSheet = buildSanitizedSheet(pmtHeaders, pmtRows);
  XLSX.utils.book_append_sheet(workbook, pmtSheet, 'Payments Ledger');

  // 7. Customers Sheet
  const custHeaders = [
    'Customer Name',
    'Company Name',
    'GSTIN',
    'Phone',
    'State',
    'Companies Billed',
    'Invoices Count',
    'Total Invoiced',
    'Taxable Turnover',
    'Total GST',
    'Total Collected',
    'Outstanding Balance',
    'Avg Invoice Value',
    'Overdue Count',
    'Overdue Exposure',
    'Last Invoice Date',
    'Last Payment Date',
  ];
  const custRows = customers.map((c) => [
    c.customerName,
    c.companyName,
    c.gstin,
    c.phone,
    c.state,
    c.companiesBilled.map((b) => b.toUpperCase()).join(', '),
    c.invoiceCount,
    c.totalInvoiced,
    c.totalTaxable,
    c.totalGst,
    c.totalCollected,
    c.outstandingBalance,
    c.averageInvoiceValue,
    c.overdueInvoiceCount,
    c.overdueAmount,
    c.lastInvoiceDate,
    c.lastPaymentDate || 'None',
  ]);
  const custSheet = buildSanitizedSheet(custHeaders, custRows);
  XLSX.utils.book_append_sheet(workbook, custSheet, 'Customer Analytics');

  // 8. Monthly Trends Sheet
  const trendHeaders = [
    'Month',
    'Financial Year',
    'Invoices Count',
    'Invoiced Amount',
    'Taxable Turnover',
    'Total GST',
    'Valid Collections',
    'SJEM Invoiced',
    'MNTS Invoiced',
    'SJEM Collections',
    'MNTS Collections',
  ];
  const trendRows = trends.map((t) => [
    t.monthLabel,
    t.financialYear,
    t.invoiceCount,
    t.invoicedAmount,
    t.taxableAmount,
    t.totalGst,
    t.collectionsAmount,
    t.sjemInvoicedAmount,
    t.mntsInvoicedAmount,
    t.sjemCollectionsAmount,
    t.mntsCollectionsAmount,
  ]);
  const trendSheet = buildSanitizedSheet(trendHeaders, trendRows);
  XLSX.utils.book_append_sheet(workbook, trendSheet, 'Monthly Trends');

  // Write Excel file
  const filename = `${getExportFilenamePrefix(companyFilter, range)}_Master_Financial_Report.xlsx`;
  XLSX.writeFile(workbook, filename);
}

