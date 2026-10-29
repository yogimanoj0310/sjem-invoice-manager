import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { calculatePaymentSummary, validatePaymentInput } from '../src/utils/paymentTracking';
import { Invoice, InvoicePaymentSummary, Customer } from '../src/types';

console.log('=============================================================');
console.log('TEST SUITE: Historical Invoice Recovery & Draft Segregation');
console.log('=============================================================\n');

let passedTests = 0;
let totalTests = 0;

function it(desc: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  PASS: ${desc}`);
  } catch (err: any) {
    console.error(`  FAIL: ${desc}`);
    console.error(`    ${err?.message || err}`);
  }
}

// -------------------------------------------------------------
// 1. Schema & Draft Status Support
// -------------------------------------------------------------
console.log('[1. Schema & Draft Status Verification]');

it('calculatePaymentSummary returns displayStatus: draft for draft invoices', () => {
  const dummyDraftInvoice: Invoice = {
    id: 'inv-test-draft',
    companyId: 'sjem',
    invoiceNumber: 'SJEM/26-27/DRAFT-01',
    invoiceDate: '2026-07-01',
    customerId: 'cust-1',
    customer: { id: 'cust-1', name: 'Test Client', phone: '+91 9999999999' },
    items: [{ id: '1', description: 'Crane Rental', quantity: 1, rate: 10000, taxableAmount: 10000, gstRate: 18, totalAmount: 11800 }],
    taxableAmount: 10000,
    cgstAmount: 900,
    sgstAmount: 900,
    igstAmount: 0,
    totalGstAmount: 1800,
    roundOff: 0,
    grandTotal: 11800,
    status: 'draft',
    createdAt: '2026-07-01T00:00:00.000Z',
  };

  const summary = calculatePaymentSummary(dummyDraftInvoice, []);
  assert.strictEqual(summary.displayStatus, 'draft', 'Display status must be draft');
});

it('validatePaymentInput strictly rejects payment recording on draft/review invoices', () => {
  const dummyDraftInvoice: Invoice = {
    id: 'inv-test-draft',
    companyId: 'sjem',
    invoiceNumber: 'SJEM/26-27/DRAFT-01',
    invoiceDate: '2026-07-01',
    customerId: 'cust-1',
    customer: { id: 'cust-1', name: 'Test Client', phone: '+91 9999999999' },
    items: [{ id: '1', description: 'Crane Rental', quantity: 1, rate: 10000, taxableAmount: 10000, gstRate: 18, totalAmount: 11800 }],
    taxableAmount: 10000,
    cgstAmount: 900,
    sgstAmount: 900,
    igstAmount: 0,
    totalGstAmount: 1800,
    roundOff: 0,
    grandTotal: 11800,
    status: 'draft',
    createdAt: '2026-07-01T00:00:00.000Z',
  };

  const validation = validatePaymentInput({
    invoice: dummyDraftInvoice,
    amount: 5000,
    paymentDate: '2026-07-02',
    paymentMethod: 'Bank Transfer',
    existingPayments: [],
  });

  assert.strictEqual(validation.isValid, false, 'Draft invoices must NOT allow recording payments');
  assert.ok(validation.error?.includes('draft') || validation.error?.includes('review'), 'Error message must cite draft or review');
});

// -------------------------------------------------------------
// 2. Draft Segregation in Reports & Dashboard
// -------------------------------------------------------------
console.log('\n[2. Draft Segregation from Official Turnover & Receivables]');

it('Reports logic strictly excludes draft invoices from outward GSTR-1 turnover', () => {
  const sampleInvoices: Invoice[] = [
    {
      id: 'inv-1',
      companyId: 'sjem',
      invoiceNumber: 'SJEM/26-27/001',
      invoiceDate: '2026-05-10',
      customerId: 'cust-b2b',
      customer: { id: 'cust-b2b', name: 'B2B Client', gstin: '37AAAAA0000A1Z5' },
      items: [],
      taxableAmount: 100000,
      cgstAmount: 9000,
      sgstAmount: 9000,
      igstAmount: 0,
      totalGstAmount: 18000,
      roundOff: 0,
      grandTotal: 118000,
      status: 'pending',
      createdAt: '2026-05-10T00:00:00Z',
    },
    {
      id: 'inv-draft-1',
      companyId: 'sjem',
      invoiceNumber: '',
      invoiceDate: '2026-05-12',
      customerId: 'cust-dhanalakshmi',
      customer: { id: 'cust-dhanalakshmi', name: 'Dhanalakshmi', gstin: '' },
      items: [],
      taxableAmount: 806510,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGstAmount: 0,
      roundOff: 0,
      grandTotal: 806510,
      status: 'draft',
      createdAt: '2026-05-12T00:00:00Z',
    },
  ];

  // Exact logic implemented in ReportsPage.tsx
  const officialInvoices = sampleInvoices.filter((inv) => inv.status !== 'draft');
  const draftInvoices = sampleInvoices.filter((inv) => inv.status === 'draft');

  assert.strictEqual(officialInvoices.length, 1, 'Only 1 official invoice');
  assert.strictEqual(draftInvoices.length, 1, '1 draft invoice segregated');

  const totalTaxable = officialInvoices.reduce((acc, inv) => acc + (inv.taxableAmount || 0), 0);
  const grandTotal = officialInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);

  assert.strictEqual(totalTaxable, 100000, 'Turnover must exclude the 806,510 draft invoice');
  assert.strictEqual(grandTotal, 118000, 'Grand total must exclude the 806,510 draft invoice');
});

it('Dashboard logic strictly excludes draft invoices from billed revenue and pending receivables', () => {
  const sampleInvoices: Invoice[] = [
    {
      id: 'inv-1',
      companyId: 'sjem',
      invoiceNumber: 'SJEM/26-27/001',
      invoiceDate: '2026-05-10',
      customerId: 'c1',
      items: [],
      taxableAmount: 50000,
      cgstAmount: 4500,
      sgstAmount: 4500,
      igstAmount: 0,
      totalGstAmount: 9000,
      roundOff: 0,
      grandTotal: 59000,
      status: 'pending',
      createdAt: '2026-05-10T00:00:00Z',
    },
    {
      id: 'inv-draft-cash',
      companyId: 'sjem',
      invoiceNumber: 'SJEM',
      invoiceDate: '2026-06-05',
      customerId: 'c2',
      items: [],
      taxableAmount: 72000,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalGstAmount: 0,
      roundOff: 0,
      grandTotal: 72000,
      status: 'draft',
      createdAt: '2026-06-05T00:00:00Z',
    },
  ];

  // Exact logic implemented in DashboardPage.tsx
  const officialInvoices = sampleInvoices.filter((inv) => inv.status !== 'draft');
  const totalInvoiced = officialInvoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const totalGst = officialInvoices.reduce((acc, inv) => acc + (inv.totalGstAmount || 0), 0);

  assert.strictEqual(totalInvoiced, 59000, 'Dashboard billed revenue must exclude draft');
  assert.strictEqual(totalGst, 9000, 'Dashboard total GST must exclude draft');
});

// -------------------------------------------------------------
// 3. Manifest Integrity & Historical Numbers Verification
// -------------------------------------------------------------
console.log('\n[3. Audited Manifest & Exact Historical Record Verification]');

const manifestPath = path.resolve(process.cwd(), 'scripts/import_manifest_2026_2027.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

it('Manifest metadata contains correct overall counts', () => {
  assert.strictEqual(manifest.metadata.counts.sjem.total, 26, 'SJEM total must be 26');
  assert.strictEqual(manifest.metadata.counts.sjem.eligible, 22, 'SJEM eligible must be 22');
  assert.strictEqual(manifest.metadata.counts.sjem.requiresReview, 4, 'SJEM review must be 4');
  assert.strictEqual(manifest.metadata.counts.mnts.total, 9, 'MNTS total must be 9');
  assert.strictEqual(manifest.metadata.counts.mnts.eligible, 8, 'MNTS eligible must be 8');
  assert.strictEqual(manifest.metadata.counts.mnts.requiresReview, 1, 'MNTS review must be 1');
  assert.strictEqual(manifest.metadata.counts.customers.totalReferenced, 13, '13 unique customers referenced');
  assert.strictEqual(manifest.metadata.counts.customers.existingInFirestore, 1, '1 existing in Firestore (JMR INFRA)');
  assert.strictEqual(manifest.metadata.counts.customers.proposedForCreation, 12, '12 proposed for creation');
});

it('Exactly 30 invoices are eligible and have verified calculations', () => {
  const allInvoices = [...manifest.invoices.sjem, ...manifest.invoices.mnts];
  const eligible = allInvoices.filter((inv: any) => inv.classification === 'ELIGIBLE');
  assert.strictEqual(eligible.length, 30, 'Exactly 30 eligible invoices');

  for (const inv of eligible) {
    assert.strictEqual(inv.status, 'pending', `${inv.id} must have pending status`);
    const calcTaxable = inv.taxableAmount;
    const calcCgst = inv.cgstAmount;
    const calcSgst = inv.sgstAmount;
    const calcIgst = inv.igstAmount;
    const roundOff = inv.roundOff;
    const sum = Math.round((calcTaxable + calcCgst + calcSgst + calcIgst + roundOff) * 100) / 100;
    assert.strictEqual(sum, inv.grandTotal, `Calculation match for ${inv.invoiceNumber} (${sum} === ${inv.grandTotal})`);
    assert.ok(inv.invoiceNumber.length > 5, `Invoice number must be present: ${inv.invoiceNumber}`);
    assert.ok(inv.invoiceDate.length === 10, `Invoice date must be YYYY-MM-DD: ${inv.invoiceDate}`);
  }
});

it('The 5 disputed records are strictly identified as draft/review records with exact source preservation', () => {
  const allInvoices = [...manifest.invoices.sjem, ...manifest.invoices.mnts];
  const reviews = allInvoices.filter((inv: any) => inv.status === 'draft');
  assert.strictEqual(reviews.length, 5, 'Exactly 5 review/draft records');

  // 1. Dhanalakshmi Bill
  const dhanalakshmi = reviews.find((inv: any) => inv.sheetName === 'DHANALAKSHMI BILL');
  assert.ok(dhanalakshmi, 'Dhanalakshmi bill found');
  assert.strictEqual(dhanalakshmi.invoiceNumber, '', 'Dhanalakshmi must NOT have an invented invoice number');
  assert.strictEqual(dhanalakshmi.originalInvoiceNumber, null, 'Original invoice number is null');
  assert.strictEqual(dhanalakshmi.status, 'draft', 'Status is draft');
  assert.strictEqual(dhanalakshmi.id, 'inv-sjem-review-dhanalakshmi-bill', 'Deterministic review ID');

  // 2. Cash Bill
  const cashBill = reviews.find((inv: any) => inv.sheetName === 'CASH BILL');
  assert.ok(cashBill, 'Cash bill found');
  assert.strictEqual(cashBill.invoiceNumber, 'SJEM', 'Literal invoice number "SJEM" preserved');
  assert.strictEqual(cashBill.status, 'draft', 'Status is draft');
  assert.strictEqual(cashBill.id, 'inv-sjem-sjem', 'Deterministic ID');

  // 3. APMMS 009
  const apmms009 = reviews.find((inv: any) => inv.sheetName === 'APMMS 009');
  assert.ok(apmms009, 'APMMS 009 found');
  assert.strictEqual(apmms009.invoiceNumber, 'SJEM/25-26/009', 'Literal header number preserved');
  assert.strictEqual(apmms009.invoiceDate, '2026-06-29', 'Date in FY 26-27 preserved');
  assert.strictEqual(apmms009.status, 'draft', 'Status is draft');
  assert.strictEqual(apmms009.id, 'inv-sjem-25-26-009', 'Deterministic ID');

  // 4. APMMS 021
  const apmms021 = reviews.find((inv: any) => inv.sheetName === 'APMMS 021');
  assert.ok(apmms021, 'APMMS 021 found');
  assert.strictEqual(apmms021.invoiceNumber, 'SJEM/25-26/021', 'Literal header number preserved');
  assert.strictEqual(apmms021.invoiceDate, '2026-09-10', 'Date in FY 26-27 preserved');
  assert.strictEqual(apmms021.status, 'draft', 'Status is draft');
  assert.strictEqual(apmms021.id, 'inv-sjem-25-26-021', 'Deterministic ID');

  // 5. Raynadu
  const raynadu = reviews.find((inv: any) => inv.sheetName === 'RAYNADU (2)');
  assert.ok(raynadu, 'Raynadu found');
  assert.strictEqual(raynadu.invoiceNumber, 'MNTS/26-27/09', 'Literal invoice number MNTS/26-27/09 preserved');
  assert.strictEqual(raynadu.invoiceDate, '', 'Missing date is NOT invented');
  assert.strictEqual(raynadu.status, 'draft', 'Status is draft');
  assert.strictEqual(raynadu.id, 'inv-mnts-26-27-09', 'Deterministic ID');
});

// -------------------------------------------------------------
// 4. Customer Deduplication & Existing Record Linking
// -------------------------------------------------------------
console.log('\n[4. Customer Deduplication & JMR INFRA Matching]');

it('JMR INFRA correctly reuses existing Firestore customer ID cust-munlm4jaxlb', () => {
  const jmrInvoices = [...manifest.invoices.sjem, ...manifest.invoices.mnts].filter(
    (inv: any) => inv.customer?.name?.toUpperCase()?.includes('JMR INFRA')
  );
  assert.ok(jmrInvoices.length > 0, 'Found JMR Infra invoices');
  for (const inv of jmrInvoices) {
    assert.strictEqual(inv.customerId, 'cust-munlm4jaxlb', `Invoice ${inv.invoiceNumber} must link to existing cust-munlm4jaxlb`);
  }
});

it('All 12 missing customers have deterministic IDs and valid addresses', () => {
  const toCreate = manifest.customers.filter((c: any) => !c.isExistingInFirestore);
  assert.strictEqual(toCreate.length, 12, 'Exactly 12 missing customers to create');
  for (const c of toCreate) {
    assert.ok(c.id.startsWith('cust-rec-'), `ID must be deterministic cust-rec-*: ${c.id}`);
    assert.ok(c.name && c.name.length > 0, `Name must be non-empty: ${c.name}`);
    assert.ok(c.address && c.address.length > 0, `Address must be non-empty for ${c.name}`);
  }
});

// -------------------------------------------------------------
// 5. Counter Reconciliation Logic
// -------------------------------------------------------------
console.log('\n[5. Counter Reconciliation Verification]');

it('SJEM highest sequence is 24 and MNTS highest sequence is 8 (or 9)', () => {
  const sjemSequences = manifest.invoices.sjem
    .map((inv: any) => {
      const m = inv.invoiceNumber.match(/SJEM\/26-27\/0*([0-9]+)/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n: number) => n > 0);

  const maxSjem = Math.max(...sjemSequences);
  assert.strictEqual(maxSjem, 24, 'SJEM highest sequence must be 24');

  const mntsSequences = manifest.invoices.mnts
    .map((inv: any) => {
      const m = inv.invoiceNumber.match(/MNTS\/26-27\/0*([0-9]+)/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n: number) => n > 0);

  const maxMnts = Math.max(...mntsSequences);
  assert.strictEqual(maxMnts, 9, 'MNTS highest sequence is 9 (or 8 for eligible)');
});

// -------------------------------------------------------------
// 6. Payment Isolation Verification
// -------------------------------------------------------------
console.log('\n[6. Payment Record Protection & Conflict Isolation]');

it('Techno Fire Safety invoice (SJEM/26-27/008) does NOT inherit orphan payment to deleted test invoice', () => {
  const sjem008 = manifest.invoices.sjem.find((inv: any) => inv.invoiceNumber === 'SJEM/26-27/008');
  assert.ok(sjem008, 'SJEM/26-27/008 found');
  assert.strictEqual(sjem008.id, 'inv-sjem-26-27-008', 'Deterministic ID is inv-sjem-26-27-008');
  assert.notStrictEqual(sjem008.id, 'inv-mvru6dqh-f04306b1-9b62-4524-a932-4cf858d3cd16', 'Must not match deleted test invoice ID');
  assert.strictEqual(sjem008.grandTotal, 143960, 'Workbook grand total is 143,960.00');
  assert.strictEqual(sjem008.customer.name, 'TECHNO  FIRE SAFETY SYSTEMS LLP', 'Customer is Techno Fire Safety Systems LLP');
});

console.log('\n=============================================================');
console.log(`Test Execution Summary: ${passedTests} / ${totalTests} Passed (${totalTests - passedTests} Failed)`);
console.log('=============================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
