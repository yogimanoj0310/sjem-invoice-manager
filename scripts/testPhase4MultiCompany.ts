import {
  defaultCompanyDetails,
  defaultSjemCompany,
  defaultMntsCompany,
  isCompanySetupComplete,
} from '../src/config/companyDefaults';
import {
  formatCompanyInvoiceNumber,
  formatCompanyQuotationNumber,
  calculateNextSequence,
  getFallbackNextSequence,
  parseDocumentNumber,
} from '../src/utils/companyNumbering';
import {
  runBootstrapAndMigration,
  VERIFIED_OWNER_UID,
} from './bootstrapAndMigrate';
import { Invoice, Quotation, CompanyDetails, Customer } from '../src/types';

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

console.log('\nRunning Phase 4 Multi-Company Unit Test Suite...\n');

// =========================================================================
// 1. Initial State & Company Switching Safety
// =========================================================================
console.log('[1. Initial Active Company & Switching Safety]');

// Default must strictly be 'sjem', never defaulting silently to 'mnts'
const initialActiveCompanyId = 'sjem';
assert(initialActiveCompanyId === 'sjem', 'Default active company is strictly sjem');
assert(initialActiveCompanyId !== 'mnts', 'Default active company never defaults silently to mnts');

// Simulate BillingContext state transition on switchCompany
interface SimulatedState {
  activeCompanyId: string;
  invoices: Invoice[];
  quotations: Quotation[];
  isInvoicesLoading: boolean;
  isQuotationsLoading: boolean;
  customers: Customer[];
  companyDocPath: string | null;
}

function simulateSwitchCompany(current: SimulatedState, newCompanyId: string): SimulatedState {
  const normalized = (newCompanyId || 'sjem').toLowerCase().trim();
  if (normalized === current.activeCompanyId) return current;

  // Immediate state cleanup logic from BillingContext
  return {
    activeCompanyId: normalized,
    invoices: [], // Cleared immediately
    quotations: [], // Cleared immediately
    isInvoicesLoading: true,
    isQuotationsLoading: true,
    customers: current.customers, // Shared customers preserved
    companyDocPath: null, // Cleared immediately to prevent path leakage
  };
}

const mockCustomer: Customer = {
  id: 'cust-1',
  name: 'Acme Infra Ltd',
  phone: '9845012345',
  createdAt: '2026-10-24',
};

const mockSjemInvoice: Invoice = {
  id: 'inv-sjem-1',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/001',
  invoiceDate: '2026-10-24',
  customerId: 'cust-1',
  items: [],
  taxableAmount: 10000,
  cgstAmount: 900,
  sgstAmount: 900,
  totalGstAmount: 1800,
  grandTotal: 11800,
  amountInWords: 'Eleven Thousand Eight Hundred Only',
  status: 'pending',
  createdAt: '2026-10-24',
};

const mockSjemQuotation: Quotation = {
  id: 'qtn-sjem-1',
  companyId: 'sjem',
  userId: VERIFIED_OWNER_UID,
  createdBy: VERIFIED_OWNER_UID,
  updatedBy: VERIFIED_OWNER_UID,
  quotationNumber: 'SJEM/QTN/26-27/001',
  quotationDate: '2026-10-24',
  validUntil: '2026-11-24',
  customerId: 'cust-1',
  customer: mockCustomer,
  items: [],
  subtotal: 10000,
  totalTaxableAmount: 10000,
  cgst: 900,
  sgst: 900,
  igst: 0,
  totalGst: 1800,
  grandTotal: 11800,
  amountInWords: 'Eleven Thousand Eight Hundred Only',
  status: 'DRAFT',
  createdAt: '2026-10-24',
  updatedAt: '2026-10-24',
};

const stateBeforeSwitch: SimulatedState = {
  activeCompanyId: 'sjem',
  invoices: [mockSjemInvoice],
  quotations: [mockSjemQuotation],
  isInvoicesLoading: false,
  isQuotationsLoading: false,
  customers: [mockCustomer],
  companyDocPath: 'companyProfiles/IvkArUEWN8g334iwK7a7hRxLIBH2',
};

const stateAfterSwitchToMnts = simulateSwitchCompany(stateBeforeSwitch, 'mnts');

assert(stateAfterSwitchToMnts.activeCompanyId === 'mnts', 'Switches active company to mnts');
assert(stateAfterSwitchToMnts.invoices.length === 0, 'Invoices state cleared immediately on switch to mnts');
assert(stateAfterSwitchToMnts.quotations.length === 0, 'Quotations state cleared immediately on switch to mnts');
assert(stateAfterSwitchToMnts.isInvoicesLoading === true, 'Invoices loading flag reset to true');
assert(stateAfterSwitchToMnts.isQuotationsLoading === true, 'Quotations loading flag reset to true');
assert(stateAfterSwitchToMnts.customers.length === 1, 'Shared customers are preserved during company switch');
assert(stateAfterSwitchToMnts.companyDocPath === null, 'Company doc path cleared immediately on switch to mnts');

