import {
  getFinancialYearString,
  generateInvoiceNumber,
} from '../src/utils/invoiceNumber';
import {
  formatCompanyInvoiceNumber,
  formatCompanyQuotationNumber,
  calculateNextSequence,
  getFallbackNextSequence,
  getCompanyCounterDocPath,
  parseDocumentNumber,
  resolveFinancialYear,
} from '../src/utils/companyNumbering';
import { generateQuotationNumber } from '../src/utils/quotationNumber';
import { Invoice, Quotation } from '../src/types';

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

console.log('================================================================');
console.log('  Financial Year Rollover & Multi-Company Numbering Test Suite  ');
console.log('================================================================\n');

// =========================================================================
// 1. FY 2026-27 Standard Formatting Verification
// =========================================================================
console.log('[1. FY 2026-27 Standard Number Formatting]');

// Invoice formats: SJEM/26-27/001 and MNTS/26-27/001
assert(
  formatCompanyInvoiceNumber('SJEM', 1, '26-27') === 'SJEM/26-27/001',
  'SJEM FY 2026-27 invoice #1 format: SJEM/26-27/001'
);
assert(
  formatCompanyInvoiceNumber('MNTS', 1, '26-27') === 'MNTS/26-27/001',
  'MNTS FY 2026-27 invoice #1 format: MNTS/26-27/001'
);

// Quotation formats: SJEM/QTN/26-27/001 and MNTS/QTN/26-27/001
assert(
  formatCompanyQuotationNumber('SJEM', 1, '26-27') === 'SJEM/QTN/26-27/001',
  'SJEM FY 2026-27 quotation #1 format: SJEM/QTN/26-27/001'
);
assert(
  formatCompanyQuotationNumber('MNTS', 1, '26-27') === 'MNTS/QTN/26-27/001',
  'MNTS FY 2026-27 quotation #1 format: MNTS/QTN/26-27/001'
);

// 3-digit zero-padding sequence tests
assert(
  formatCompanyInvoiceNumber('SJEM', 9, '26-27') === 'SJEM/26-27/009',
  'Pads single-digit sequence to 3 digits (009)'
);
assert(
  formatCompanyInvoiceNumber('SJEM', 42, '26-27') === 'SJEM/26-27/042',
  'Pads double-digit sequence to 3 digits (042)'
);
assert(
  formatCompanyInvoiceNumber('SJEM', 123, '26-27') === 'SJEM/26-27/123',
  'Preserves triple-digit sequence (123)'
);
assert(
  formatCompanyInvoiceNumber('SJEM', 1000, '26-27') === 'SJEM/26-27/1000',
  'Handles 4-digit sequence gracefully (1000)'
);

// Prefix normalization (lowercase or leading/trailing whitespace)
assert(
  formatCompanyInvoiceNumber('sjem', 1, '26-27') === 'SJEM/26-27/001',
  'Normalizes lowercase "sjem" prefix to "SJEM"'
);
assert(
  formatCompanyInvoiceNumber(' mnts ', 1, '26-27') === 'MNTS/26-27/001',
  'Trims and normalizes " mnts " prefix to "MNTS"'
);
assert(
  formatCompanyQuotationNumber('sjem', 1, '26-27') === 'SJEM/QTN/26-27/001',
  'Normalizes lowercase "sjem" quotation prefix to "SJEM"'
);
assert(
  formatCompanyQuotationNumber('mnts', 1, '26-27') === 'MNTS/QTN/26-27/001',
  'Normalizes lowercase "mnts" quotation prefix to "MNTS"'
);

// =========================================================================
// 2. India Financial Year (April 1 to March 31) Rollover Boundary Tests
// =========================================================================
console.log('\n[2. India FY Boundary Tests: 31 March 2027 vs 1 April 2027]');

// Date instances
const dateMarch31_2027 = new Date(2027, 2, 31, 18, 30, 0); // Month is 0-indexed: 2 = March
const dateApril01_2027 = new Date(2027, 3, 1, 9, 0, 0);     // Month is 0-indexed: 3 = April

