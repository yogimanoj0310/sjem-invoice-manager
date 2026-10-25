import {
  Company,
  CompanyMembership,
  CompanyCounter,
  Invoice,
  Quotation,
  CompanyDetails,
} from '../src/types';
import {
  formatCompanyInvoiceNumber,
  formatCompanyQuotationNumber,
  calculateNextSequence,
  parseDocumentNumber,
  getCompanyCounterDocPath,
} from '../src/utils/companyNumbering';

function runTests() {
  console.log('Running Phase 2 Multi-Company Foundational Types & Migration Tests...\n');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`  PASS: ${msg}`);
      passed++;
    } else {
      console.error(`  FAIL: ${msg}`);
      failed++;
    }
  }

  // ==========================================
  // 1. TYPE COMPATIBILITY TESTS
  // ==========================================
  console.log('[1. Type Compatibility]');

  // Legacy invoice without companyId or companySnapshot
  const legacyInvoice: Invoice = {
    id: 'legacy-inv-1',
    invoiceNumber: 'SJEM/26-27/001',
    invoiceDate: '2026-10-01',
    customerId: 'cust-1',
    customer: { id: 'cust-1', name: 'Legacy Client', address: 'Site A', city: 'Guntur', state: 'AP', stateCode: '37', phone: '123' },
    placeOfSupply: 'AP',
    placeOfSupplyCode: '37',
    isInterState: false,
    items: [],
    taxableAmount: 1000,
    cgstAmount: 90,
    sgstAmount: 90,
    igstAmount: 0,
    totalGstAmount: 180,
    roundOff: 0,
    grandTotal: 1180,
    amountInWords: 'One Thousand One Hundred Eighty',
    status: 'paid',
  };
  assert(legacyInvoice.companyId === undefined, 'Legacy Invoice compiles without companyId');
  assert(legacyInvoice.companySnapshot === undefined, 'Legacy Invoice compiles without companySnapshot');

  // Modern invoice with companyId and companySnapshot
  const mockCompanySnapshot: CompanyDetails = {
    name: 'SAI JYOTHI EARTH MOVERS',
    tagline: 'Rentals',
    proprietor: 'Proprietor',
    gstin: '37AJAPA1900C1Z8',
    pan: 'AJAPA1900C',
    phone: '9876543210',
    email: 'sjem@example.com',
    address: 'Main Road',
    city: 'Guntur',
    state: 'Andhra Pradesh',
    stateCode: '37',
    pincode: '522001',
    bankName: 'SBI',
    accountNumber: '1234567890',
    ifscCode: 'SBIN0001234',
    branch: 'Main',
  };

  const modernInvoice: Invoice = {
    ...legacyInvoice,
    id: 'modern-inv-1',
    companyId: 'sjem',
    companySnapshot: mockCompanySnapshot,
  };
  assert(modernInvoice.companyId === 'sjem', 'Modern Invoice supports companyId');
  assert(modernInvoice.companySnapshot?.name === 'SAI JYOTHI EARTH MOVERS', 'Modern Invoice supports immutable companySnapshot');

  // Multi-Company Company interface
  const sjemCompany: Company = {
    id: 'sjem',
    shortName: 'SJEM',
    isActive: true,
    ...mockCompanySnapshot,
    invoicePrefix: 'SJEM',
    quotationPrefix: 'SJEM/QTN',
  };
  assert(sjemCompany.id === 'sjem' && sjemCompany.shortName === 'SJEM', 'Company interface adheres to CompanyDetails and multi-company schema');

  // Multi-Company Membership
  const membership: CompanyMembership = {
    id: 'sjem_user123',
    companyId: 'sjem',
    userId: 'user123',
    role: 'owner',
    status: 'active',
  };
  assert(membership.role === 'owner' && membership.status === 'active', 'CompanyMembership interface valid');

  // Multi-Company Counter
  const counter: CompanyCounter = {
    id: 'sjem_26-27',
    companyId: 'sjem',
    financialYear: '26-27',
    invoiceSequence: 4,
    quotationSequence: 1,
    updatedAt: new Date().toISOString(),
  };
  assert(counter.invoiceSequence === 4 && counter.quotationSequence === 1, 'CompanyCounter interface valid');

  // ==========================================
  // 2. NUMBERING HELPER TESTS
  // ==========================================
  console.log('\n[2. Numbering Helpers]');

  // Invoices formatting
  assert(formatCompanyInvoiceNumber('SJEM', 1, '26-27') === 'SJEM/26-27/001', 'Formats SJEM invoice sequence 1 correctly');
  assert(formatCompanyInvoiceNumber('sjem', 4, '26-27') === 'SJEM/26-27/004', 'Formats lowercase prefix as uppercase');
  assert(formatCompanyInvoiceNumber('MNTS', 1, '26-27') === 'MNTS/26-27/001', 'Formats MNTS invoice sequence 1 correctly');
  assert(formatCompanyInvoiceNumber('MNTS', 123, '26-27') === 'MNTS/26-27/123', 'Formats 3-digit invoice sequence correctly');

  // Quotations formatting
  assert(formatCompanyQuotationNumber('SJEM', 1, '26-27') === 'SJEM/QTN/26-27/001', 'Formats SJEM quotation sequence 1 correctly');
  assert(formatCompanyQuotationNumber('MNTS', 1, '26-27') === 'MNTS/QTN/26-27/001', 'Formats MNTS quotation sequence 1 correctly');

  // Sequence state transitions
  const initial = calculateNextSequence(null, 'invoice', '26-27');
  assert(initial.nextSequence === 1 && initial.updatedState.invoiceSequence === 1 && initial.updatedState.quotationSequence === 0,
    'Fresh counter initializes invoice sequence to 1');

  const afterQuote = calculateNextSequence(initial.updatedState, 'quotation', '26-27');
  assert(afterQuote.nextSequence === 1 && afterQuote.updatedState.quotationSequence === 1 && afterQuote.updatedState.invoiceSequence === 1,
    'Counter increments quotation sequence independently');

  const nextInv = calculateNextSequence(afterQuote.updatedState, 'invoice', '26-27');
  assert(nextInv.nextSequence === 2 && nextInv.updatedState.invoiceSequence === 2 && nextInv.updatedState.quotationSequence === 1,
    'Counter increments invoice sequence to 2 without altering quotation count');

  // Document Number Parser
  const parsedInv = parseDocumentNumber('SJEM/26-27/004');
  assert(parsedInv?.prefix === 'SJEM' && parsedInv?.docType === 'invoice' && parsedInv?.sequence === 4 && parsedInv?.financialYear === '26-27',
    'Parses standard invoice number SJEM/26-27/004');

  const parsedQtn = parseDocumentNumber('SJEM/QTN/26-27/001');
  assert(parsedQtn?.prefix === 'SJEM' && parsedQtn?.docType === 'quotation' && parsedQtn?.sequence === 1 && parsedQtn?.financialYear === '26-27',
    'Parses standard quotation number SJEM/QTN/26-27/001');

  const parsedMnts = parseDocumentNumber('MNTS/26-27/005');
  assert(parsedMnts?.prefix === 'MNTS' && parsedMnts?.docType === 'invoice' && parsedMnts?.sequence === 5,
    'Parses MNTS invoice number MNTS/26-27/005');

  const parsedInvalid = parseDocumentNumber('UNKNOWN_FORMAT');
  assert(parsedInvalid === null, 'Returns null for invalid document numbers');

  // Document counter path
  assert(getCompanyCounterDocPath('SJEM', '26-27') === 'companies/sjem/counters/26-27', 'Calculates canonical counter doc path');

  // ==========================================
  // 3. MIGRATION MAPPING & IDEMPOTENCY TESTS
  // ==========================================
  console.log('\n[3. Migration Mapping & Idempotency]');

  function mapInvoiceRecord(rawInvoice: any, verifiedSjemSnapshot: CompanyDetails) {
    const parsed = parseDocumentNumber(rawInvoice.invoiceNumber);
    let companyId: string | null = rawInvoice.companyId || null;
    let resolutionStatus: 'RESOLVED' | 'UNRESOLVED' = 'UNRESOLVED';

    if (companyId) {
      resolutionStatus = 'RESOLVED';
    } else if (parsed?.prefix === 'SJEM' || rawInvoice.invoiceNumber?.startsWith('SJEM/')) {
      companyId = 'sjem';
      resolutionStatus = 'RESOLVED';
    } else if (parsed?.prefix === 'MNTS' || rawInvoice.invoiceNumber?.startsWith('MNTS/')) {
      companyId = 'mnts';
      resolutionStatus = 'RESOLVED';
    }

    const companySnapshot = rawInvoice.companySnapshot || (companyId === 'sjem' ? verifiedSjemSnapshot : null);

    return {
      ...rawInvoice,
      companyId,
      companySnapshot,
      _resolutionStatus: resolutionStatus,
    };
  }

  // First run: raw legacy invoice without companyId or snapshot
  const rawInvoice = {
    id: 'inv-test-1',
    invoiceNumber: 'SJEM/26-27/004',
    customerId: 'cust-1',
  };
  const pass1 = mapInvoiceRecord(rawInvoice, mockCompanySnapshot);
  assert(pass1.companyId === 'sjem' && pass1._resolutionStatus === 'RESOLVED', 'Maps raw SJEM invoice to companyId sjem');
  assert(pass1.companySnapshot?.name === 'SAI JYOTHI EARTH MOVERS', 'Attaches verified SJEM snapshot to legacy invoice');

  // Second run: passing the already-migrated invoice through mapper
  const pass2 = mapInvoiceRecord(pass1, mockCompanySnapshot);
  assert(pass2.companyId === pass1.companyId, 'Idempotency: companyId unchanged on second pass');
  assert(pass2.companySnapshot === pass1.companySnapshot, 'Idempotency: companySnapshot unchanged on second pass');
  assert(JSON.stringify(pass1) === JSON.stringify(pass2), 'Idempotency: identical serialized document state');

  // Unresolved fallback for ambiguous invoice number
  const ambiguousInvoice = {
    id: 'inv-ambiguous',
    invoiceNumber: 'INV/2026/099',
  };
  const ambiguousResult = mapInvoiceRecord(ambiguousInvoice, mockCompanySnapshot);
  assert(ambiguousResult.companyId === null && ambiguousResult._resolutionStatus === 'UNRESOLVED',
    'Flags ambiguous invoice number as UNRESOLVED without guessing');

  console.log(`\n========================================`);
  console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runTests();