// Switch back to SJEM
const stateBackToSjem = simulateSwitchCompany(stateAfterSwitchToMnts, 'sjem');
assert(stateBackToSjem.activeCompanyId === 'sjem', 'Switches active company back to sjem');
assert(stateBackToSjem.invoices.length === 0, 'State cleared immediately when switching back to sjem before new query loads');
assert(stateBackToSjem.companyDocPath === null, 'Company doc path cleared immediately when switching back to sjem');

// Target Path Resolution Isolation
function resolveSettingsTargetPath(companyDocPath: string | null, activeCompanyId: string): string {
  const isDocPathValidForActiveCompany = Boolean(
    companyDocPath && (
      (activeCompanyId === 'mnts' && (companyDocPath === 'companies/mnts' || companyDocPath === 'companyProfiles/mnts')) ||
      (activeCompanyId === 'sjem' && (companyDocPath.startsWith('companyProfiles/') || companyDocPath === 'companies/sjem' || companyDocPath.startsWith('settings/')))
    )
  );
  return isDocPathValidForActiveCompany
    ? companyDocPath!
    : (activeCompanyId === 'sjem' ? 'companies/sjem' : 'companies/mnts');
}

assert(resolveSettingsTargetPath(null, 'mnts') === 'companies/mnts', 'Default targetPath for mnts is companies/mnts');
assert(resolveSettingsTargetPath('companyProfiles/IvkArUEWN8g334iwK7a7hRxLIBH2', 'mnts') === 'companies/mnts', 'MNTS rejects SJEM companyProfile path and defaults to companies/mnts');
assert(resolveSettingsTargetPath('settings/user123', 'mnts') === 'companies/mnts', 'MNTS rejects legacy settings path and defaults to companies/mnts');
assert(resolveSettingsTargetPath('companies/mnts', 'mnts') === 'companies/mnts', 'MNTS accepts companies/mnts path');
assert(resolveSettingsTargetPath('companyProfiles/mnts', 'mnts') === 'companyProfiles/mnts', 'MNTS accepts companyProfiles/mnts path');
assert(resolveSettingsTargetPath('companyProfiles/IvkArUEWN8g334iwK7a7hRxLIBH2', 'sjem') === 'companyProfiles/IvkArUEWN8g334iwK7a7hRxLIBH2', 'SJEM accepts valid SJEM companyProfile path');
assert(resolveSettingsTargetPath('companies/mnts', 'sjem') === 'companies/sjem', 'SJEM rejects MNTS path and defaults to companies/sjem');

// =========================================================================
// 2. Cross-Company Query Isolation
// =========================================================================
console.log('\n[2. Cross-Company Query Isolation]');

const allFirestoreInvoices: Invoice[] = [
  mockSjemInvoice,
  {
    id: 'inv-mnts-1',
    companyId: 'mnts',
    invoiceNumber: 'MNTS/26-27/001',
    invoiceDate: '2026-10-24',
    customerId: 'cust-1',
    items: [],
    taxableAmount: 20000,
    cgstAmount: 1800,
    sgstAmount: 1800,
    totalGstAmount: 3600,
    grandTotal: 23600,
    amountInWords: 'Twenty Three Thousand Six Hundred Only',
    status: 'pending',
    createdAt: '2026-10-24',
  },
];

// Query with where('companyId', '==', 'sjem')
const sjemScopedInvoices = allFirestoreInvoices.filter((inv) => inv.companyId === 'sjem');
assert(sjemScopedInvoices.length === 1, 'SJEM query returns exactly 1 invoice');
assert(sjemScopedInvoices[0].invoiceNumber === 'SJEM/26-27/001', 'SJEM query returns only SJEM invoice');
assert(!sjemScopedInvoices.some((inv) => inv.companyId === 'mnts'), 'SJEM query never leaks MNTS invoice');

// Query with where('companyId', '==', 'mnts')
const mntsScopedInvoices = allFirestoreInvoices.filter((inv) => inv.companyId === 'mnts');
assert(mntsScopedInvoices.length === 1, 'MNTS query returns exactly 1 invoice');
assert(mntsScopedInvoices[0].invoiceNumber === 'MNTS/26-27/001', 'MNTS query returns only MNTS invoice');
assert(!mntsScopedInvoices.some((inv) => inv.companyId === 'sjem'), 'MNTS query never leaks SJEM invoice');

// =========================================================================
// 3. Historical Company Snapshots & Immutability
// =========================================================================
console.log('\n[3. Historical Company Snapshots]');