// String dates (as stored in invoiceDate / quotationDate)
const strMarch31_2027 = '2027-03-31';
const strApril01_2027 = '2027-04-01';

// FY string calculation: 31 March 2027 -> 26-27
assert(
  getFinancialYearString(dateMarch31_2027) === '26-27',
  '31 March 2027 (Date) determines FY 2026-27 ("26-27")'
);
assert(
  getFinancialYearString(strMarch31_2027) === '26-27',
  '31 March 2027 (string "2027-03-31") determines FY 2026-27 ("26-27")'
);
assert(
  resolveFinancialYear(strMarch31_2027) === '26-27',
  'resolveFinancialYear("2027-03-31") returns "26-27"'
);

// FY string calculation: 1 April 2027 -> 27-28
assert(
  getFinancialYearString(dateApril01_2027) === '27-28',
  '1 April 2027 (Date) determines FY 2027-28 ("27-28")'
);
assert(
  getFinancialYearString(strApril01_2027) === '27-28',
  '1 April 2027 (string "2027-04-01") determines FY 2027-28 ("27-28")'
);
assert(
  resolveFinancialYear(strApril01_2027) === '27-28',
  'resolveFinancialYear("2027-04-01") returns "27-28"'
);

// End of FY 2026-27 (31 March 2027) — Invoices and Quotations
assert(
  formatCompanyInvoiceNumber('SJEM', 1, strMarch31_2027) === 'SJEM/26-27/001',
  'SJEM invoice on 31 March 2027 uses FY 2026-27 format: SJEM/26-27/001'
);
assert(
  formatCompanyInvoiceNumber('MNTS', 1, strMarch31_2027) === 'MNTS/26-27/001',
  'MNTS invoice on 31 March 2027 uses FY 2026-27 format: MNTS/26-27/001'
);
assert(
  formatCompanyQuotationNumber('SJEM', 1, strMarch31_2027) === 'SJEM/QTN/26-27/001',
  'SJEM quotation on 31 March 2027 uses FY 2026-27 format: SJEM/QTN/26-27/001'
);
assert(
  formatCompanyQuotationNumber('MNTS', 1, strMarch31_2027) === 'MNTS/QTN/26-27/001',
  'MNTS quotation on 31 March 2027 uses FY 2026-27 format: MNTS/QTN/26-27/001'
);
assert(
  generateQuotationNumber([], 'SJEM', dateMarch31_2027) === 'SJEM/QTN/26-27/001',
  'generateQuotationNumber for SJEM on 31 March 2027 produces SJEM/QTN/26-27/001'
);
assert(
  generateQuotationNumber([], 'MNTS', dateMarch31_2027) === 'MNTS/QTN/26-27/001',
  'generateQuotationNumber for MNTS on 31 March 2027 produces MNTS/QTN/26-27/001'
);
assert(
  generateInvoiceNumber(0, 'SJEM', strMarch31_2027) === 'SJEM/26-27/001',
  'generateInvoiceNumber for SJEM on 31 March 2027 produces SJEM/26-27/001'
);

