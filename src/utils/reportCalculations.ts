import { Invoice, Payment, Customer, InvoiceItem } from '../types';

export type CompanyFilterOption = 'all' | 'sjem' | 'mnts';

export type DatePresetOption =
  | 'this_month'
  | 'previous_month'
  | 'this_quarter'
  | 'current_fy'
  | 'previous_fy'
  | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  label: string;
}

export interface BusinessOverviewKPIs {
  eligibleInvoiceCount: number;
  draftInvoiceCount: number;
  draftTotalAmount: number;
  totalInvoicedAmount: number;
  totalTaxableTurnover: number;
  totalGstAmount: number;
  totalCgstAmount: number;
  totalSgstAmount: number;
  totalIgstAmount: number;
  totalCollectedAmount: number;
  totalOutstandingAmount: number;
  fullyPaidCount: number;
  partiallyPaidCount: number;
  unpaidCount: number;
  overdueCount: number;
  overpaymentCount: number;
  overpaymentTotal: number;
}

export interface GstTaxTreatmentSummary {
  treatment: 'B2B Intra-State' | 'B2B Inter-State' | 'B2C Intra-State' | 'B2C Inter-State' | 'Exempt / Nil Rated';
  invoiceCount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGst: number;
  totalInvoiceValue: number;
}

export interface HsnSacSummaryItem {
  hsnSac: string;
  description: string;
  quantity: number;
  unit: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  totalAmount: number;
  lineItemCount: number;
}

export interface InvoiceTaxRow {
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  companyId: 'sjem' | 'mnts';
  companyName: string;
  customerId: string;
  customerName: string;
  customerGstin: string;
  placeOfSupply: string;
  placeOfSupplyCode: string;
  isInterState: boolean;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalGstAmount: number;
  roundOff: number;
  grandTotal: number;
  isB2B: boolean;
  validationWarnings: string[];
}

export interface ReceivablesItem {
  invoiceId: string;
  invoiceNumber: string;
  companyId: 'sjem' | 'mnts';
  companyName: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  invoiceDate: string;
  dueDate: string;
  dueDateFallbackUsed: boolean;
  invoiceTotal: number;
  validPaymentsReceived: number;
  outstandingBalance: number;
  paymentStatus: 'paid' | 'partially_paid' | 'unpaid';
  isOverdue: boolean;
  daysOverdue: number;
  ageingBucket: 'Not yet due' | '1–30 days overdue' | '31–60 days overdue' | '61–90 days overdue' | 'More than 90 days overdue';
  hasDiscrepancy: boolean;
  discrepancyNote?: string;
  payments: Payment[];
}

export interface AgeingBucketSummary {
  bucket: 'Not yet due' | '1–30 days overdue' | '31–60 days overdue' | '61–90 days overdue' | 'More than 90 days overdue';
  invoiceCount: number;
  outstandingAmount: number;
}

export interface MonthlyTrendItem {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Apr 2026"
  financialYear: string; // e.g. "26-27"
  invoiceCount: number;
  taxableAmount: number;
  totalGst: number;
  invoicedAmount: number;
  collectionsAmount: number;
  sjemInvoicedAmount: number;
  mntsInvoicedAmount: number;
  sjemCollectionsAmount: number;
  mntsCollectionsAmount: number;
}

export interface CustomerAnalyticsItem {
  customerId: string;
  customerName: string;
  companyName: string;
  gstin: string;
  phone: string;
  state: string;
  invoiceCount: number;
  totalInvoiced: number;
  totalTaxable: number;
  totalGst: number;
  totalCollected: number;
  outstandingBalance: number;
  averageInvoiceValue: number;
  companiesBilled: Array<'sjem' | 'mnts'>;
  overdueInvoiceCount: number;
  overdueAmount: number;
  lastInvoiceDate: string;
  lastPaymentDate?: string;
}

const CURRENCY_PRECISION = 0.01;

/**
 * Returns formatted date string YYYY-MM-DD from Date or string
 */