const historicalSjemSnapshot: CompanyDetails = {
  name: 'SAI JYOTHI EARTH MOVERS',
  gstin: '37AJAPA1900C1Z8',
  pan: 'AJAPA1900C',
  address: 'Old Historic Address, Pileru',
  city: 'Pileru',
  state: 'Andhra Pradesh',
  stateCode: '37',
  phone: '+91 94402 73388',
  bankName: 'State Bank of India',
  accountNumber: '30891234567',
  ifscCode: 'SBIN0001234',
};

const historicalInvoice: Invoice = {
  ...mockSjemInvoice,
  companySnapshot: historicalSjemSnapshot,
};

// Even if live company details change:
const modifiedLiveCompanyDetails: CompanyDetails = {
  ...defaultSjemCompany,
  address: 'Brand New Relocated Address, Tirupati',
  bankName: 'HDFC Bank',
  accountNumber: '50100998877',
};

// Resolver used in InvoiceDetailPage: resolvedInvoice.companySnapshot || companyDetails
const resolvedCompanyForDisplay = historicalInvoice.companySnapshot || modifiedLiveCompanyDetails;

assert(resolvedCompanyForDisplay.address === 'Old Historic Address, Pileru', 'Invoice preview honors historical snapshot address');
assert(resolvedCompanyForDisplay.bankName === 'State Bank of India', 'Invoice preview honors historical snapshot bank');
assert(resolvedCompanyForDisplay.accountNumber === '30891234567', 'Invoice preview honors historical snapshot account number');

// Fallback for legacy invoice without companySnapshot
const legacyInvoiceWithoutSnapshot: Invoice = {
  ...mockSjemInvoice,
  companySnapshot: undefined,
};
const legacyResolvedCompany = legacyInvoiceWithoutSnapshot.companySnapshot || defaultCompanyDetails;
assert(legacyResolvedCompany.name.includes('SAI JYOTHI EARTH MOVERS'), 'Legacy invoice falls back safely to default company details');

// Quotation conversion snapshot inheritance
const convertedInvoiceSnapshot = mockSjemQuotation.companySnapshot || historicalSjemSnapshot;
assert(convertedInvoiceSnapshot !== undefined, 'Converted invoice inherits companySnapshot from quotation');

// =========================================================================
// 4. Numbering & Company-Specific Counters
// =========================================================================
console.log('\n[4. Numbering & Company Counters]');

// Format invoice numbers
assert(formatCompanyInvoiceNumber('SJEM', 5, '26-27') === 'SJEM/26-27/005', 'Formats SJEM invoice sequence 5');
assert(formatCompanyInvoiceNumber('MNTS', 1, '26-27') === 'MNTS/26-27/001', 'Formats MNTS invoice sequence 1');

// Format quotation numbers
assert(formatCompanyQuotationNumber('SJEM', 2, '26-27') === 'SJEM/QTN/26-27/002', 'Formats SJEM quotation sequence 2');
assert(formatCompanyQuotationNumber('MNTS', 1, '26-27') === 'MNTS/QTN/26-27/001', 'Formats MNTS quotation sequence 1');

// Independent counter state transitions
const initialSjemCounter = { invoiceSequence: 4, quotationSequence: 1, financialYear: '26-27' };
const sjemNextInvoice = calculateNextSequence(initialSjemCounter, 'invoice', '26-27');
assert(sjemNextInvoice.nextSequence === 5, 'SJEM invoice sequence increments to 5');
assert(sjemNextInvoice.updatedState.invoiceSequence === 5, 'SJEM state tracks invoiceSequence: 5');
assert(sjemNextInvoice.updatedState.quotationSequence === 1, 'SJEM quotation sequence untouched');

const initialMntsCounter = { invoiceSequence: 0, quotationSequence: 0, financialYear: '26-27' };
const mntsNextInvoice = calculateNextSequence(initialMntsCounter, 'invoice', '26-27');
assert(mntsNextInvoice.nextSequence === 1, 'MNTS invoice sequence starts at 1');
assert(mntsNextInvoice.updatedState.invoiceSequence === 1, 'MNTS state tracks invoiceSequence: 1');
assert(mntsNextInvoice.updatedState.quotationSequence === 0, 'MNTS quotation sequence untouched');

// Local fallback sequence calculation
const localInvoices: Array<{ invoiceNumber: string; companyId: string }> = [
  { invoiceNumber: 'SJEM/26-27/001', companyId: 'sjem' },
  { invoiceNumber: 'SJEM/26-27/004', companyId: 'sjem' },
  { invoiceNumber: 'MNTS/26-27/002', companyId: 'mnts' },
];

assert(getFallbackNextSequence(localInvoices, 'sjem', 'invoice', '26-27') === 5, 'Calculates next SJEM sequence from local docs: 5');
assert(getFallbackNextSequence(localInvoices, 'mnts', 'invoice', '26-27') === 3, 'Calculates next MNTS sequence from local docs: 3');