// Start of FY 2027-28 (1 April 2027) — Invoices and Quotations
assert(
  formatCompanyInvoiceNumber('SJEM', 1, strApril01_2027) === 'SJEM/27-28/001',
  'SJEM invoice on 1 April 2027 automatically uses FY 2027-28 format: SJEM/27-28/001'
);
assert(
  formatCompanyInvoiceNumber('MNTS', 1, strApril01_2027) === 'MNTS/27-28/001',
  'MNTS invoice on 1 April 2027 automatically uses FY 2027-28 format: MNTS/27-28/001'
);
assert(
  formatCompanyQuotationNumber('SJEM', 1, strApril01_2027) === 'SJEM/QTN/27-28/001',
  'SJEM quotation on 1 April 2027 automatically uses FY 2027-28 format: SJEM/QTN/27-28/001'
);
assert(
  formatCompanyQuotationNumber('MNTS', 1, strApril01_2027) === 'MNTS/QTN/27-28/001',
  'MNTS quotation on 1 April 2027 automatically uses FY 2027-28 format: MNTS/QTN/27-28/001'
);
assert(
  generateQuotationNumber([], 'SJEM', dateApril01_2027) === 'SJEM/QTN/27-28/001',
  'generateQuotationNumber for SJEM on 1 April 2027 produces SJEM/QTN/27-28/001'
);
assert(
  generateQuotationNumber([], 'MNTS', dateApril01_2027) === 'MNTS/QTN/27-28/001',
  'generateQuotationNumber for MNTS on 1 April 2027 produces MNTS/QTN/27-28/001'
);
assert(
  generateInvoiceNumber(0, 'SJEM', strApril01_2027) === 'SJEM/27-28/001',
  'generateInvoiceNumber for SJEM on 1 April 2027 produces SJEM/27-28/001'
);

// Multi-date verification across India financial year cycle
assert(getFinancialYearString('2026-04-01') === '26-27', '2026-04-01 is FY 26-27');
assert(getFinancialYearString('2026-10-28') === '26-27', '2026-10-28 (mid-year) is FY 26-27');
assert(getFinancialYearString('2026-12-31') === '26-27', '2026-12-31 is FY 26-27');
assert(getFinancialYearString('2027-01-01') === '26-27', '2027-01-01 is FY 26-27');
assert(getFinancialYearString('2027-02-28') === '26-27', '2027-02-28 is FY 26-27');
assert(getFinancialYearString('2027-03-31') === '26-27', '2027-03-31 is FY 26-27');
assert(getFinancialYearString('2027-04-01') === '27-28', '2027-04-01 is FY 27-28');
assert(getFinancialYearString('2027-09-30') === '27-28', '2027-09-30 is FY 27-28');
assert(getFinancialYearString('2028-02-29') === '27-28', '2028-02-29 (leap day) is FY 27-28');
assert(getFinancialYearString('2028-03-31') === '27-28', '2028-03-31 is FY 27-28');
assert(getFinancialYearString('2028-04-01') === '28-29', '2028-04-01 rolls over to FY 28-29');

// =========================================================================
// 3. Document Number Parser Verification
// =========================================================================
console.log('\n[3. Document Number Parser Across Financial Years]');

const parsedSjemInv26 = parseDocumentNumber('SJEM/26-27/004');
assert(
  parsedSjemInv26?.prefix === 'SJEM' &&
  parsedSjemInv26?.docType === 'invoice' &&
  parsedSjemInv26?.financialYear === '26-27' &&
  parsedSjemInv26?.sequence === 4,
  'Parses SJEM/26-27/004 correctly'
);

const parsedMntsInv26 = parseDocumentNumber('MNTS/26-27/001');
assert(
  parsedMntsInv26?.prefix === 'MNTS' &&
  parsedMntsInv26?.docType === 'invoice' &&
  parsedMntsInv26?.financialYear === '26-27' &&
  parsedMntsInv26?.sequence === 1,
  'Parses MNTS/26-27/001 correctly'
);

const parsedSjemQtn26 = parseDocumentNumber('SJEM/QTN/26-27/002');
assert(
  parsedSjemQtn26?.prefix === 'SJEM' &&
  parsedSjemQtn26?.docType === 'quotation' &&
  parsedSjemQtn26?.financialYear === '26-27' &&
  parsedSjemQtn26?.sequence === 2,
  'Parses SJEM/QTN/26-27/002 correctly'
);

const parsedMntsQtn26 = parseDocumentNumber('MNTS/QTN/26-27/001');
assert(
  parsedMntsQtn26?.prefix === 'MNTS' &&
  parsedMntsQtn26?.docType === 'quotation' &&
  parsedMntsQtn26?.financialYear === '26-27' &&
  parsedMntsQtn26?.sequence === 1,
  'Parses MNTS/QTN/26-27/001 correctly'
);