export function toIsoDate(d: Date | string): string {
  if (typeof d === 'string') {
    const trimmed = d.trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  }
  const dateObj = typeof d === 'string' ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return '';
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns DateRange for Indian Financial Year (Apr 1 to Mar 31)
 */
export function getIndianFinancialYearRange(refDate: Date = new Date(), offsetYears: number = 0): DateRange {
  const year = refDate.getFullYear();
  const month = refDate.getMonth() + 1; // 1-12
  const fyStartYear = (month < 4 ? year - 1 : year) + offsetYears;
  const fyEndYear = fyStartYear + 1;

  const startStr = `${fyStartYear}-04-01`;
  const endStr = `${fyEndYear}-03-31`;
  const fyCode = `FY ${String(fyStartYear).slice(-2)}-${String(fyEndYear).slice(-2)}`;

  return {
    startDate: startStr,
    endDate: endStr,
    label: `${fyCode} (1 Apr ${fyStartYear} – 31 Mar ${fyEndYear})`,
  };
}

/**
 * Returns DateRange for Indian financial quarters:
 * Q1: Apr 1 - Jun 30
 * Q2: Jul 1 - Sep 30
 * Q3: Oct 1 - Dec 31
 * Q4: Jan 1 - Mar 31
 */
export function getIndianQuarterRange(refDate: Date = new Date()): DateRange {
  const year = refDate.getFullYear();
  const month = refDate.getMonth() + 1; // 1-12

  let qNumber = 1;
  let qStart = '';
  let qEnd = '';
  let qYear = year;

  if (month >= 4 && month <= 6) {
    qNumber = 1;
    qStart = `${year}-04-01`;
    qEnd = `${year}-06-30`;
  } else if (month >= 7 && month <= 9) {
    qNumber = 2;
    qStart = `${year}-07-01`;
    qEnd = `${year}-09-30`;
  } else if (month >= 10 && month <= 12) {
    qNumber = 3;
    qStart = `${year}-10-01`;
    qEnd = `${year}-12-31`;
  } else {
    // Jan - Mar (Q4 of financial year starting in year-1)
    qNumber = 4;
    qStart = `${year}-01-01`;
    qEnd = `${year}-03-31`;
    qYear = year - 1;
  }

  const fyCode = `FY ${String(month < 4 ? year - 1 : year).slice(-2)}-${String(month < 4 ? year : year + 1).slice(-2)}`;

  return {
    startDate: qStart,
    endDate: qEnd,
    label: `Q${qNumber} ${fyCode} (${qStart} to ${qEnd})`,
  };
}

/**
 * Returns DateRange for a single month
 */
export function getMonthRange(refDate: Date = new Date(), offsetMonths: number = 0): DateRange {
  const d = new Date(refDate.getFullYear(), refDate.getMonth() + offsetMonths, 1);
  const year = d.getFullYear();
  const monthNum = d.getMonth() + 1;
  const monthStr = String(monthNum).padStart(2, '0');

  const startDate = `${year}-${monthStr}-01`;
  const lastDay = new Date(year, monthNum, 0).getDate();
  const endDate = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

  const monthLabel = d.toLocaleString('en-IN', { month: 'short', year: 'numeric' });

  return {
    startDate,
    endDate,
    label: `${monthLabel} (1–${lastDay} ${monthLabel})`,
  };
}

/**
 * Generates DateRange for given preset
 */
export function getDateRangeForPreset(
  preset: DatePresetOption,
  customStart?: string,
  customEnd?: string,
  refDate: Date = new Date()
): DateRange {
  switch (preset) {
    case 'this_month':
      return getMonthRange(refDate, 0);
    case 'previous_month':
      return getMonthRange(refDate, -1);
    case 'this_quarter':
      return getIndianQuarterRange(refDate);
    case 'current_fy':
      return getIndianFinancialYearRange(refDate, 0);
    case 'previous_fy':
      return getIndianFinancialYearRange(refDate, -1);
    case 'custom': {
      const s = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart.trim()) ? customStart.trim() : '2026-04-01';
      const e = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd.trim()) ? customEnd.trim() : toIsoDate(refDate);
      return {
        startDate: s <= e ? s : e,
        endDate: s <= e ? e : s,
        label: `Custom: ${s} to ${e}`,
      };
    }
  }
}

/**
 * Checks whether an ISO date string falls inside the range [startDate, endDate]
 */
export function isDateWithinRange(dateStr: string | undefined | null, range: DateRange): boolean {
  if (!dateStr) return false;
  const trimmed = dateStr.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  return trimmed >= range.startDate && trimmed <= range.endDate;
}

/**
 * Normalize company id strictly to 'sjem' | 'mnts'
 */
export function normalizeCompanyId(companyId?: string | null): 'sjem' | 'mnts' {
  if (!companyId) return 'sjem';
  const lower = companyId.trim().toLowerCase();
  return lower === 'mnts' ? 'mnts' : 'sjem';
}

/**
 * Display name for company ID
 */
