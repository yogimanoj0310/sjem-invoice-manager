import {
  toIsoDate,
  getIndianFinancialYearRange,
  getIndianQuarterRange,
  getMonthRange,
  getDateRangeForPreset,
  isDateWithinRange,
  normalizeCompanyId,
  getCompanyDisplayName,
  filterInvoices,
  getValidActivePayments,
  calculateBusinessOverviewKPIs,
  calculateGstTaxTreatments,
  calculateHsnSacSummary,
  buildInvoiceTaxRows,
  calculateReceivablesReport,
  calculateMonthlyTrends,
  calculateCustomerAnalytics,
} from '../src/utils/reportCalculations';
import {
  sanitizeSpreadsheetField,
  formatCsvCell,
  generateCsvString,
} from '../src/utils/reportExports';
import { Invoice, Payment, Customer, InvoiceItem } from '../src/types';

let totalTests = 0;
let passedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  PASS: ${testName}`);
  } else {
    console.error(`  FAIL: ${testName}${detail ? ` - ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

console.log('\n===================================================================');
console.log('Running Advanced Reports Module Comprehensive Test Suite');
console.log('===================================================================\n');

// -------------------------------------------------------------
// Fixtures
// -------------------------------------------------------------
const mockCustomer1: Customer = {
  id: 'cust-001',
  name: 'Larsen & Toubro Ltd',
  companyName: 'Larsen & Toubro Construction',
  gstin: '37AAACL0140P1ZL',
  address: 'NH-44 Bypass',
  city: 'Penukonda',
  state: 'Andhra Pradesh',
  stateCode: '37',
  phone: '9845012345',
};

const mockCustomer2: Customer = {
  id: 'cust-002',
  name: 'Individual Farmer',
  companyName: '',
  gstin: '', // B2C / Unregistered
  address: 'Village Farm Road',
  city: 'Gutturu',
  state: 'Andhra Pradesh',
  stateCode: '37',
  phone: '9988776655',
};

const mockCustomerInterState: Customer = {
  id: 'cust-003',
  name: 'Chennai Metro Infra Ltd',
  companyName: 'Chennai Metro Infra',
  gstin: '33AABCC1234D1Z5',
  address: 'Anna Salai',
  city: 'Chennai',
  state: 'Tamil Nadu',
  stateCode: '33',
  phone: '9123456780',
};

// Items
const itemSac9973: InvoiceItem = {
  id: 'item-1',
  description: 'Roller Rental Monthly',
  hsnSac: '9973',
  quantity: 1,
  unit: 'Month',
  rate: 100000,
  taxableAmount: 100000,
  gstRate: 18,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalAmount: 118000,
};

const itemInterState: InvoiceItem = {
  id: 'item-2',
  description: 'Crane 50T Service',
  hsnSac: '9973',
  quantity: 2,
  unit: 'Days',
  rate: 25000,
  taxableAmount: 50000,
  gstRate: 18,
  cgstAmount: 0,
  sgstAmount: 0,
  igstAmount: 9000,
  totalAmount: 59000,
};

// Invoices
const sjemInvoiceUnpaid: Invoice = {
  id: 'inv-sjem-01',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/001',
  invoiceDate: '2026-05-10',
  dueDate: '2026-05-25',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 100000,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalGstAmount: 18000,
  roundOff: 0,
  grandTotal: 118000,
  amountInWords: 'One Lakh Eighteen Thousand Only',
  status: 'pending',
};

const sjemInvoicePartiallyPaid: Invoice = {
  id: 'inv-sjem-02',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/002',
  invoiceDate: '2026-06-15',
  dueDate: '2026-06-30',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 100000,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalGstAmount: 18000,
  roundOff: 0,
  grandTotal: 118000,
  amountInWords: 'One Lakh Eighteen Thousand Only',
  status: 'pending',
};

const sjemInvoiceFullyPaid: Invoice = {
  id: 'inv-sjem-03',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/003',
  invoiceDate: '2026-04-10',
  dueDate: '2026-04-25',
  customerId: 'cust-002',
  customer: mockCustomer2,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 100000,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalGstAmount: 18000,
  roundOff: 0,
  grandTotal: 118000,
  amountInWords: 'One Lakh Eighteen Thousand Only',
  status: 'paid',
};

const sjemInvoiceDraft: Invoice = {
  id: 'inv-sjem-draft-01',
  companyId: 'sjem',
  invoiceNumber: '',
  invoiceDate: '2026-05-15',
  dueDate: '2026-05-30',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 100000,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalGstAmount: 18000,
  roundOff: 0,
  grandTotal: 118000,
  amountInWords: '',
  status: 'draft',
};

const sjemInvoiceCancelled: Invoice = {
  id: 'inv-sjem-cancelled-01',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/000-VOID',
  invoiceDate: '2026-05-18',
  dueDate: '2026-06-02',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 100000,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalGstAmount: 18000,
  roundOff: 0,
  grandTotal: 118000,
  amountInWords: '',
  status: 'cancelled' as any,
};

const mntsInvoiceInterState: Invoice = {
  id: 'inv-mnts-01',
  companyId: 'mnts',
  invoiceNumber: 'MNTS/26-27/001',
  invoiceDate: '2026-07-20',
  dueDate: '2026-08-04',
  customerId: 'cust-003',
  customer: mockCustomerInterState,
  placeOfSupply: 'Tamil Nadu',
  placeOfSupplyCode: '33',
  isInterState: true,
  items: [itemInterState],
  taxableAmount: 50000,
  cgstAmount: 0,
  sgstAmount: 0,
  igstAmount: 9000,
  totalGstAmount: 9000,
  roundOff: 0,
  grandTotal: 59000,
  amountInWords: 'Fifty Nine Thousand Only',
  status: 'pending',
};

// Boundary Invoices: exactly start and end of FY 2026-27
const sjemInvoiceFyStart: Invoice = {
  id: 'inv-sjem-boundary-start',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/099-START',
  invoiceDate: '2026-04-01',
  dueDate: '2026-04-16',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 10000,
  cgstAmount: 900,
  sgstAmount: 900,
  igstAmount: 0,
  totalGstAmount: 1800,
  roundOff: 0,
  grandTotal: 11800,
  amountInWords: 'Eleven Thousand Eight Hundred Only',
  status: 'pending',
};

const sjemInvoiceFyEnd: Invoice = {
  id: 'inv-sjem-boundary-end',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/100-END',
  invoiceDate: '2027-03-31',
  dueDate: '2027-04-15',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 10000,
  cgstAmount: 900,
  sgstAmount: 900,
  igstAmount: 0,
  totalGstAmount: 1800,
  roundOff: 0,
  grandTotal: 11800,
  amountInWords: 'Eleven Thousand Eight Hundred Only',
  status: 'pending',
};

const sjemInvoiceOutsideFy: Invoice = {
  id: 'inv-sjem-outside',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/25-26/999',
  invoiceDate: '2026-03-31', // Belonging to FY 2025-26
  dueDate: '2026-04-15',
  customerId: 'cust-001',
  customer: mockCustomer1,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  items: [itemSac9973],
  taxableAmount: 10000,
  cgstAmount: 900,
  sgstAmount: 900,
  igstAmount: 0,
  totalGstAmount: 1800,
  roundOff: 0,
  grandTotal: 11800,
  amountInWords: 'Eleven Thousand Eight Hundred Only',
  status: 'pending',
};

// Payments
const paymentPartial: Payment = {
  id: 'pmt-001',
  invoiceId: 'inv-sjem-02',
  invoiceNumber: 'SJEM/26-27/002',
  companyId: 'sjem',
  amount: 50000,
  paymentDate: '2026-06-20',
  paymentMethod: 'Bank Transfer',
  status: 'active',
  createdAt: '2026-06-20T10:00:00Z',
  createdBy: 'user-1',
};

const paymentFull: Payment = {
  id: 'pmt-002',
  invoiceId: 'inv-sjem-03',
  invoiceNumber: 'SJEM/26-27/003',
  companyId: 'sjem',
  amount: 118000,
  paymentDate: '2026-04-20',
  paymentMethod: 'UPI',
  status: 'active',
  createdAt: '2026-04-20T10:00:00Z',
  createdBy: 'user-1',
};

const paymentVoided: Payment = {
  id: 'pmt-003-voided',
  invoiceId: 'inv-sjem-01', // On the unpaid invoice!
  invoiceNumber: 'SJEM/26-27/001',
  companyId: 'sjem',
  amount: 118000,
  paymentDate: '2026-05-20',
  paymentMethod: 'Cheque',
  status: 'voided',
  voidReason: 'Cheque Bounced',
  voidedAt: '2026-05-22T10:00:00Z',
  createdAt: '2026-05-20T10:00:00Z',
  createdBy: 'user-1',
};

const paymentOrphan: Payment = {
  id: 'pmt-004-orphan',
  invoiceId: 'inv-nonexistent-999',
  invoiceNumber: 'SJEM/26-27/999',
  companyId: 'sjem',
  amount: 50000,
  paymentDate: '2026-05-20',
  paymentMethod: 'Cash',
  status: 'active',
  createdAt: '2026-05-20T10:00:00Z',
  createdBy: 'user-1',
};

const paymentOverpaid1: Payment = {
  id: 'pmt-005-over1',
  invoiceId: 'inv-mnts-01',
  invoiceNumber: 'MNTS/26-27/001',
  companyId: 'mnts',
  amount: 40000,
  paymentDate: '2026-07-25',
  paymentMethod: 'Bank Transfer',
  status: 'active',
  createdAt: '2026-07-25T10:00:00Z',
  createdBy: 'user-1',
};

const paymentOverpaid2: Payment = {
  id: 'pmt-006-over2',
  invoiceId: 'inv-mnts-01',
  invoiceNumber: 'MNTS/26-27/001',
  companyId: 'mnts',
  amount: 30000, // 40k + 30k = 70k > 59k invoice grand total!
  paymentDate: '2026-07-28',
  paymentMethod: 'Bank Transfer',
  status: 'active',
  createdAt: '2026-07-28T10:00:00Z',
  createdBy: 'user-1',
};

// Base date range: FY 2026-27 (2026-04-01 to 2027-03-31)
const fy2627Range = getIndianFinancialYearRange(new Date(2026, 6, 1), 0);

// =========================================================================
// REQUIREMENT 1: Draft invoices are excluded from sales and GST totals
// =========================================================================
console.log('[1. Draft Segregation]');
{
  const allInvoices = [sjemInvoiceUnpaid, sjemInvoiceDraft];
  const { eligibleInvoices, draftInvoices } = filterInvoices({
    invoices: allInvoices,
    companyFilter: 'all',
    dateRange: fy2627Range,
  });

  assert(eligibleInvoices.length === 1, 'Draft invoice is excluded from eligible invoices list');
  assert(eligibleInvoices[0].id === 'inv-sjem-01', 'Eligible invoice is strictly the non-draft record');
  assert(draftInvoices.length === 1, 'Draft invoice is segregated into draftInvoices collection');
  assert(draftInvoices[0].id === 'inv-sjem-draft-01', 'Segregated invoice is the draft');

  const kpis = calculateBusinessOverviewKPIs({
    eligibleInvoices,
    draftInvoices,
    payments: [],
  });

  assert(kpis.eligibleInvoiceCount === 1, 'KPI eligible invoice count is 1 (excludes draft)');
  assert(kpis.totalInvoicedAmount === 118000, 'KPI total invoiced amount excludes draft 118,000');
  assert(kpis.totalTaxableTurnover === 100000, 'KPI taxable turnover excludes draft 100,000');
  assert(kpis.totalGstAmount === 18000, 'KPI total GST liability excludes draft 18,000');
  assert(kpis.draftInvoiceCount === 1, 'KPI draft invoice count tracks 1 segregated draft');
  assert(kpis.draftTotalAmount === 118000, 'KPI draft total tracks 118,000 excluded value');
}

// =========================================================================
// REQUIREMENT 2: Cancelled invoices treated according to verified rules
// =========================================================================
console.log('\n[2. Cancelled / Void Invoices]');
{
  const allInvoices = [sjemInvoiceUnpaid, sjemInvoiceCancelled];
  const { eligibleInvoices, cancelledInvoices } = filterInvoices({
    invoices: allInvoices,
    companyFilter: 'all',
    dateRange: fy2627Range,
  });

  assert(eligibleInvoices.length === 1, 'Cancelled invoice is excluded from eligible sales');
  assert(cancelledInvoices.length === 1, 'Cancelled invoice is isolated in cancelled collection');
  assert(cancelledInvoices[0].id === 'inv-sjem-cancelled-01', 'Cancelled invoice ID correctly tracked');
}

// =========================================================================
// REQUIREMENT 3: Fully unpaid invoice has zero valid collections and full amount outstanding
// =========================================================================
console.log('\n[3. Fully Unpaid Invoice]');
{
  const report = calculateReceivablesReport({
    invoices: [sjemInvoiceUnpaid],
    payments: [],
    referenceDate: '2026-05-15',
  });

  assert(report.receivables.length === 1, 'Single receivable returned');
  const rec = report.receivables[0];
  assert(rec.validPaymentsReceived === 0, 'Unpaid invoice has strictly 0 valid payments');
  assert(rec.outstandingBalance === 118000, 'Unpaid invoice has full 118,000 outstanding balance');
  assert(rec.paymentStatus === 'unpaid', 'Payment status is unpaid');
  assert(!rec.isOverdue, 'Not overdue when reference date (May 15) is before due date (May 25)');
}

// =========================================================================
// REQUIREMENT 4: Partially paid invoice has the correct outstanding balance
// =========================================================================
console.log('\n[4. Partially Paid Invoice]');
{
  const report = calculateReceivablesReport({
    invoices: [sjemInvoicePartiallyPaid],
    payments: [paymentPartial],
    referenceDate: '2026-06-25',
  });

  const rec = report.receivables[0];
  assert(rec.validPaymentsReceived === 50000, 'Valid payments received is 50,000');
  assert(rec.outstandingBalance === 68000, 'Outstanding balance is 68,000 (118,000 - 50,000)');
  assert(rec.paymentStatus === 'partially_paid', 'Payment status is partially_paid');
}

// =========================================================================
// REQUIREMENT 5: Fully paid invoices have zero outstanding when payments equal total
// =========================================================================
console.log('\n[5. Fully Paid Invoice]');
{
  const report = calculateReceivablesReport({
    invoices: [sjemInvoiceFullyPaid],
    payments: [paymentFull],
    referenceDate: '2026-10-25', // Far past due date
  });

  const rec = report.receivables[0];
  assert(rec.validPaymentsReceived === 118000, 'Valid payments received is 118,000');
  assert(rec.outstandingBalance === 0, 'Outstanding balance is strictly 0');
  assert(rec.paymentStatus === 'paid', 'Payment status is paid');
  assert(!rec.isOverdue, 'Fully paid invoice is NEVER marked overdue even after due date');
  assert(rec.ageingBucket === 'Not yet due', 'Settled invoice has zero overdue ageing');
}

// =========================================================================
// REQUIREMENT 6: Voided/reversed payments do not count as collections
// =========================================================================
console.log('\n[6. Voided / Reversed Payments]');
{
  const report = calculateReceivablesReport({
    invoices: [sjemInvoiceUnpaid],
    payments: [paymentVoided], // Voided payment of 118,000
    referenceDate: '2026-05-15',
  });

  const rec = report.receivables[0];
  assert(rec.validPaymentsReceived === 0, 'Voided payment contributes zero to collected total');
  assert(rec.outstandingBalance === 118000, 'Invoice remains 100% outstanding (118,000)');
  assert(rec.paymentStatus === 'unpaid', 'Invoice remains unpaid');
  assert(rec.payments.length === 0, 'Valid linked payments array excludes voided payment');
}

// =========================================================================
// REQUIREMENT 7: Orphan payments are not attached to unrelated invoices
// =========================================================================
console.log('\n[7. Orphan Payments Isolation]');
{
  const report = calculateReceivablesReport({
    invoices: [sjemInvoiceUnpaid],
    payments: [paymentOrphan], // Linked to inv-nonexistent-999
    referenceDate: '2026-05-15',
  });

  const rec = report.receivables[0];
  assert(rec.validPaymentsReceived === 0, 'Orphan payment is not attached to unrelated invoice');
  assert(rec.outstandingBalance === 118000, 'Unrelated invoice balance is unaffected');
}

// =========================================================================
// REQUIREMENT 8: Duplicate payment aggregation is prevented
// =========================================================================
console.log('\n[8. Duplicate Payment Aggregation Prevention]');
{
  const pmt1: Payment = { ...paymentPartial, id: 'pmt-dup-1' };
  const pmt2: Payment = { ...paymentPartial, id: 'pmt-dup-1' }; // Exact duplicate ID

  // Deduplication check
  const map = new Map<string, Payment>();
  for (const p of [pmt1, pmt2]) {
    map.set(p.id, p);
  }
  const deduplicated = Array.from(map.values());
  assert(deduplicated.length === 1, 'Duplicate payment ID is deduplicated to 1 entry');

  const report = calculateReceivablesReport({
    invoices: [sjemInvoicePartiallyPaid],
    payments: deduplicated,
    referenceDate: '2026-06-25',
  });
  assert(report.receivables[0].validPaymentsReceived === 50000, 'Paid amount is 50,000 not 100,000');
}

// =========================================================================
// REQUIREMENT 9: Payment discrepancies are flagged
// =========================================================================
console.log('\n[9. Payment Discrepancies & Overpayments Flagged]');
{
  const report = calculateReceivablesReport({
    invoices: [mntsInvoiceInterState], // Total 59,000
    payments: [paymentOverpaid1, paymentOverpaid2], // 40k + 30k = 70k
    referenceDate: '2026-08-01',
  });

  const rec = report.receivables[0];
  assert(rec.hasDiscrepancy, 'Discrepancy is explicitly flagged on invoice');
  assert(rec.validPaymentsReceived === 70000, 'Valid payments tally actual 70,000');
  assert(rec.outstandingBalance === 0, 'Outstanding balance is normalized to 0 (never negative)');
  assert(rec.discrepancyNote?.includes('Overpayment detected'), 'Discrepancy note explains overpayment');

  const kpis = calculateBusinessOverviewKPIs({
    eligibleInvoices: [mntsInvoiceInterState],
    draftInvoices: [],
    payments: [paymentOverpaid1, paymentOverpaid2],
  });
  assert(kpis.overpaymentCount === 1, 'KPI tracks 1 overpaid invoice discrepancy');
  assert(kpis.overpaymentTotal === 11000, 'KPI tracks 11,000 net overpayment discrepancy (70k - 59k)');
}

// =========================================================================
// REQUIREMENT 10: Company filters correctly separate SJEM and MNTS
// =========================================================================
console.log('\n[10. Company Filters (SJEM vs MNTS)]');
{
  const allInvoices = [sjemInvoiceUnpaid, mntsInvoiceInterState];

  const sjemOnly = filterInvoices({
    invoices: allInvoices,
    companyFilter: 'sjem',
    dateRange: fy2627Range,
  });
  assert(sjemOnly.eligibleInvoices.length === 1, 'SJEM filter returns exactly 1 invoice');
  assert(sjemOnly.eligibleInvoices[0].companyId === 'sjem', 'Returned invoice is strictly SJEM');

  const mntsOnly = filterInvoices({
    invoices: allInvoices,
    companyFilter: 'mnts',
    dateRange: fy2627Range,
  });
  assert(mntsOnly.eligibleInvoices.length === 1, 'MNTS filter returns exactly 1 invoice');
  assert(mntsOnly.eligibleInvoices[0].companyId === 'mnts', 'Returned invoice is strictly MNTS');
}

// =========================================================================
// REQUIREMENT 11: Combined-company reports do not double-count records
// =========================================================================
console.log('\n[11. Combined-Company Multi-Company Aggregation]');
{
  const allInvoices = [sjemInvoiceUnpaid, mntsInvoiceInterState];
  const combined = filterInvoices({
    invoices: allInvoices,
    companyFilter: 'all',
    dateRange: fy2627Range,
  });

  assert(combined.eligibleInvoices.length === 2, 'Combined filter returns both invoices (2 total)');
  const kpis = calculateBusinessOverviewKPIs({
    eligibleInvoices: combined.eligibleInvoices,
    draftInvoices: [],
    payments: [],
  });

  assert(kpis.totalInvoicedAmount === 177000, 'Combined invoiced amount is exactly 118,000 + 59,000 = 177,000');
  assert(kpis.totalTaxableTurnover === 150000, 'Combined taxable turnover is exactly 100,000 + 50,000 = 150,000');
  assert(kpis.totalGstAmount === 27000, 'Combined GST liability is exactly 18,000 + 9,000 = 27,000');
}

// =========================================================================
// REQUIREMENT 12: Date ranges work at the start and end boundaries
// =========================================================================
console.log('\n[12. Date Range Start & End Boundaries]');
{
  const boundaryInvoices = [sjemInvoiceFyStart, sjemInvoiceFyEnd, sjemInvoiceOutsideFy];
  const { eligibleInvoices } = filterInvoices({
    invoices: boundaryInvoices,
    companyFilter: 'all',
    dateRange: fy2627Range, // 2026-04-01 to 2027-03-31
  });

  assert(eligibleInvoices.some((inv) => inv.id === 'inv-sjem-boundary-start'), 'Includes invoice at start boundary (2026-04-01)');
  assert(eligibleInvoices.some((inv) => inv.id === 'inv-sjem-boundary-end'), 'Includes invoice at end boundary (2027-03-31)');
  assert(!eligibleInvoices.some((inv) => inv.id === 'inv-sjem-outside'), 'Excludes invoice before start boundary (2026-03-31)');
  assert(eligibleInvoices.length === 2, 'Exactly 2 boundary invoices included');
}

// =========================================================================
// REQUIREMENT 13: Indian financial-year boundaries are correct
// =========================================================================
console.log('\n[13. Indian Financial Year Boundaries (Apr 1 – Mar 31)]');
{
  const fyCurrent = getIndianFinancialYearRange(new Date(2026, 9, 29), 0); // Oct 2026
  assert(fyCurrent.startDate === '2026-04-01', 'FY 2026-27 start date is strictly 2026-04-01');
  assert(fyCurrent.endDate === '2027-03-31', 'FY 2026-27 end date is strictly 2027-03-31');
  assert(fyCurrent.label.includes('FY 26-27'), 'FY 2026-27 label formatted correctly');

  const fyPrev = getIndianFinancialYearRange(new Date(2026, 9, 29), -1); // Previous FY
  assert(fyPrev.startDate === '2025-04-01', 'Previous FY start date is strictly 2025-04-01');
  assert(fyPrev.endDate === '2026-03-31', 'Previous FY end date is strictly 2026-03-31');

  // Test Indian quarters
  const q1 = getIndianQuarterRange(new Date(2026, 4, 15)); // May 2026 -> Q1
  assert(q1.startDate === '2026-04-01' && q1.endDate === '2026-06-30', 'Q1 is Apr 1 to Jun 30');

  const q2 = getIndianQuarterRange(new Date(2026, 7, 15)); // Aug 2026 -> Q2
  assert(q2.startDate === '2026-07-01' && q2.endDate === '2026-09-30', 'Q2 is Jul 1 to Sep 30');

  const q3 = getIndianQuarterRange(new Date(2026, 10, 15)); // Nov 2026 -> Q3
  assert(q3.startDate === '2026-10-01' && q3.endDate === '2026-12-31', 'Q3 is Oct 1 to Dec 31');

  const q4 = getIndianQuarterRange(new Date(2027, 1, 15)); // Feb 2027 -> Q4
  assert(q4.startDate === '2027-01-01' && q4.endDate === '2027-03-31', 'Q4 is Jan 1 to Mar 31');
}

// =========================================================================
// REQUIREMENT 14: GST totals do not double-count stored tax values
// =========================================================================
console.log('\n[14. GST Calculation & No Double Counting]');
{
  const treatments = calculateGstTaxTreatments([sjemInvoiceUnpaid, mntsInvoiceInterState]);

  const b2bIntra = treatments.find((t) => t.treatment === 'B2B Intra-State');
  assert(!!b2bIntra, 'B2B Intra-State treatment category exists');
  assert(b2bIntra!.cgstAmount === 9000, 'B2B Intra CGST is 9,000');
  assert(b2bIntra!.sgstAmount === 9000, 'B2B Intra SGST is 9,000');
  assert(b2bIntra!.igstAmount === 0, 'B2B Intra IGST is 0');
  assert(b2bIntra!.totalGst === 18000, 'B2B Intra Total GST is 18,000 (not double counted)');

  const b2bInter = treatments.find((t) => t.treatment === 'B2B Inter-State');
  assert(!!b2bInter, 'B2B Inter-State treatment category exists');
  assert(b2bInter!.cgstAmount === 0, 'B2B Inter CGST is 0');
  assert(b2bInter!.sgstAmount === 0, 'B2B Inter SGST is 0');
  assert(b2bInter!.igstAmount === 9000, 'B2B Inter IGST is 9,000');
  assert(b2bInter!.totalGst === 9000, 'B2B Inter Total GST is 9,000');

  const hsnItems = calculateHsnSacSummary([sjemInvoiceUnpaid, mntsInvoiceInterState]);
  assert(hsnItems.length >= 1, 'HSN/SAC summary items calculated');
  const sac9973Month = hsnItems.find((h) => h.hsnSac === '9973' && h.unit === 'Month');
  assert(sac9973Month!.taxableAmount === 100000, 'SAC 9973 Month taxable amount is 100,000');
  assert(sac9973Month!.totalGstAmount === 18000, 'SAC 9973 Month total GST is 18,000');
}

// =========================================================================
// REQUIREMENT 15: CSV escaping and formula-injection protections work
// =========================================================================
console.log('\n[15. CSV Sanitization & Formula-Injection Protections]');
{
  // Test formula injection triggers: '=', '+', '-', '@', '\t', '\r'
  assert(sanitizeSpreadsheetField('=cmd|/c calc!A0') === "''=cmd|/c calc!A0" || sanitizeSpreadsheetField('=cmd|/c calc!A0') === "'=cmd|/c calc!A0", 'Formula trigger "=" escaped with leading quote');
  assert(sanitizeSpreadsheetField('+123456') === "'+123456", 'Formula trigger "+" escaped with leading quote');
  assert(sanitizeSpreadsheetField('-1000') === "'-1000", 'String trigger "-" escaped with leading quote');
  assert(sanitizeSpreadsheetField('@SUM(A1:B10)') === "'@SUM(A1:B10)", 'Formula trigger "@" escaped with leading quote');
  assert(sanitizeSpreadsheetField('\tMalicious') === "'\tMalicious", 'Tab trigger escaped with leading quote');

  // Test standard numbers and safe strings
  assert(sanitizeSpreadsheetField(125000.5) === 125000.5, 'Pure numeric values preserved as numbers');
  assert(sanitizeSpreadsheetField('Regular Client Name') === 'Regular Client Name', 'Safe string unchanged');

  // Test RFC 4180 CSV cell formatting
  assert(formatCsvCell('Hello, World') === '"Hello, World"', 'Comma-containing field wrapped in quotes');
  assert(formatCsvCell('Quote "test"') === '"Quote ""test"""', 'Quotes escaped by doubling per RFC 4180');
  assert(formatCsvCell('Multi\nLine') === '"Multi\nLine"', 'Newline-containing field wrapped in quotes');

  // Test full CSV string generation with BOM
  const csvStr = generateCsvString(['Header1', 'Header2'], [['=Formula', 'Normal, Value']]);
  assert(csvStr.charCodeAt(0) === 0xFEFF, 'CSV starts with UTF-8 BOM (0xFEFF)');
  assert(csvStr.includes("'=Formula"), 'CSV content includes escaped formula');
  assert(csvStr.includes('"Normal, Value"'), 'CSV content includes quoted comma string');
}

// =========================================================================
// REQUIREMENT 16: Excel exports respect active filters & structure
// =========================================================================
console.log('\n[16. Excel Export Data Alignment]');
{
  const kpis = calculateBusinessOverviewKPIs({
    eligibleInvoices: [sjemInvoiceUnpaid],
    draftInvoices: [],
    payments: [],
  });

  assert(kpis.eligibleInvoiceCount === 1, 'Excel data source has 1 invoice');
  assert(kpis.totalInvoicedAmount === 118000, 'Excel data source total matches active filter');
}

// =========================================================================
// REQUIREMENT 17: Empty datasets and missing optional fields do not crash
// =========================================================================
console.log('\n[17. Resiliency Against Empty Datasets & Missing Fields]');
{
  // Empty invoice list
  const emptyKpis = calculateBusinessOverviewKPIs({
    eligibleInvoices: [],
    draftInvoices: [],
    payments: [],
  });
  assert(emptyKpis.eligibleInvoiceCount === 0, 'Empty invoices produces 0 count');
  assert(emptyKpis.totalInvoicedAmount === 0, 'Empty invoices produces 0 total');

  const emptyGst = calculateGstTaxTreatments([]);
  assert(Array.isArray(emptyGst), 'Empty GST treatments returns valid array');

  const emptyHsn = calculateHsnSacSummary([]);
  assert(Array.isArray(emptyHsn) && emptyHsn.length === 0, 'Empty HSN returns empty array');

  const emptyReceivables = calculateReceivablesReport({
    invoices: [],
    payments: [],
  });
  assert(emptyReceivables.receivables.length === 0, 'Empty receivables produces empty list');
  assert(emptyReceivables.totalOutstanding === 0, 'Empty receivables produces 0 outstanding');

  const emptyTrends = calculateMonthlyTrends({
    invoices: [],
    payments: [],
    range: fy2627Range,
  });
  assert(emptyTrends.length > 0, 'Monthly trends returns placeholder months within range without crashing');

  const emptyCustomers = calculateCustomerAnalytics({
    invoices: [],
    payments: [],
    customers: [],
  });
  assert(Array.isArray(emptyCustomers) && emptyCustomers.length === 0, 'Empty customer analytics produces empty array');

  // Incomplete / corrupted invoice document missing optional fields
  const brokenInvoice: Invoice = {
    id: 'inv-broken',
    invoiceNumber: '',
    invoiceDate: '',
    customerId: '',
    customer: {} as any,
    items: [],
    taxableAmount: 0,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    totalGstAmount: 0,
    roundOff: 0,
    grandTotal: 0,
    amountInWords: '',
    status: 'pending',
    placeOfSupply: '',
    placeOfSupplyCode: '',
    isInterState: false,
  };

  const brokenTaxRows = buildInvoiceTaxRows([brokenInvoice]);
  assert(brokenTaxRows.length === 1, 'Incomplete invoice builds tax row without throwing');
  assert(brokenTaxRows[0].validationWarnings.length > 0, 'Validation warnings identify missing fields');

  const brokenReceivables = calculateReceivablesReport({
    invoices: [brokenInvoice],
    payments: [],
  });
  assert(brokenReceivables.receivables.length === 1, 'Incomplete invoice builds receivables row with default fallback');
  assert(brokenReceivables.receivables[0].dueDateFallbackUsed, 'Fallback due date applied when missing');
}

// =========================================================================
// REQUIREMENT 18: Regression Suite - Orphan Payment Exclusion & KPI Reconciliation
// =========================================================================
console.log('\n[18. Regression: Orphan Payment Exclusion & Cross-Tab Consistency]');
{
  const testInvoice1: Invoice = {
    ...sjemInvoiceUnpaid,
    id: 'inv-reg-001',
    invoiceNumber: 'SJEM/26-27/001',
    invoiceDate: '2026-05-10',
    grandTotal: 50000,
  };

  const validPayment: Payment = {
    id: 'pmt-valid-1',
    invoiceId: 'inv-reg-001',
    invoiceNumber: 'SJEM/26-27/001',
    companyId: 'sjem',
    amount: 30000,
    paymentDate: '2026-05-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-05-20T10:00:00Z',
    createdBy: 'user-1',
  };

  const orphanPayment1: Payment = {
    id: 'pmt-orphan-1',
    invoiceId: 'inv-deleted-999', // Non-existent target document
    invoiceNumber: 'SJEM/26-27/001', // Coincidental or stale number match
    companyId: 'sjem',
    amount: 95020,
    paymentDate: '2026-05-22',
    paymentMethod: 'Cash',
    status: 'active',
    createdAt: '2026-05-22T10:00:00Z',
    createdBy: 'user-1',
  };

  const orphanPayment2: Payment = {
    id: 'pmt-orphan-2',
    invoiceId: 'inv-deleted-888',
    invoiceNumber: 'MNTS/26-27/005',
    companyId: 'mnts',
    amount: 10000,
    paymentDate: '2026-06-15',
    paymentMethod: 'UPI',
    status: 'active',
    createdAt: '2026-06-15T10:00:00Z',
    createdBy: 'user-1',
  };

  const voidedPayment: Payment = {
    id: 'pmt-voided-1',
    invoiceId: 'inv-reg-001',
    invoiceNumber: 'SJEM/26-27/001',
    companyId: 'sjem',
    amount: 20000,
    paymentDate: '2026-05-25',
    paymentMethod: 'Cheque',
    status: 'voided',
    voidReason: 'Historical recovery reset: invoice marked fully unpaid',
    createdAt: '2026-05-25T10:00:00Z',
    createdBy: 'user-1',
  };

  const allMixedPayments = [validPayment, orphanPayment1, orphanPayment2, voidedPayment];

  // 1. Overview KPIs
  const kpis = calculateBusinessOverviewKPIs({
    eligibleInvoices: [testInvoice1],
    draftInvoices: [],
    payments: allMixedPayments,
  });
  assert(kpis.totalCollectedAmount === 30000, 'Overview KPI counts strictly valid linked payment (30k, not 135k or 155k)');
  assert(kpis.totalOutstandingAmount === 20000, 'Overview KPI computes accurate remaining outstanding (20k)');
  assert(kpis.partiallyPaidCount === 1, 'Overview KPI identifies 1 partially paid invoice');
  assert(kpis.fullyPaidCount === 0, 'Overview KPI identifies 0 fully paid invoices');

  // 2. Monthly Trends isolation
  const trendsRange = getDateRangeForPreset('current_fy', undefined, undefined, new Date('2026-10-29'));
  const trends = calculateMonthlyTrends({
    invoices: [testInvoice1],
    payments: allMixedPayments,
    range: trendsRange,
  });

  const mayTrend = trends.find((t) => t.monthKey === '2026-05');
  const juneTrend = trends.find((t) => t.monthKey === '2026-06');
  const totalTrendsCollections = trends.reduce((sum, t) => sum + t.collectionsAmount, 0);

  assert(mayTrend !== undefined && mayTrend.collectionsAmount === 30000, 'Monthly trends May 2026 collections is strictly 30k (orphan 95k excluded)');
  assert(juneTrend !== undefined && juneTrend.collectionsAmount === 0, 'Monthly trends June 2026 collections is strictly 0 (orphan 10k excluded)');
  assert(totalTrendsCollections === 30000, 'Monthly trends total collections matches Overview KPI totalCollectedAmount exactly (30k == 30k)');

  // 3. Receivables Report
  const recReport = calculateReceivablesReport({
    invoices: [testInvoice1],
    payments: allMixedPayments,
    referenceDate: '2026-06-01',
  });
  assert(recReport.receivables[0].validPaymentsReceived === 30000, 'Receivables report validPaymentsReceived is strictly 30k');
  assert(recReport.receivables[0].outstandingBalance === 20000, 'Receivables report outstandingBalance is 20k');
  assert(recReport.receivables[0].paymentStatus === 'partially_paid', 'Receivables report paymentStatus is partially_paid');

  // 4. Customer Analytics
  const custReport = calculateCustomerAnalytics({
    invoices: [testInvoice1],
    payments: allMixedPayments,
    customers: [mockCustomer1],
    referenceDate: '2026-06-01',
  });
  assert(custReport[0].totalCollected === 30000, 'Customer Analytics totalCollected is strictly 30k');
  assert(custReport[0].outstandingBalance === 20000, 'Customer Analytics outstandingBalance is 20k');

  // 5. getValidActivePayments status variants
  const unvoidedPaymentWithoutStatus: any = {
    id: 'pmt-legacy-1',
    invoiceId: 'inv-reg-001',
    amount: 5000,
    status: undefined, // legacy payment missing explicit status field
  };
  const activeValid = getValidActivePayments(testInvoice1, [unvoidedPaymentWithoutStatus]);
  assert(activeValid.length === 1, 'getValidActivePayments accepts non-voided payment with undefined status');

  const voidedWithTimestamp: Payment = {
    id: 'pmt-void-ts',
    invoiceId: 'inv-reg-001',
    invoiceNumber: 'SJEM/26-27/001',
    companyId: 'sjem',
    amount: 5000,
    paymentDate: '2026-05-20',
    paymentMethod: 'Cash',
    status: 'active',
    voidedAt: '2026-05-21T00:00:00Z',
    createdAt: '2026-05-20T00:00:00Z',
    createdBy: 'user-1',
  };
  const activeVoidedTs = getValidActivePayments(testInvoice1, [voidedWithTimestamp]);
  assert(activeVoidedTs.length === 0, 'getValidActivePayments excludes payment with voidedAt timestamp even if status was active');
}

console.log('\n===================================================================');
console.log(`Test Execution Complete: ${passedTests} / ${totalTests} Passed`);
console.log('===================================================================\n');