const parsedSjemInv27 = parseDocumentNumber('SJEM/27-28/001');
assert(
  parsedSjemInv27?.prefix === 'SJEM' &&
  parsedSjemInv27?.docType === 'invoice' &&
  parsedSjemInv27?.financialYear === '27-28' &&
  parsedSjemInv27?.sequence === 1,
  'Parses rollover SJEM/27-28/001 correctly'
);

const parsedMntsInv27 = parseDocumentNumber('MNTS/27-28/001');
assert(
  parsedMntsInv27?.prefix === 'MNTS' &&
  parsedMntsInv27?.docType === 'invoice' &&
  parsedMntsInv27?.financialYear === '27-28' &&
  parsedMntsInv27?.sequence === 1,
  'Parses rollover MNTS/27-28/001 correctly'
);

const parsedSjemQtn27 = parseDocumentNumber('SJEM/QTN/27-28/001');
assert(
  parsedSjemQtn27?.prefix === 'SJEM' &&
  parsedSjemQtn27?.docType === 'quotation' &&
  parsedSjemQtn27?.financialYear === '27-28' &&
  parsedSjemQtn27?.sequence === 1,
  'Parses rollover SJEM/QTN/27-28/001 correctly'
);

const parsedMntsQtn27 = parseDocumentNumber('MNTS/QTN/27-28/001');
assert(
  parsedMntsQtn27?.prefix === 'MNTS' &&
  parsedMntsQtn27?.docType === 'quotation' &&
  parsedMntsQtn27?.financialYear === '27-28' &&
  parsedMntsQtn27?.sequence === 1,
  'Parses rollover MNTS/QTN/27-28/001 correctly'
);

// =========================================================================
// 4. Independent Counter Scoping & Storage Paths
// =========================================================================
console.log('\n[4. Independent Counter Storage Paths per Company & FY]');

assert(
  getCompanyCounterDocPath('sjem', '26-27') === 'companies/sjem/counters/26-27',
  'SJEM FY 26-27 counter path: companies/sjem/counters/26-27'
);
assert(
  getCompanyCounterDocPath('mnts', '26-27') === 'companies/mnts/counters/26-27',
  'MNTS FY 26-27 counter path: companies/mnts/counters/26-27'
);
assert(
  getCompanyCounterDocPath('sjem', '27-28') === 'companies/sjem/counters/27-28',
  'SJEM FY 27-28 counter path: companies/sjem/counters/27-28'
);
assert(
  getCompanyCounterDocPath('mnts', '27-28') === 'companies/mnts/counters/27-28',
  'MNTS FY 27-28 counter path: companies/mnts/counters/27-28'
);
assert(
  getCompanyCounterDocPath('sjem', strMarch31_2027) === 'companies/sjem/counters/26-27',
  'Resolves path from issue date 31 March 2027: companies/sjem/counters/26-27'
);
assert(
  getCompanyCounterDocPath('sjem', strApril01_2027) === 'companies/sjem/counters/27-28',
  'Resolves path from issue date 1 April 2027: companies/sjem/counters/27-28'
);

// All 4 counter paths are strictly unique
const counterPaths = new Set([
  getCompanyCounterDocPath('sjem', '26-27'),
  getCompanyCounterDocPath('mnts', '26-27'),
  getCompanyCounterDocPath('sjem', '27-28'),
  getCompanyCounterDocPath('mnts', '27-28'),
]);
assert(counterPaths.size === 4, 'All company + FY counter doc paths are 100% distinct');

// =========================================================================
// 5. Counter State Transitions & Rollover Independence
// =========================================================================
console.log('\n[5. Counter State Transitions & Rollover Isolation]');

// FY 2026-27 counters at the end of the year
const sjemCounter26 = { invoiceSequence: 4, quotationSequence: 1, financialYear: '26-27' };
const mntsCounter26 = { invoiceSequence: 1, quotationSequence: 1, financialYear: '26-27' };