export function getCompanyDisplayName(companyId: 'sjem' | 'mnts' | string): string {
  const norm = normalizeCompanyId(companyId);
  return norm === 'mnts' ? 'M N TRADING AND SERVICES' : 'SAI JYOTHI EARTH MOVERS';
}

/**
 * Filters invoices by company selector and date range.
 * Segregates draft invoices and cancelled invoices.
 */
export function filterInvoices(params: {
  invoices: Invoice[];
  companyFilter: CompanyFilterOption;
  dateRange: DateRange;
}): {
  eligibleInvoices: Invoice[];
  draftInvoices: Invoice[];
  cancelledInvoices: Invoice[];
} {
  const { invoices, companyFilter, dateRange } = params;

  const eligibleInvoices: Invoice[] = [];
  const draftInvoices: Invoice[] = [];
  const cancelledInvoices: Invoice[] = [];

  for (const inv of invoices) {
    const compId = normalizeCompanyId(inv.companyId);
    if (companyFilter !== 'all' && compId !== companyFilter) {
      continue;
    }

    if (!isDateWithinRange(inv.invoiceDate, dateRange)) {
      continue;
    }

    // Check status
    const statusLower = (inv.status || '').toLowerCase().trim();
    if (statusLower === 'draft') {
      draftInvoices.push(inv);
    } else if (statusLower === 'cancelled' || statusLower === 'void') {
      cancelledInvoices.push(inv);
    } else {
      eligibleInvoices.push(inv);
    }
  }

  return { eligibleInvoices, draftInvoices, cancelledInvoices };
}

/**
 * Collects active, valid payments linked to an invoice.
 * Strictly ignores voided/reversed payments and payments belonging to another invoice.
 * Aligns with paymentTracking.ts (status !== 'voided') while guarding against voidedAt and non-active statuses.
 */
export function getValidActivePayments(invoice: Invoice, payments: Payment[]): Payment[] {
  return payments.filter(
    (p) =>
      p.invoiceId === invoice.id &&
      p.status !== 'voided' &&
      !p.voidedAt &&
      (!p.status || p.status === 'active')
  );
}

/**
 * Computes business overview KPIs
 */
export function calculateBusinessOverviewKPIs(params: {
  eligibleInvoices: Invoice[];
  draftInvoices: Invoice[];
  payments: Payment[];
}): BusinessOverviewKPIs {
  const { eligibleInvoices, draftInvoices, payments } = params;

  let totalInvoicedAmount = 0;
  let totalTaxableTurnover = 0;
  let totalGstAmount = 0;
  let totalCgstAmount = 0;
  let totalSgstAmount = 0;
  let totalIgstAmount = 0;
  let totalCollectedAmount = 0;
  let totalOutstandingAmount = 0;

  let fullyPaidCount = 0;
  let partiallyPaidCount = 0;
  let unpaidCount = 0;
  let overdueCount = 0;
  let overpaymentCount = 0;
  let overpaymentTotal = 0;

  const todayStr = toIsoDate(new Date());

  for (const inv of eligibleInvoices) {
    const grandTotal = Number(inv.grandTotal) || 0;
    const taxable = Number(inv.taxableAmount) || 0;
    const totalGst = Number(inv.totalGstAmount) || 0;
    const cgst = Number(inv.cgstAmount) || 0;
    const sgst = Number(inv.sgstAmount) || 0;
    const igst = Number(inv.igstAmount) || 0;

    totalInvoicedAmount += grandTotal;
    totalTaxableTurnover += taxable;
    totalGstAmount += totalGst;
    totalCgstAmount += cgst;
    totalSgstAmount += sgst;
    totalIgstAmount += igst;

    const activePayments = getValidActivePayments(inv, payments);
    const paidSum = activePayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const roundedPaid = Math.round(paidSum * 100) / 100;

    totalCollectedAmount += roundedPaid;

    const rawBal = grandTotal - roundedPaid;
    let balance = Math.max(0, Math.round(rawBal * 100) / 100);
    if (balance <= CURRENCY_PRECISION) {
      balance = 0;
    }
    totalOutstandingAmount += balance;

    // Discrepancy: overpayment
    if (roundedPaid > grandTotal + CURRENCY_PRECISION) {
      overpaymentCount++;
      overpaymentTotal += (roundedPaid - grandTotal);
    }

    // Payment status counts
    if (balance === 0 && roundedPaid > 0) {
      fullyPaidCount++;
    } else if (roundedPaid > 0 && balance > 0) {
      partiallyPaidCount++;
    } else {
      unpaidCount++;
    }

    // Overdue count (only if outstanding > 0 and due date passed)
    if (balance > 0 && inv.dueDate) {
      const trimmedDue = String(inv.dueDate).trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDue) && trimmedDue < todayStr) {
        overdueCount++;
      }
    }
  }

  const draftInvoiceCount = draftInvoices.length;
  const draftTotalAmount = draftInvoices.reduce((acc, inv) => acc + (Number(inv.grandTotal) || 0), 0);

  return {
    eligibleInvoiceCount: eligibleInvoices.length,
    draftInvoiceCount,
    draftTotalAmount: Math.round(draftTotalAmount * 100) / 100,
    totalInvoicedAmount: Math.round(totalInvoicedAmount * 100) / 100,
    totalTaxableTurnover: Math.round(totalTaxableTurnover * 100) / 100,
    totalGstAmount: Math.round(totalGstAmount * 100) / 100,
    totalCgstAmount: Math.round(totalCgstAmount * 100) / 100,
    totalSgstAmount: Math.round(totalSgstAmount * 100) / 100,
    totalIgstAmount: Math.round(totalIgstAmount * 100) / 100,
    totalCollectedAmount: Math.round(totalCollectedAmount * 100) / 100,
    totalOutstandingAmount: Math.round(totalOutstandingAmount * 100) / 100,
    fullyPaidCount,
    partiallyPaidCount,
    unpaidCount,
    overdueCount,
    overpaymentCount,
    overpaymentTotal: Math.round(overpaymentTotal * 100) / 100,
  };
}