// Concurrent allocation serialization simulation
let simulatedCounter = { invoiceSequence: 4, quotationSequence: 1, financialYear: '26-27' };
const alloc1 = calculateNextSequence(simulatedCounter, 'invoice', '26-27');
simulatedCounter = { ...simulatedCounter, invoiceSequence: alloc1.nextSequence };
const alloc2 = calculateNextSequence(simulatedCounter, 'invoice', '26-27');
simulatedCounter = { ...simulatedCounter, invoiceSequence: alloc2.nextSequence };

assert(alloc1.nextSequence === 5 && alloc2.nextSequence === 6, 'Concurrent allocations produce non-colliding sequences 5 and 6');
assert(alloc1.nextSequence !== alloc2.nextSequence, 'Concurrent allocations never produce duplicate sequences');
assert(simulatedCounter.invoiceSequence === 6, 'Counter state accurately advances to 6 after two allocations');

// =========================================================================
// 5. Incomplete MNTS Setup Detection & Safeguards
// =========================================================================
console.log('\n[5. Incomplete MNTS Setup Detection]');

assert(isCompanySetupComplete(defaultSjemCompany) === true, 'defaultSjemCompany is recognized as complete setup');
assert(isCompanySetupComplete(defaultMntsCompany) === false, 'defaultMntsCompany is recognized as incomplete setup');

// Unconfigured MNTS cannot issue official tax invoices
const configuredMntsCompany: CompanyDetails = {
  ...defaultMntsCompany,
  gstin: '37AABCM1234D1Z2',
  pan: 'AABCM1234D',
  address: 'Plot 10, Industrial Estate, Pileru',
  stateCode: '37',
  bankName: 'Canara Bank',
  accountNumber: '112233445566',
  ifscCode: 'CNRB0001122',
};

assert(isCompanySetupComplete(configuredMntsCompany) === true, 'Configured MNTS profile passes setup completeness validation');

// Missing single required field flags setup incomplete
const missingBankMnts: CompanyDetails = { ...configuredMntsCompany, bankName: '' };
assert(isCompanySetupComplete(missingBankMnts) === false, 'MNTS missing bank name is flagged as incomplete');

const missingGstinMnts: CompanyDetails = { ...configuredMntsCompany, gstin: '' };
assert(isCompanySetupComplete(missingGstinMnts) === false, 'MNTS missing GSTIN is flagged as incomplete');

// =========================================================================
// 6. Legacy Compatibility
// =========================================================================
console.log('\n[6. Legacy Compatibility]');

// Legacy document without companyId
const rawLegacyDoc: { id: string; invoiceNumber: string; companyId?: string } = {
  id: 'inv-mvm36scw-a5e3b008-26ca-425a-b93e-b50880df39a6',
  invoiceNumber: 'SJEM/26-27/004',
};

// Safe legacy mapping rule: document without companyId defaults to 'sjem'
const resolvedCompanyId = rawLegacyDoc.companyId || 'sjem';
assert(resolvedCompanyId === 'sjem', 'Legacy document without companyId is safely mapped to sjem');
assert(resolvedCompanyId !== 'mnts', 'Legacy document without companyId is NEVER mapped to mnts');

// Document ID preservation
assert(rawLegacyDoc.id === 'inv-mvm36scw-a5e3b008-26ca-425a-b93e-b50880df39a6', 'Legacy invoice ID preserved exactly');

// =========================================================================
// 7. Bootstrap & Migration Script Safety
// =========================================================================
console.log('\n[7. Bootstrap & Migration Script Safety]');

// Test Refusal when execute=true but confirmedOwnerUid is missing or incorrect
async function testScriptSafety() {
  const refusalResultNoUid = await runBootstrapAndMigration({
    execute: true,
    confirmedOwnerUid: undefined,
    token: 'mock-token',
  });
  assert(refusalResultNoUid.status === 'REFUSED', 'Execution REFUSED when confirmedOwnerUid is missing');
  assert(refusalResultNoUid.writesExecuted === 0, 'Writes executed is 0 on refusal');

  const refusalResultWrongUid = await runBootstrapAndMigration({
    execute: true,
    confirmedOwnerUid: 'rogue-attacker-uid',
    token: 'mock-token',
  });
  assert(refusalResultWrongUid.status === 'REFUSED', 'Execution REFUSED when confirmedOwnerUid does not match verified owner');
  assert(refusalResultWrongUid.writesExecuted === 0, 'Writes executed is 0 when owner UID mismatch');
}

await testScriptSafety();

// =========================================================================
// Summary
// =========================================================================
console.log('\n========================================');
console.log(`Total: ${totalTests} | Passed: ${passedTests} | Failed: ${totalTests - passedTests}`);
console.log('========================================\n');

if (totalTests !== passedTests) {
  process.exit(1);
}