// End-of-year allocations in FY 2026-27
const sjemLast26Invoice = calculateNextSequence(sjemCounter26, 'invoice', '26-27');
assert(sjemLast26Invoice.nextSequence === 5, 'SJEM FY 26-27 invoice sequence advances to 5');
assert(sjemLast26Invoice.updatedState.invoiceSequence === 5, 'SJEM FY 26-27 state has invoiceSequence: 5');
assert(sjemLast26Invoice.updatedState.quotationSequence === 1, 'SJEM FY 26-27 quotation sequence untouched at 1');

// Rollover to FY 2027-28: Fresh counter starts from null / non-existent state
const sjemFirst27Invoice = calculateNextSequence(null, 'invoice', '27-28');
assert(sjemFirst27Invoice.nextSequence === 1, 'SJEM FY 27-28 invoice starts fresh at sequence 1');
assert(sjemFirst27Invoice.updatedState.invoiceSequence === 1, 'SJEM FY 27-28 state has invoiceSequence: 1');
assert(sjemFirst27Invoice.updatedState.quotationSequence === 0, 'SJEM FY 27-28 state has quotationSequence: 0');
assert(sjemFirst27Invoice.updatedState.financialYear === '27-28', 'SJEM FY 27-28 state has financialYear: 27-28');

// Verify FY 2026-27 counter is NEVER mutated or reset by FY 2027-28 allocation
assert(sjemCounter26.invoiceSequence === 4, 'Historical FY 26-27 counter object is completely unchanged');
assert(sjemCounter26.financialYear === '26-27', 'Historical FY 26-27 counter year remains 26-27');

// MNTS FY 2027-28 initial allocations
const mntsFirst27Invoice = calculateNextSequence(null, 'invoice', '27-28');
assert(mntsFirst27Invoice.nextSequence === 1, 'MNTS FY 27-28 invoice starts fresh at sequence 1');
assert(mntsFirst27Invoice.updatedState.invoiceSequence === 1, 'MNTS FY 27-28 state has invoiceSequence: 1');

const mntsFirst27Quotation = calculateNextSequence(
  { invoiceSequence: 1, quotationSequence: 0, financialYear: '27-28' },
  'quotation',
  '27-28'
);
assert(mntsFirst27Quotation.nextSequence === 1, 'MNTS FY 27-28 quotation starts fresh at sequence 1');
assert(mntsFirst27Quotation.updatedState.invoiceSequence === 1, 'MNTS invoice sequence remains 1');
assert(mntsFirst27Quotation.updatedState.quotationSequence === 1, 'MNTS quotation sequence advances to 1');

// Quotation in SJEM FY 2027-28
const sjemFirst27Quotation = calculateNextSequence(
  { invoiceSequence: 1, quotationSequence: 0, financialYear: '27-28' },
  'quotation',
  '27-28'
);
assert(sjemFirst27Quotation.nextSequence === 1, 'SJEM FY 27-28 quotation starts fresh at sequence 1');
assert(sjemFirst27Quotation.updatedState.quotationSequence === 1, 'SJEM quotation sequence advances to 1');

// Format full document numbers for both companies in FY 2027-28
assert(
  formatCompanyInvoiceNumber('SJEM', sjemFirst27Invoice.nextSequence, '27-28') === 'SJEM/27-28/001',
  'First SJEM invoice of FY 2027-28 formats as SJEM/27-28/001'
);
assert(
  formatCompanyInvoiceNumber('MNTS', mntsFirst27Invoice.nextSequence, '27-28') === 'MNTS/27-28/001',
  'First MNTS invoice of FY 2027-28 formats as MNTS/27-28/001'
);
assert(
  formatCompanyQuotationNumber('SJEM', sjemFirst27Quotation.nextSequence, '27-28') === 'SJEM/QTN/27-28/001',
  'First SJEM quotation of FY 2027-28 formats as SJEM/QTN/27-28/001'
);
assert(
  formatCompanyQuotationNumber('MNTS', mntsFirst27Quotation.nextSequence, '27-28') === 'MNTS/QTN/27-28/001',
  'First MNTS quotation of FY 2027-28 formats as MNTS/QTN/27-28/001'
);