/**
 * Summarizes GST data into B2B / B2C intra-state and inter-state buckets
 */
export function calculateGstTaxTreatments(invoices: Invoice[]): GstTaxTreatmentSummary[] {
  const buckets: Record<string, GstTaxTreatmentSummary> = {
    'B2B Intra-State': {
      treatment: 'B2B Intra-State',
      invoiceCount: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGst: 0,
      totalInvoiceValue: 0,
    },
    'B2B Inter-State': {
      treatment: 'B2B Inter-State',
      invoiceCount: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGst: 0,
      totalInvoiceValue: 0,
    },
    'B2C Intra-State': {
      treatment: 'B2C Intra-State',
      invoiceCount: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGst: 0,
      totalInvoiceValue: 0,
    },
    'B2C Inter-State': {
      treatment: 'B2C Inter-State',
      invoiceCount: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGst: 0,
      totalInvoiceValue: 0,
    },
    'Exempt / Nil Rated': {
      treatment: 'Exempt / Nil Rated',
      invoiceCount: 0,
      taxableAmount: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGst: 0,
      totalInvoiceValue: 0,
    },
  };

  for (const inv of invoices) {
    const isB2B = !!(inv.customer?.gstin && inv.customer.gstin.trim().length > 0);
    const isInterState = !!inv.isInterState;
    const taxable = Number(inv.taxableAmount) || 0;
    const cgst = Number(inv.cgstAmount) || 0;
    const sgst = Number(inv.sgstAmount) || 0;
    const igst = Number(inv.igstAmount) || 0;
    const totalGst = Number(inv.totalGstAmount) || 0;
    const grandTotal = Number(inv.grandTotal) || 0;

    let key = '';
    if (totalGst === 0 && taxable > 0) {
      key = 'Exempt / Nil Rated';
    } else if (isB2B) {
      key = isInterState ? 'B2B Inter-State' : 'B2B Intra-State';
    } else {
      key = isInterState ? 'B2C Inter-State' : 'B2C Intra-State';
    }

    const b = buckets[key] || buckets['B2C Intra-State'];
    b.invoiceCount += 1;
    b.taxableAmount += taxable;
    b.cgstAmount += cgst;
    b.sgstAmount += sgst;
    b.igstAmount += igst;
    b.totalGst += totalGst;
    b.totalInvoiceValue += grandTotal;
  }

  // Return non-empty or standard 4 categories
  return Object.values(buckets).map((b) => ({
    ...b,
    taxableAmount: Math.round(b.taxableAmount * 100) / 100,
    cgstAmount: Math.round(b.cgstAmount * 100) / 100,
    sgstAmount: Math.round(b.sgstAmount * 100) / 100,
    igstAmount: Math.round(b.igstAmount * 100) / 100,
    totalGst: Math.round(b.totalGst * 100) / 100,
    totalInvoiceValue: Math.round(b.totalInvoiceValue * 100) / 100,
  }));
}

/**
 * Builds HSN/SAC summary from line items of eligible invoices
 */