// =========================================================================
// 6. Resilient Fallback Sequencing Across Financial Years
// =========================================================================
console.log('\n[6. Fallback Next Sequence Across FY Rollover]');

// Mixed document history across companies and financial years
const existingDocs: Array<{ invoiceNumber?: string; quotationNumber?: string; companyId?: string }> = [
  // SJEM FY 26-27 Invoices
  { invoiceNumber: 'SJEM/26-27/001', companyId: 'sjem' },
  { invoiceNumber: 'SJEM/26-27/002', companyId: 'sjem' },
  { invoiceNumber: 'SJEM/26-27/003', companyId: 'sjem' },
  { invoiceNumber: 'SJEM/26-27/004', companyId: 'sjem' },
  // SJEM FY 26-27 Quotation
  { quotationNumber: 'SJEM/QTN/26-27/001', companyId: 'sjem' },
  // MNTS FY 26-27 Invoice
  { invoiceNumber: 'MNTS/26-27/001', companyId: 'mnts' },
  // MNTS FY 26-27 Quotation
  { quotationNumber: 'MNTS/QTN/26-27/001', companyId: 'mnts' },
];

// In FY 2026-27: Fallback sequence builds upon existing documents
assert(
  getFallbackNextSequence(existingDocs, 'sjem', 'invoice', '26-27') === 5,
  'SJEM FY 26-27 next invoice fallback sequence is 5 (after 004)'
);
assert(
  getFallbackNextSequence(existingDocs, 'sjem', 'quotation', '26-27') === 2,
  'SJEM FY 26-27 next quotation fallback sequence is 2 (after 001)'
);
assert(
  getFallbackNextSequence(existingDocs, 'mnts', 'invoice', '26-27') === 2,
  'MNTS FY 26-27 next invoice fallback sequence is 2 (after 001)'
);
assert(
  getFallbackNextSequence(existingDocs, 'mnts', 'quotation', '26-27') === 2,
  'MNTS FY 26-27 next quotation fallback sequence is 2 (after 001)'
);

// In FY 2027-28: Fallback sequence starts at 1 because FY 26-27 docs are strictly ignored
assert(
  getFallbackNextSequence(existingDocs, 'sjem', 'invoice', '27-28') === 1,
  'SJEM FY 27-28 next invoice fallback sequence is 1 (starts fresh despite FY 26-27 docs)'
);
assert(
  getFallbackNextSequence(existingDocs, 'sjem', 'quotation', '27-28') === 1,
  'SJEM FY 27-28 next quotation fallback sequence is 1 (starts fresh)'
);
assert(
  getFallbackNextSequence(existingDocs, 'mnts', 'invoice', '27-28') === 1,
  'MNTS FY 27-28 next invoice fallback sequence is 1 (starts fresh)'
);
assert(
  getFallbackNextSequence(existingDocs, 'mnts', 'quotation', '27-28') === 1,
  'MNTS FY 27-28 next quotation fallback sequence is 1 (starts fresh)'
);

// Fallback sequence when passed string dates directly
assert(
  getFallbackNextSequence(existingDocs, 'sjem', 'invoice', strMarch31_2027) === 5,
  'Fallback with issue date "2027-03-31" resolves to FY 26-27 sequence: 5'
);
assert(
  getFallbackNextSequence(existingDocs, 'sjem', 'invoice', strApril01_2027) === 1,
  'Fallback with issue date "2027-04-01" resolves to FY 27-28 sequence: 1'
);

// Adding FY 2027-28 documents into the collection
const updatedDocsWith27: typeof existingDocs = [
  ...existingDocs,
  { invoiceNumber: 'SJEM/27-28/001', companyId: 'sjem' },
  { quotationNumber: 'SJEM/QTN/27-28/001', companyId: 'sjem' },
  { invoiceNumber: 'MNTS/27-28/001', companyId: 'mnts' },
];

assert(
  getFallbackNextSequence(updatedDocsWith27, 'sjem', 'invoice', '27-28') === 2,
  'After SJEM/27-28/001 exists, next FY 27-28 invoice sequence is 2'
);
assert(
  getFallbackNextSequence(updatedDocsWith27, 'sjem', 'quotation', '27-28') === 2,
  'After SJEM/QTN/27-28/001 exists, next FY 27-28 quotation sequence is 2'
);
assert(
  getFallbackNextSequence(updatedDocsWith27, 'mnts', 'invoice', '27-28') === 2,
  'After MNTS/27-28/001 exists, next FY 27-28 invoice sequence is 2'
);
assert(
  getFallbackNextSequence(updatedDocsWith27, 'mnts', 'quotation', '27-28') === 1,
  'MNTS FY 27-28 quotation remains at 1 (independent from invoice)'
);

// Historical FY 2026-27 sequence remains unaffected by FY 2027-28 additions
assert(
  getFallbackNextSequence(updatedDocsWith27, 'sjem', 'invoice', '26-27') === 5,
  'FY 26-27 next invoice fallback sequence is STILL 5 even after FY 27-28 invoices are added'
);

// =========================================================================
// 7. Simulated Firestore Transaction Allocation Across FY Boundary
// =========================================================================
console.log('\n[7. Simulated Firestore Transaction Allocation Across Rollover]');

// In-memory mock Firestore collection
interface MockCounterDoc {
  id: string;
  companyId: string;
  financialYear: string;
  invoiceSequence: number;
  quotationSequence: number;
  updatedAt: string;
}

const mockFirestoreCounters: Record<string, MockCounterDoc> = {
  // Existing production state at end of FY 2026-27
  'companies/sjem/counters/26-27': {
    id: 'sjem_26-27',
    companyId: 'sjem',
    financialYear: '26-27',
    invoiceSequence: 4,
    quotationSequence: 1,
    updatedAt: '2027-03-31T15:00:00Z',
  },
  'companies/mnts/counters/26-27': {
    id: 'mnts_26-27',
    companyId: 'mnts',
    financialYear: '26-27',
    invoiceSequence: 1,
    quotationSequence: 1,
    updatedAt: '2027-03-31T15:00:00Z',
  },
};

// Simulated allocation function matching BillingContext.tsx logic
function simulateAllocateDocumentNumber(
  docType: 'invoice' | 'quotation',
  targetCompanyId: string,
  issueDate: string | Date,
  prefix: string
): string {
  const financialYear = resolveFinancialYear(issueDate);
  const docPath = `companies/${targetCompanyId}/counters/${financialYear}`;
  const existingSnap = mockFirestoreCounters[docPath];

  let currentInv = 0;
  let currentQtn = 0;
  if (existingSnap) {
    currentInv = existingSnap.invoiceSequence;
    currentQtn = existingSnap.quotationSequence;
  }

  const seq = docType === 'invoice' ? currentInv + 1 : currentQtn + 1;

  mockFirestoreCounters[docPath] = {
    id: `${targetCompanyId}_${financialYear}`,
    companyId: targetCompanyId,
    financialYear,
    invoiceSequence: docType === 'invoice' ? seq : currentInv,
    quotationSequence: docType === 'quotation' ? seq : currentQtn,
    updatedAt: new Date().toISOString(),
  };

  return docType === 'invoice'
    ? formatCompanyInvoiceNumber(prefix, seq, financialYear)
    : formatCompanyQuotationNumber(prefix, seq, financialYear);
}

// 1. Allocate last invoice of FY 2026-27 on 31 March 2027 for SJEM
const sjemInv31Mar = simulateAllocateDocumentNumber('invoice', 'sjem', '2027-03-31', 'SJEM');
assert(sjemInv31Mar === 'SJEM/26-27/005', 'Allocated 31 March 2027 SJEM invoice: SJEM/26-27/005');
assert(
  mockFirestoreCounters['companies/sjem/counters/26-27'].invoiceSequence === 5,
  'FY 26-27 counter updated to sequence 5'
);