export function calculateHsnSacSummary(invoices: Invoice[]): HsnSacSummaryItem[] {
  const map = new Map<string, HsnSacSummaryItem>();

  for (const inv of invoices) {
    const items = inv.items || [];
    for (const it of items) {
      const code = (it.hsnSac || '9973').trim();
      const unit = (it.unit || 'Units').trim();
      const key = `${code}_${unit}`;

      const existing = map.get(key) || {
        hsnSac: code,
        description: it.description || 'Support / Equipment Rental Services',
        quantity: 0,
        unit,
        taxableAmount: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalGstAmount: 0,
        totalAmount: 0,
        lineItemCount: 0,
      };

      existing.quantity += Number(it.quantity) || 0;
      existing.taxableAmount += Number(it.taxableAmount) || 0;
      existing.cgstAmount += Number(it.cgstAmount) || 0;
      existing.sgstAmount += Number(it.sgstAmount) || 0;
      existing.igstAmount += Number(it.igstAmount) || 0;
      existing.totalGstAmount += (Number(it.cgstAmount) || 0) + (Number(it.sgstAmount) || 0) + (Number(it.igstAmount) || 0);
      existing.totalAmount += Number(it.totalAmount) || 0;
      existing.lineItemCount += 1;

      map.set(key, existing);
    }
  }

  return Array.from(map.values()).map((h) => ({
    ...h,
    quantity: Math.round(h.quantity * 100) / 100,
    taxableAmount: Math.round(h.taxableAmount * 100) / 100,
    cgstAmount: Math.round(h.cgstAmount * 100) / 100,
    sgstAmount: Math.round(h.sgstAmount * 100) / 100,
    igstAmount: Math.round(h.igstAmount * 100) / 100,
    totalGstAmount: Math.round(h.totalGstAmount * 100) / 100,
    totalAmount: Math.round(h.totalAmount * 100) / 100,
  }));
}

/**
 * Builds invoice-level tax register with validation checks
 */
export function buildInvoiceTaxRows(invoices: Invoice[]): InvoiceTaxRow[] {
  return invoices.map((inv) => {
    const compId = normalizeCompanyId(inv.companyId);
    const compName = getCompanyDisplayName(compId);
    const isB2B = !!(inv.customer?.gstin && inv.customer.gstin.trim().length > 0);

    const warnings: string[] = [];
    const storedGst = Number(inv.totalGstAmount) || 0;
    const computedParts = (Number(inv.cgstAmount) || 0) + (Number(inv.sgstAmount) || 0) + (Number(inv.igstAmount) || 0);
    if (Math.abs(storedGst - computedParts) > 0.05) {
      warnings.push(`Tax mismatch: stored total (${storedGst}) != component sum (${computedParts})`);
    }

    if (!inv.invoiceDate) {
      warnings.push('Missing invoice date');
    }

    if (!inv.placeOfSupply && !inv.placeOfSupplyCode) {
      warnings.push('Missing place of supply');
    }

    if (isB2B) {
      const gstin = inv.customer?.gstin?.trim() || '';
      if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin)) {
        warnings.push(`Irregular GSTIN format: "${gstin}"`);
      }
    }

    return {
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber || 'UNNUMBERED',
      invoiceDate: inv.invoiceDate || '',
      companyId: compId,
      companyName: compName,
      customerId: inv.customerId || inv.customer?.id || '',
      customerName: inv.customer?.companyName || inv.customer?.name || 'Unknown Customer',
      customerGstin: inv.customer?.gstin?.trim() || 'URP',
      placeOfSupply: inv.placeOfSupply || 'Andhra Pradesh',
      placeOfSupplyCode: inv.placeOfSupplyCode || '37',
      isInterState: !!inv.isInterState,
      taxableAmount: Number(inv.taxableAmount) || 0,
      cgstAmount: Number(inv.cgstAmount) || 0,
      sgstAmount: Number(inv.sgstAmount) || 0,
      igstAmount: Number(inv.igstAmount) || 0,
      totalGstAmount: storedGst,
      roundOff: Number(inv.roundOff) || 0,
      grandTotal: Number(inv.grandTotal) || 0,
      isB2B,
      validationWarnings: warnings,
    };
  });
}

/**
 * Builds receivables ledger with ageing buckets and overpayment flags
 */
export function calculateReceivablesReport(params: {
  invoices: Invoice[];
  payments: Payment[];
  referenceDate?: string;
  defaultDueDays?: number;
}): {
  receivables: ReceivablesItem[];
  ageingBuckets: AgeingBucketSummary[];
  totalOutstanding: number;
  totalOverdue: number;
} {
  const { invoices, payments, referenceDate = toIsoDate(new Date()), defaultDueDays = 15 } = params;

  const receivables: ReceivablesItem[] = [];
  const bucketSums: Record<ReceivablesItem['ageingBucket'], { count: number; amount: number }> = {
    'Not yet due': { count: 0, amount: 0 },
    '1–30 days overdue': { count: 0, amount: 0 },
    '31–60 days overdue': { count: 0, amount: 0 },
    '61–90 days overdue': { count: 0, amount: 0 },
    'More than 90 days overdue': { count: 0, amount: 0 },
  };

  let totalOutstanding = 0;
  let totalOverdue = 0;

  for (const inv of invoices) {
    const compId = normalizeCompanyId(inv.companyId);
    const compName = getCompanyDisplayName(compId);
    const grandTotal = Number(inv.grandTotal) || 0;

    const activePayments = getValidActivePayments(inv, payments);
    const paidSum = activePayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const validPaymentsReceived = Math.round(paidSum * 100) / 100;

    const rawBalance = grandTotal - validPaymentsReceived;
    let outstandingBalance = Math.max(0, Math.round(rawBalance * 100) / 100);
    if (outstandingBalance <= CURRENCY_PRECISION) {
      outstandingBalance = 0;
    }

    // Determine status
    let paymentStatus: 'paid' | 'partially_paid' | 'unpaid';
    if (outstandingBalance === 0 && validPaymentsReceived > 0) {
      paymentStatus = 'paid';
    } else if (validPaymentsReceived > 0 && outstandingBalance > 0) {
      paymentStatus = 'partially_paid';
    } else {
      paymentStatus = 'unpaid';
    }

    // Due date resolution
    let resolvedDueDate = inv.dueDate ? inv.dueDate.trim().slice(0, 10) : '';
    let dueDateFallbackUsed = false;

    if (!resolvedDueDate || !/^\d{4}-\d{2}-\d{2}$/.test(resolvedDueDate)) {
      dueDateFallbackUsed = true;
      if (inv.invoiceDate && /^\d{4}-\d{2}-\d{2}$/.test(inv.invoiceDate.trim())) {
        const invDateObj = new Date(inv.invoiceDate.trim());
        invDateObj.setDate(invDateObj.getDate() + defaultDueDays);
        resolvedDueDate = toIsoDate(invDateObj);
      } else {
        resolvedDueDate = referenceDate;
      }
    }

    // Days overdue calculation
    let isOverdue = false;
    let daysOverdue = 0;
    let ageingBucket: ReceivablesItem['ageingBucket'] = 'Not yet due';

    if (paymentStatus !== 'paid' && outstandingBalance > 0) {
      const refTime = new Date(referenceDate).getTime();
      const dueTime = new Date(resolvedDueDate).getTime();
      const diffMs = refTime - dueTime;
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays > 0) {
        isOverdue = true;
        daysOverdue = diffDays;
        totalOverdue += outstandingBalance;

        if (diffDays <= 30) {
          ageingBucket = '1–30 days overdue';
        } else if (diffDays <= 60) {
          ageingBucket = '31–60 days overdue';
        } else if (diffDays <= 90) {
          ageingBucket = '61–90 days overdue';
        } else {
          ageingBucket = 'More than 90 days overdue';
        }
      } else {
        ageingBucket = 'Not yet due';
      }
    }

    // Discrepancy checks
    let hasDiscrepancy = false;
    let discrepancyNote: string | undefined;

    if (validPaymentsReceived > grandTotal + CURRENCY_PRECISION) {
      hasDiscrepancy = true;
      discrepancyNote = `Overpayment detected: Received ₹${validPaymentsReceived} exceeds invoice total ₹${grandTotal}`;
    }

    if (outstandingBalance > 0) {
      bucketSums[ageingBucket].count += 1;
      bucketSums[ageingBucket].amount += outstandingBalance;
      totalOutstanding += outstandingBalance;
    }

    receivables.push({
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber || 'UNNUMBERED',
      companyId: compId,
      companyName: compName,
      customerId: inv.customerId || inv.customer?.id || '',
      customerName: inv.customer?.companyName || inv.customer?.name || 'Unknown Customer',
      customerPhone: inv.customer?.phone,
      invoiceDate: inv.invoiceDate || '',
      dueDate: resolvedDueDate,
      dueDateFallbackUsed,
      invoiceTotal: grandTotal,
      validPaymentsReceived,
      outstandingBalance,
      paymentStatus,
      isOverdue,
      daysOverdue,
      ageingBucket,
      hasDiscrepancy,
      discrepancyNote,
      payments: activePayments,
    });
  }

  const ageingBuckets: AgeingBucketSummary[] = (
    Object.keys(bucketSums) as Array<ReceivablesItem['ageingBucket']>
  ).map((b) => ({
    bucket: b,
    invoiceCount: bucketSums[b].count,
    outstandingAmount: Math.round(bucketSums[b].amount * 100) / 100,
  }));

  return {
    receivables,
    ageingBuckets,
    totalOutstanding: Math.round(totalOutstanding * 100) / 100,
    totalOverdue: Math.round(totalOverdue * 100) / 100,
  };
}