// 2. Allocate first invoice of FY 2027-28 on 1 April 2027 for SJEM
const sjemInv01Apr = simulateAllocateDocumentNumber('invoice', 'sjem', '2027-04-01', 'SJEM');
assert(sjemInv01Apr === 'SJEM/27-28/001', 'Allocated 1 April 2027 SJEM invoice: SJEM/27-28/001');
assert(
  mockFirestoreCounters['companies/sjem/counters/27-28'] !== undefined,
  'New counter document created at companies/sjem/counters/27-28'
);
assert(
  mockFirestoreCounters['companies/sjem/counters/27-28'].invoiceSequence === 1,
  'FY 27-28 counter initialized to sequence 1'
);

// 3. Verify FY 2026-27 counter was NOT overwritten or reset
assert(
  mockFirestoreCounters['companies/sjem/counters/26-27'].invoiceSequence === 5,
  'CRITICAL: FY 26-27 counter STILL has invoiceSequence: 5 (never reset/overwritten)'
);
assert(
  mockFirestoreCounters['companies/sjem/counters/26-27'].quotationSequence === 1,
  'CRITICAL: FY 26-27 counter STILL has quotationSequence: 1'
);

// 4. Allocate on 1 April 2027 for MNTS
const mntsInv01Apr = simulateAllocateDocumentNumber('invoice', 'mnts', '2027-04-01', 'MNTS');
const mntsQtn01Apr = simulateAllocateDocumentNumber('quotation', 'mnts', '2027-04-01', 'MNTS');
assert(mntsInv01Apr === 'MNTS/27-28/001', 'Allocated 1 April 2027 MNTS invoice: MNTS/27-28/001');
assert(mntsQtn01Apr === 'MNTS/QTN/27-28/001', 'Allocated 1 April 2027 MNTS quotation: MNTS/QTN/27-28/001');
assert(
  mockFirestoreCounters['companies/mnts/counters/27-28'].invoiceSequence === 1,
  'MNTS FY 27-28 counter has invoiceSequence: 1'
);
assert(
  mockFirestoreCounters['companies/mnts/counters/27-28'].quotationSequence === 1,
  'MNTS FY 27-28 counter has quotationSequence: 1'
);

// 5. Verify MNTS FY 2026-27 counter was NOT overwritten or reset
assert(
  mockFirestoreCounters['companies/mnts/counters/26-27'].invoiceSequence === 1,
  'MNTS FY 26-27 counter retains original invoiceSequence: 1'
);
assert(
  mockFirestoreCounters['companies/mnts/counters/26-27'].quotationSequence === 1,
  'MNTS FY 26-27 counter retains original quotationSequence: 1'
);

// 6. Allocate first quotation of FY 2027-28 for SJEM
const sjemQtn01Apr = simulateAllocateDocumentNumber('quotation', 'sjem', '2027-04-01', 'SJEM');
assert(sjemQtn01Apr === 'SJEM/QTN/27-28/001', 'Allocated 1 April 2027 SJEM quotation: SJEM/QTN/27-28/001');
assert(
  mockFirestoreCounters['companies/sjem/counters/27-28'].quotationSequence === 1,
  'SJEM FY 27-28 counter quotationSequence advanced to 1'
);
assert(
  mockFirestoreCounters['companies/sjem/counters/27-28'].invoiceSequence === 1,
  'SJEM FY 27-28 counter invoiceSequence remains 1'
);

// =========================================================================
// Summary
// =========================================================================
console.log('\n================================================================');
console.log(`  Results: Total: ${totalTests} | Passed: ${passedTests} | Failed: ${totalTests - passedTests}`);
console.log('================================================================\n');

if (totalTests !== passedTests) {
  process.exit(1);
}