/**
 * Calculates monthly trends for invoices and collections
 */
export function calculateMonthlyTrends(params: {
  invoices: Invoice[];
  payments: Payment[];
  range: DateRange;
}): MonthlyTrendItem[] {
  const { invoices, payments, range } = params;

  // Month keys within the date range
  const monthMap = new Map<string, MonthlyTrendItem>();

  const startD = new Date(range.startDate);
  const endD = new Date(range.endDate);

  const cur = new Date(startD.getFullYear(), startD.getMonth(), 1);
  while (cur <= endD) {
    const y = cur.getFullYear();
    const m = cur.getMonth() + 1;
    const mKey = `${y}-${String(m).padStart(2, '0')}`;
    const mLabel = cur.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
    const fyYear = m < 4 ? y - 1 : y;
    const fyCode = `${String(fyYear).slice(-2)}-${String(fyYear + 1).slice(-2)}`;

    monthMap.set(mKey, {
      monthKey: mKey,
      monthLabel: mLabel,
      financialYear: fyCode,
      invoiceCount: 0,
      taxableAmount: 0,
      totalGst: 0,
      invoicedAmount: 0,
      collectionsAmount: 0,
      sjemInvoicedAmount: 0,
      mntsInvoicedAmount: 0,
      sjemCollectionsAmount: 0,
      mntsCollectionsAmount: 0,
    });

    cur.setMonth(cur.getMonth() + 1);
  }

  // Aggregate invoices by invoiceDate month
  for (const inv of invoices) {
    if (!inv.invoiceDate) continue;
    const mKey = inv.invoiceDate.slice(0, 7);
    const item = monthMap.get(mKey);
    if (!item) continue;

    const compId = normalizeCompanyId(inv.companyId);
    const grandTotal = Number(inv.grandTotal) || 0;
    const taxable = Number(inv.taxableAmount) || 0;
    const gst = Number(inv.totalGstAmount) || 0;

    item.invoiceCount += 1;
    item.invoicedAmount += grandTotal;
    item.taxableAmount += taxable;
    item.totalGst += gst;

    if (compId === 'mnts') {
      item.mntsInvoicedAmount += grandTotal;
    } else {
      item.sjemInvoicedAmount += grandTotal;
    }
  }

  // Index eligible invoices by ID to ensure collections only include
  // valid active payments linked to eligible invoices in the selected period/company.
  // This guarantees orphan payments and payments for excluded/draft invoices are never counted.
  const eligibleInvoiceMap = new Map<string, Invoice>(invoices.map((inv) => [inv.id, inv]));

  // Aggregate valid collections by actual paymentDate month
  for (const p of payments) {
    if (p.status === 'voided' || p.voidedAt) continue;
    if (p.status && p.status !== 'active') continue;
    if (!p.paymentDate) continue;
    if (!isDateWithinRange(p.paymentDate, range)) continue;

    const linkedInvoice = eligibleInvoiceMap.get(p.invoiceId);
    if (!linkedInvoice) {
      // Exclude orphan payments or payments belonging to ineligible/draft/out-of-scope invoices
      continue;
    }

    const mKey = p.paymentDate.slice(0, 7);
    const item = monthMap.get(mKey);
    if (!item) continue;

    const compId = normalizeCompanyId(linkedInvoice.companyId || p.companyId);
    const amt = Number(p.amount) || 0;

    item.collectionsAmount += amt;
    if (compId === 'mnts') {
      item.mntsCollectionsAmount += amt;
    } else {
      item.sjemCollectionsAmount += amt;
    }
  }

  return Array.from(monthMap.values()).map((m) => ({
    ...m,
    taxableAmount: Math.round(m.taxableAmount * 100) / 100,
    totalGst: Math.round(m.totalGst * 100) / 100,
    invoicedAmount: Math.round(m.invoicedAmount * 100) / 100,
    collectionsAmount: Math.round(m.collectionsAmount * 100) / 100,
    sjemInvoicedAmount: Math.round(m.sjemInvoicedAmount * 100) / 100,
    mntsInvoicedAmount: Math.round(m.mntsInvoicedAmount * 100) / 100,
    sjemCollectionsAmount: Math.round(m.sjemCollectionsAmount * 100) / 100,
    mntsCollectionsAmount: Math.round(m.mntsCollectionsAmount * 100) / 100,
  }));
}

/**
 * Calculates customer analytics
 */
export function calculateCustomerAnalytics(params: {
  invoices: Invoice[];
  payments: Payment[];
  customers: Customer[];
  referenceDate?: string;
}): CustomerAnalyticsItem[] {
  const { invoices, payments, customers, referenceDate = toIsoDate(new Date()) } = params;

  const map = new Map<string, CustomerAnalyticsItem>();

  // Index customer master
  const customerMasterMap = new Map<string, Customer>();
  for (const c of customers) {
    customerMasterMap.set(c.id, c);
  }

  for (const inv of invoices) {
    const custId = inv.customerId || inv.customer?.id || 'unknown';
    const master = customerMasterMap.get(custId) || inv.customer;
    const name = master?.companyName || master?.name || inv.customer?.companyName || inv.customer?.name || 'Unnamed Client';
    const compId = normalizeCompanyId(inv.companyId);

    const existing = map.get(custId) || {
      customerId: custId,
      customerName: name,
      companyName: master?.companyName || name,
      gstin: master?.gstin || inv.customer?.gstin || '',
      phone: master?.phone || inv.customer?.phone || '',
      state: master?.state || inv.customer?.state || '',
      invoiceCount: 0,
      totalInvoiced: 0,
      totalTaxable: 0,
      totalGst: 0,
      totalCollected: 0,
      outstandingBalance: 0,
      averageInvoiceValue: 0,
      companiesBilled: [],
      overdueInvoiceCount: 0,
      overdueAmount: 0,
      lastInvoiceDate: '',
    };

    const grandTotal = Number(inv.grandTotal) || 0;
    const taxable = Number(inv.taxableAmount) || 0;
    const gst = Number(inv.totalGstAmount) || 0;

    existing.invoiceCount += 1;
    existing.totalInvoiced += grandTotal;
    existing.totalTaxable += taxable;
    existing.totalGst += gst;

    if (!existing.companiesBilled.includes(compId)) {
      existing.companiesBilled.push(compId);
    }

    if (!existing.lastInvoiceDate || (inv.invoiceDate && inv.invoiceDate > existing.lastInvoiceDate)) {
      existing.lastInvoiceDate = inv.invoiceDate;
    }

    const activePayments = getValidActivePayments(inv, payments);
    const paidSum = activePayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
    const validPaid = Math.round(paidSum * 100) / 100;
    existing.totalCollected += validPaid;

    const rawBal = grandTotal - validPaid;
    let balance = Math.max(0, Math.round(rawBal * 100) / 100);
    if (balance <= CURRENCY_PRECISION) {
      balance = 0;
    }
    existing.outstandingBalance += balance;

    // Overdue check
    if (balance > 0 && inv.dueDate) {
      const trimmedDue = String(inv.dueDate).trim().slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDue) && trimmedDue < referenceDate) {
        existing.overdueInvoiceCount += 1;
        existing.overdueAmount += balance;
      }
    }

    // Check payment dates
    for (const p of activePayments) {
      if (p.paymentDate && (!existing.lastPaymentDate || p.paymentDate > existing.lastPaymentDate)) {
        existing.lastPaymentDate = p.paymentDate;
      }
    }

    map.set(custId, existing);
  }

  return Array.from(map.values()).map((c) => ({
    ...c,
    totalInvoiced: Math.round(c.totalInvoiced * 100) / 100,
    totalTaxable: Math.round(c.totalTaxable * 100) / 100,
    totalGst: Math.round(c.totalGst * 100) / 100,
    totalCollected: Math.round(c.totalCollected * 100) / 100,
    outstandingBalance: Math.round(c.outstandingBalance * 100) / 100,
    overdueAmount: Math.round(c.overdueAmount * 100) / 100,
    averageInvoiceValue: c.invoiceCount > 0 ? Math.round((c.totalInvoiced / c.invoiceCount) * 100) / 100 : 0,
  }));
}

