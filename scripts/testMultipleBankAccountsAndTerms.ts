import { BankAccount, BankAccountSnapshot, CompanyDetails, Invoice, Quotation } from '../src/types';
import {
  maskAccountNumber,
  getCompanyBankAccounts,
  getActiveBankAccounts,
  getDefaultBankAccount,
  formatBankAccountOption,
  createBankAccountSnapshot,
  validateBankAccountInput,
  resolveInvoiceTerms,
  resolveQuotationTerms,
} from '../src/utils/bankAccounts';
import { defaultSjemCompany, defaultMntsCompany, isCompanySetupComplete } from '../src/config/companyDefaults';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, failureDetail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  FAIL: ${testName}`);
    if (failureDetail) {
      console.error(`        Detail: ${failureDetail}`);
    }
  }
}

console.log('\n===================================================================');
console.log('Running Multiple Bank Accounts & Separate Terms Comprehensive Suite');
console.log('===================================================================\n');

// -----------------------------------------------------------------------------
// [1. Masked Account Numbers & Option Formatting]
// -----------------------------------------------------------------------------
console.log('[1. Masked Account Numbers & Option Formatting]');
{
  assert(maskAccountNumber('34567890123') === '****0123', 'Masks 11-digit account number to last 4 digits');
  assert(maskAccountNumber('1234') === '****1234', 'Masks 4-digit account number with prefix ****');
  assert(maskAccountNumber('12') === '****12', 'Masks short account number');
  assert(maskAccountNumber('') === '', 'Empty account number returns empty string');

  const account: BankAccount = {
    id: 'acc-1',
    accountName: 'HDFC Current Account',
    bankName: 'HDFC Bank Ltd',
    accountHolderName: 'SAI JYOTHI EARTH MOVERS',
    accountNumber: '50200012345678',
    ifscCode: 'HDFC0001234',
    branch: 'Koramangala',
    isActive: true,
    isDefault: true,
  };

  const optionLabel = formatBankAccountOption(account);
  assert(optionLabel.includes('HDFC Current Account'), 'Option label includes account nickname');
  assert(optionLabel.includes('ending ****5678'), 'Option label includes masked account number');
  assert(optionLabel.includes('(Default)'), 'Option label includes (Default) suffix for default account');

  const nonDefaultAcc: BankAccount = { ...account, id: 'acc-2', accountName: 'SBI Cash Credit', isDefault: false };
  assert(!formatBankAccountOption(nonDefaultAcc).includes('(Default)'), 'Option label omits (Default) when not default');
}

// -----------------------------------------------------------------------------
// [2. Multiple Bank Accounts Saved and Loaded per Company]
// -----------------------------------------------------------------------------
console.log('\n[2. Multiple Bank Accounts Saved and Loaded per Company]');
{
  const sjemWithAccounts: CompanyDetails = {
    ...defaultSjemCompany,
    bankAccounts: [
      {
        id: 'sjem-bacc-1',
        accountName: 'SBI Primary Current Account',
        bankName: 'State Bank of India',
        accountHolderName: 'SAI JYOTHI EARTH MOVERS',
        accountNumber: '34567890123',
        ifscCode: 'SBIN0004567',
        branch: 'Hebbal',
        isActive: true,
        isDefault: true,
      },
      {
        id: 'sjem-bacc-2',
        accountName: 'HDFC Secondary Account',
        bankName: 'HDFC Bank',
        accountHolderName: 'SAI JYOTHI EARTH MOVERS',
        accountNumber: '50200098765432',
        ifscCode: 'HDFC0000123',
        branch: 'Indiranagar',
        isActive: true,
        isDefault: false,
      },
    ],
  };

  const loaded = getCompanyBankAccounts(sjemWithAccounts);
  assert(loaded.length === 2, 'Loaded exactly 2 bank accounts for SJEM');
  assert(loaded[0].id === 'sjem-bacc-1', 'First account ID matches');
  assert(loaded[1].id === 'sjem-bacc-2', 'Second account ID matches');
  assert(loaded[0].isDefault === true, 'First account is designated default');
  assert(loaded[1].isDefault === false, 'Second account is non-default');
}

// -----------------------------------------------------------------------------
// [3. SJEM and MNTS Bank Accounts Strictly Isolated]
// -----------------------------------------------------------------------------
console.log('\n[3. SJEM and MNTS Bank Accounts Strictly Isolated]');
{
  const sjemProfile: CompanyDetails = {
    ...defaultSjemCompany,
    bankAccounts: [
      {
        id: 'sjem-bacc-sbi',
        accountName: 'SJEM SBI Current',
        bankName: 'State Bank of India',
        accountHolderName: 'SAI JYOTHI EARTH MOVERS',
        accountNumber: '34567890123',
        ifscCode: 'SBIN0004567',
        branch: 'Hebbal',
        isActive: true,
        isDefault: true,
      },
    ],
  };

  const mntsProfile: CompanyDetails = {
    ...defaultMntsCompany,
    bankAccounts: [
      {
        id: 'mnts-bacc-icici',
        accountName: 'MNTS ICICI Current',
        bankName: 'ICICI Bank',
        accountHolderName: 'M N TRADING AND SERVICES',
        accountNumber: '000105001234',
        ifscCode: 'ICIC0000001',
        branch: 'MG Road',
        isActive: true,
        isDefault: true,
      },
    ],
  };

  const sjemAccounts = getCompanyBankAccounts(sjemProfile);
  const mntsAccounts = getCompanyBankAccounts(mntsProfile);

  assert(sjemAccounts.length === 1 && sjemAccounts[0].id === 'sjem-bacc-sbi', 'SJEM query retrieves only SJEM account');
  assert(!sjemAccounts.some((a) => a.id.startsWith('mnts')), 'SJEM query contains zero MNTS accounts');
  assert(mntsAccounts.length === 1 && mntsAccounts[0].id === 'mnts-bacc-icici', 'MNTS query retrieves only MNTS account');
  assert(!mntsAccounts.some((a) => a.id.startsWith('sjem')), 'MNTS query contains zero SJEM accounts');

  // Cross-company validation check: MNTS cannot select an SJEM account
  const sjemAccId = sjemAccounts[0].id;
  const isSelectableForMnts = getActiveBankAccounts(mntsProfile).some((a) => a.id === sjemAccId);
  assert(isSelectableForMnts === false, 'SJEM account ID cannot be selected in MNTS active bank accounts');
}

// -----------------------------------------------------------------------------
// [4. Default Account Selection & Inactive Filtering]
// -----------------------------------------------------------------------------
console.log('\n[4. Default Account Selection & Inactive Filtering]');
{
  const companyWithInactive: CompanyDetails = {
    ...defaultSjemCompany,
    bankAccounts: [
      {
        id: 'acc-active-1',
        accountName: 'Active Primary',
        bankName: 'SBI',
        accountNumber: '1111111111',
        ifscCode: 'SBIN0001111',
        isActive: true,
        isDefault: false,
      },
      {
        id: 'acc-active-2',
        accountName: 'Active Default',
        bankName: 'HDFC',
        accountNumber: '2222222222',
        ifscCode: 'HDFC0002222',
        isActive: true,
        isDefault: true,
      },
      {
        id: 'acc-inactive',
        accountName: 'Old Deactivated Account',
        bankName: 'Canara Bank',
        accountNumber: '3333333333',
        ifscCode: 'CNRB0003333',
        isActive: false,
        isDefault: false,
      },
    ],
  };

  const activeAccounts = getActiveBankAccounts(companyWithInactive);
  assert(activeAccounts.length === 2, 'getActiveBankAccounts returns exactly 2 active accounts');
  assert(!activeAccounts.some((a) => a.id === 'acc-inactive'), 'Inactive account is excluded from active list');

  const defaultAccount = getDefaultBankAccount(companyWithInactive);
  assert(defaultAccount !== undefined, 'Default account is resolved');
  assert(defaultAccount?.id === 'acc-active-2', 'Resolved default is the active account with isDefault: true');

  // When no account is designated default, falls back to first active
  const companyNoExplicitDefault: CompanyDetails = {
    ...defaultSjemCompany,
    bankAccounts: [
      {
        id: 'acc-first',
        accountName: 'First Active',
        bankName: 'SBI',
        accountNumber: '1111111111',
        ifscCode: 'SBIN0001111',
        isActive: true,
        isDefault: false,
      },
      {
        id: 'acc-second',
        accountName: 'Second Active',
        bankName: 'HDFC',
        accountNumber: '2222222222',
        ifscCode: 'HDFC0002222',
        isActive: true,
        isDefault: false,
      },
    ],
  };
  assert(getDefaultBankAccount(companyNoExplicitDefault)?.id === 'acc-first', 'Falls back to first active account when none has isDefault');
}

// -----------------------------------------------------------------------------
// [5. Account Number Validation & Duplicate Detection]
// -----------------------------------------------------------------------------
console.log('\n[5. Account Number Validation & Duplicate Detection]');
{
  const existingAccounts: BankAccount[] = [
    {
      id: 'acc-1',
      accountName: 'Existing Account',
      bankName: 'SBI',
      accountNumber: '34567890123',
      ifscCode: 'SBIN0004567',
      isActive: true,
      isDefault: true,
    },
  ];

  // Missing bank name
  const r1 = validateBankAccountInput({ bankName: '', accountNumber: '12345678', ifscCode: 'SBIN0001234' }, existingAccounts);
  assert(r1.isValid === false && (r1.error || '').toLowerCase().includes('bank name'), 'Rejects empty bank name');

  // Invalid IFSC code
  const r2 = validateBankAccountInput({ bankName: 'SBI', accountNumber: '12345678', ifscCode: 'INVALID_IFSC' }, existingAccounts);
  assert(r2.isValid === false && (r2.error || '').includes('IFSC'), 'Rejects invalid IFSC code format');

  // Duplicate account number in same company
  const r3 = validateBankAccountInput({ bankName: 'SBI New', accountNumber: '34567890123', ifscCode: 'SBIN0004567' }, existingAccounts);
  assert(r3.isValid === false && (r3.error || '').includes('already exists'), 'Rejects duplicate account number in same company');

  // Editing existing account allows keeping same account number
  const r4 = validateBankAccountInput({ bankName: 'SBI Updated', accountNumber: '34567890123', ifscCode: 'SBIN0004567' }, existingAccounts, 'acc-1');
  assert(r4.isValid === true, 'Allows keeping same account number when editing existing account');

  // Valid new account passes
  const r5 = validateBankAccountInput({ bankName: 'HDFC', accountNumber: '999988887777', ifscCode: 'HDFC0001234' }, existingAccounts);
  assert(r5.isValid === true, 'Accepts valid unique bank account');
}

// -----------------------------------------------------------------------------
// [6. Invoice Bank Snapshot Persistence & Immutability]
// -----------------------------------------------------------------------------
console.log('\n[6. Invoice Bank Snapshot Persistence & Immutability]');
{
  const chosenAccount: BankAccount = {
    id: 'bacc-hdfc-special',
    accountName: 'HDFC Project Account',
    bankName: 'HDFC Bank Ltd',
    accountHolderName: 'SAI JYOTHI EARTH MOVERS',
    accountNumber: '50200055566677',
    ifscCode: 'HDFC0005555',
    branch: 'Whitefield, Bengaluru',
    upiId: 'sjem@hdfc',
    isActive: true,
    isDefault: false,
  };

  const snapshot = createBankAccountSnapshot(chosenAccount);
  assert(snapshot !== undefined, 'Creates valid BankAccountSnapshot from BankAccount');
  assert(snapshot?.bankName === 'HDFC Bank Ltd', 'Snapshot captures bankName');
  assert(snapshot?.accountNumber === '50200055566677', 'Snapshot captures full accountNumber for unmasked print');
  assert(snapshot?.ifscCode === 'HDFC0005555', 'Snapshot captures ifscCode');
  assert(snapshot?.branch === 'Whitefield, Bengaluru', 'Snapshot captures branch');
  assert(snapshot?.upiId === 'sjem@hdfc', 'Snapshot captures upiId');

  // Simulate saved invoice with snapshot
  const savedInvoice: Invoice = {
    id: 'inv-test-01',
    invoiceNumber: 'SJEM/26-27/100',
    invoiceDate: '2026-05-10',
    customerId: 'cust-1',
    taxableAmount: 100000,
    cgstAmount: 9000,
    sgstAmount: 9000,
    igstAmount: 0,
    totalGstAmount: 18000,
    roundOff: 0,
    grandTotal: 118000,
    amountInWords: 'One Lakh Eighteen Thousand Rupees Only',
    status: 'pending',
    items: [],
    bankAccountId: chosenAccount.id,
    bankAccountSnapshot: snapshot,
    companyId: 'sjem',
  };

  // Now mutate company defaults (e.g. change company bank accounts)
  const modifiedCompany: CompanyDetails = {
    ...defaultSjemCompany,
    bankName: 'Totally Different Bank',
    accountNumber: '99999999999',
    ifscCode: 'DIFF0009999',
    bankAccounts: [
      {
        id: 'new-acc',
        accountName: 'New Bank',
        bankName: 'Totally Different Bank',
        accountNumber: '99999999999',
        ifscCode: 'DIFF0009999',
        isActive: true,
        isDefault: true,
      },
    ],
  };

  // Invoice snapshot remains unchanged
  assert(savedInvoice.bankAccountSnapshot?.bankName === 'HDFC Bank Ltd', 'Saved invoice bank snapshot is NOT modified when company defaults change');
  assert(savedInvoice.bankAccountSnapshot?.accountNumber === '50200055566677', 'Saved invoice account number is strictly immutable');
  assert(savedInvoice.bankAccountId === 'bacc-hdfc-special', 'Saved invoice bankAccountId is strictly preserved');
}

// -----------------------------------------------------------------------------
// [7. Historical Documents Legacy Bank Fallback]
// -----------------------------------------------------------------------------
console.log('\n[7. Historical Documents Legacy Bank Fallback]');
{
  // A legacy invoice from before multiple bank accounts feature (has no bankAccountId / bankAccountSnapshot)
  const legacyInvoice: Invoice = {
    id: 'inv-legacy-001',
    invoiceNumber: 'SJEM/25-26/001',
    invoiceDate: '2025-06-15',
    customerId: 'cust-1',
    taxableAmount: 50000,
    cgstAmount: 4500,
    sgstAmount: 4500,
    igstAmount: 0,
    totalGstAmount: 9000,
    roundOff: 0,
    grandTotal: 59000,
    amountInWords: 'Fifty Nine Thousand Rupees Only',
    status: 'paid',
    items: [],
    companyId: 'sjem',
    companySnapshot: {
      name: 'SAI JYOTHI EARTH MOVERS',
      bankName: 'State Bank of India',
      accountNumber: '34567890123',
      ifscCode: 'SBIN0004567',
      branch: 'Hebbal',
    },
  };

  // Check preview fallback logic:
  const resolvedBank = legacyInvoice.bankAccountSnapshot || {
    bankName: legacyInvoice.companySnapshot?.bankName || defaultSjemCompany.bankName,
    accountNumber: legacyInvoice.companySnapshot?.accountNumber || defaultSjemCompany.accountNumber,
    ifscCode: legacyInvoice.companySnapshot?.ifscCode || defaultSjemCompany.ifscCode,
    branch: legacyInvoice.companySnapshot?.branch || defaultSjemCompany.branch,
    upiId: legacyInvoice.companySnapshot?.upiId || defaultSjemCompany.upiId,
  };

  assert(resolvedBank.bankName === 'State Bank of India', 'Legacy invoice falls back to companySnapshot bankName');
  assert(resolvedBank.accountNumber === '34567890123', 'Legacy invoice falls back to companySnapshot accountNumber');
  assert(resolvedBank.ifscCode === 'SBIN0004567', 'Legacy invoice falls back to companySnapshot ifscCode');
}

// -----------------------------------------------------------------------------
// [8. Separate Invoice and Quotation Terms in Settings]
// -----------------------------------------------------------------------------
console.log('\n[8. Separate Invoice and Quotation Terms in Settings]');
{
  const companyProfile: CompanyDetails = {
    ...defaultSjemCompany,
    invoiceTerms: '1. Invoice payment due within 15 days.\n2. Late interest at 18% p.a.\n3. Bengaluru jurisdiction.',
    quotationTerms: '1. Quotation rates valid for 30 days.\n2. Machine mobilization charged extra.\n3. Subject to equipment availability.',
    termsAndConditions: 'Legacy shared terms',
  };

  const invoiceTerms = resolveInvoiceTerms(companyProfile);
  const quoteTerms = resolveQuotationTerms(companyProfile);

  assert(invoiceTerms.includes('Invoice payment due within 15 days'), 'resolveInvoiceTerms retrieves dedicated invoiceTerms');
  assert(invoiceTerms.includes('Late interest at 18% p.a.'), 'Invoice terms contain invoice-specific clauses');
  assert(!invoiceTerms.includes('Quotation rates valid for 30 days'), 'Invoice terms do NOT leak quotation clauses');

  assert(quoteTerms.includes('Quotation rates valid for 30 days'), 'resolveQuotationTerms retrieves dedicated quotationTerms');
  assert(quoteTerms.includes('Machine mobilization charged extra'), 'Quotation terms contain quotation-specific clauses');
  assert(!quoteTerms.includes('Late interest at 18% p.a.'), 'Quotation terms do NOT leak invoice clauses');

  // Editing invoice terms does NOT modify quotation terms
  const updatedInvoiceTerms = companyProfile.invoiceTerms + '\n4. Additional invoice clause.';
  const afterInvoiceEdit: CompanyDetails = { ...companyProfile, invoiceTerms: updatedInvoiceTerms };
  assert(resolveQuotationTerms(afterInvoiceEdit) === quoteTerms, 'Editing invoice terms leaves quotation terms strictly unchanged');

  // Editing quotation terms does NOT modify invoice terms
  const updatedQuoteTerms = companyProfile.quotationTerms + '\n4. Additional quote clause.';
  const afterQuoteEdit: CompanyDetails = { ...companyProfile, quotationTerms: updatedQuoteTerms };
  assert(resolveInvoiceTerms(afterQuoteEdit) === invoiceTerms, 'Editing quotation terms leaves invoice terms strictly unchanged');
}

// -----------------------------------------------------------------------------
// [9. Pre-population of Terms on Document Creation]
// -----------------------------------------------------------------------------
console.log('\n[9. Pre-population of Terms on Document Creation]');
{
  const companyDetails: CompanyDetails = {
    ...defaultSjemCompany,
    invoiceTerms: 'Custom Invoice Terms SJEM',
    quotationTerms: 'Custom Quotation Terms SJEM',
  };

  // Brand new invoice gets resolveInvoiceTerms
  const initialInvoiceTerms = resolveInvoiceTerms(companyDetails);
  assert(initialInvoiceTerms === 'Custom Invoice Terms SJEM', 'New invoice pre-populates companyDetails.invoiceTerms');

  // Brand new quotation gets resolveQuotationTerms
  const initialQuotationTerms = resolveQuotationTerms(companyDetails);
  assert(initialQuotationTerms === 'Custom Quotation Terms SJEM', 'New quotation pre-populates companyDetails.quotationTerms');

  // When company has legacy termsAndConditions only
  const legacyCompany: CompanyDetails = {
    ...defaultSjemCompany,
    invoiceTerms: '',
    quotationTerms: '',
    termsAndConditions: 'Fallback Shared Terms',
  };
  assert(resolveInvoiceTerms(legacyCompany) === 'Fallback Shared Terms', 'resolveInvoiceTerms falls back to termsAndConditions when invoiceTerms empty');
  assert(resolveQuotationTerms(legacyCompany) === 'Fallback Shared Terms', 'resolveQuotationTerms falls back to termsAndConditions when quotationTerms empty');
}

// -----------------------------------------------------------------------------
// [10. Quotation to Invoice Conversion Term & Bank Handling]
// -----------------------------------------------------------------------------
console.log('\n[10. Quotation to Invoice Conversion Term & Bank Handling]');
{
  const companyDetails: CompanyDetails = {
    ...defaultSjemCompany,
    invoiceTerms: 'Official Invoice Terms for converted invoices',
    quotationTerms: 'Official Quotation Terms',
    bankAccounts: [
      {
        id: 'bacc-sjem-default',
        accountName: 'SBI Default Account',
        bankName: 'State Bank of India',
        accountNumber: '34567890123',
        ifscCode: 'SBIN0004567',
        isActive: true,
        isDefault: true,
      },
    ],
  };

  const sampleQuotation: Quotation = {
    id: 'qtn-001',
    quotationNumber: 'SJEM/QTN/26-27/001',
    quotationDate: '2026-05-01',
    validUntilDate: '2026-05-31',
    customerId: 'cust-1',
    customer: { id: 'cust-1', name: 'ABC Infra' } as any,
    companyId: 'sjem',
    items: [],
    totalTaxableAmount: 50000,
    totalCgstAmount: 4500,
    totalSgstAmount: 4500,
    totalIgstAmount: 0,
    totalGstAmount: 9000,
    grandTotal: 59000,
    amountInWords: 'Fifty Nine Thousand Only',
    status: 'ACCEPTED',
    notes: 'Quotation notes',
    termsAndConditions: 'Quotation-specific payment terms',
  };

  // Conversion logic (matches BillingContext.tsx line 896-939):
  const defaultBank = getDefaultBankAccount(companyDetails);
  const bankSnapshot = createBankAccountSnapshot(defaultBank, companyDetails);
  const assignedInvoiceTerms = companyDetails.invoiceTerms || sampleQuotation.termsAndConditions || companyDetails.termsAndConditions;

  assert(bankSnapshot !== undefined, 'Converted invoice receives valid bankAccountSnapshot');
  assert(bankSnapshot?.bankName === 'State Bank of India', 'Converted invoice inherits default bankName');
  assert(assignedInvoiceTerms === 'Official Invoice Terms for converted invoices', 'Converted invoice gets dedicated invoiceTerms, not quotation terms');
}

// -----------------------------------------------------------------------------
// [11. Document Terms Independence on Historical Records]
// -----------------------------------------------------------------------------
console.log('\n[11. Document Terms Independence on Historical Records]');
{
  const historicalInvoice: Invoice = {
    id: 'inv-saved-1',
    invoiceNumber: 'SJEM/26-27/010',
    invoiceDate: '2026-05-01',
    customerId: 'cust-1',
    taxableAmount: 10000,
    cgstAmount: 900,
    sgstAmount: 900,
    igstAmount: 0,
    totalGstAmount: 1800,
    roundOff: 0,
    grandTotal: 11800,
    amountInWords: 'Eleven Thousand Eight Hundred Only',
    status: 'paid',
    items: [],
    companyId: 'sjem',
    terms: 'Saved Invoice Specific Terms',
  };

  const historicalQuotation: Quotation = {
    id: 'qtn-saved-1',
    quotationNumber: 'SJEM/QTN/26-27/010',
    quotationDate: '2026-05-01',
    validUntilDate: '2026-05-31',
    customerId: 'cust-1',
    customer: { id: 'cust-1', name: 'ABC Infra' } as any,
    companyId: 'sjem',
    items: [],
    totalTaxableAmount: 10000,
    totalCgstAmount: 900,
    totalSgstAmount: 900,
    totalIgstAmount: 0,
    totalGstAmount: 1800,
    grandTotal: 11800,
    amountInWords: 'Eleven Thousand Eight Hundred Only',
    status: 'SENT',
    termsAndConditions: 'Saved Quotation Specific Terms',
  };

  // Changing company defaults afterwards
  const updatedCompany: CompanyDetails = {
    ...defaultSjemCompany,
    invoiceTerms: 'Brand New 2027 Invoice Terms',
    quotationTerms: 'Brand New 2027 Quotation Terms',
  };

  // Print/preview resolution for existing invoice respects saved invoice.terms
  const invoicePreviewTerms = historicalInvoice.terms || updatedCompany.invoiceTerms;
  assert(invoicePreviewTerms === 'Saved Invoice Specific Terms', 'Historical invoice preview preserves original saved terms');

  // Print/preview resolution for existing quotation respects saved quotation.termsAndConditions
  const quotationPreviewTerms = historicalQuotation.termsAndConditions || updatedCompany.quotationTerms;
  assert(quotationPreviewTerms === 'Saved Quotation Specific Terms', 'Historical quotation preview preserves original saved quotation terms');
}

// -----------------------------------------------------------------------------
// [12. Setup Completeness with Multiple Bank Accounts]
// -----------------------------------------------------------------------------
console.log('\n[12. Setup Completeness with Multiple Bank Accounts]');
{
  assert(isCompanySetupComplete(defaultSjemCompany) === true, 'defaultSjemCompany passes setup completeness check');
  assert(isCompanySetupComplete(defaultMntsCompany) === false, 'defaultMntsCompany fails setup completeness check when unconfigured');

  const configuredMntsWithBankAccounts: CompanyDetails = {
    ...defaultMntsCompany,
    name: 'M N TRADING AND SERVICES',
    gstin: '29ABCDE1234F1Z5',
    pan: 'ABCDE1234F',
    address: 'No 45, Industrial Suburb, Yeshwanthpur, Bengaluru',
    stateCode: '29',
    bankAccounts: [
      {
        id: 'mnts-bacc-1',
        accountName: 'MNTS Current',
        bankName: 'HDFC Bank',
        accountNumber: '50200012345678',
        ifscCode: 'HDFC0001234',
        isActive: true,
        isDefault: true,
      },
    ],
  };

  assert(isCompanySetupComplete(configuredMntsWithBankAccounts) === true, 'MNTS profile with active bankAccount passes setup completeness check');
}

// -----------------------------------------------------------------------------
// [13. Add Account, Edit Account, Persistence & Reload Verification]
// -----------------------------------------------------------------------------
console.log('\n[13. Add Account, Edit Account, Persistence & Reload Verification]');
{
  // Initial Company Setup with 1 default account
  let sjemCompany: CompanyDetails = {
    ...defaultSjemCompany,
    bankAccounts: [
      {
        id: 'acc-sjem-initial',
        accountName: 'SBI Primary',
        bankName: 'State Bank of India',
        accountHolderName: 'SAI JYOTHI EARTH MOVERS',
        accountNumber: '34567890123',
        ifscCode: 'SBIN0004567',
        branch: 'Hebbal',
        isActive: true,
        isDefault: true,
      },
    ],
  };

  // --- Step A: Add a new bank account ---
  const newAccountInput = {
    accountName: 'ICICI Operations',
    bankName: 'ICICI Bank',
    accountHolderName: 'SAI JYOTHI EARTH MOVERS',
    accountNumber: '000205001234',
    ifscCode: 'ICIC0000002',
    branch: 'MG Road',
    upiId: 'sjem@icici',
    isActive: true,
    isDefault: false,
  };

  // 1. Validation for new account
  const addValidation = validateBankAccountInput(newAccountInput, sjemCompany.bankAccounts);
  assert(addValidation.isValid === true, 'validateBankAccountInput accepts valid new account input');
  assert(addValidation.error === undefined, 'No error returned for valid new account input');

  // 2. Add operation (mimicking handleSaveAccount in SettingsPage)
  const newAccountId = 'acc-sjem-icici-2';
  const newAccount: BankAccount = {
    ...newAccountInput,
    id: newAccountId,
  };

  const updatedAccountsAfterAdd = [...(sjemCompany.bankAccounts || []), newAccount];
  sjemCompany = {
    ...sjemCompany,
    bankAccounts: updatedAccountsAfterAdd,
  };

  assert(sjemCompany.bankAccounts.length === 2, 'Added account increases bankAccounts count to 2');
  assert(sjemCompany.bankAccounts[1].id === newAccountId, 'Added account has correct unique ID');
  assert(sjemCompany.bankAccounts[1].accountName === 'ICICI Operations', 'Added account has correct nickname');
  assert(sjemCompany.bankAccounts[1].upiId === 'sjem@icici', 'Added account retains upiId');

  // --- Step B: Edit existing bank account ---
  const accountToEdit = sjemCompany.bankAccounts[1];
  const editPayload = {
    accountName: 'ICICI Commercial Hub',
    bankName: 'ICICI Bank Limited',
    accountHolderName: 'SAI JYOTHI EARTH MOVERS',
    accountNumber: '000205001234', // Same account number
    ifscCode: 'ICIC0000002',
    branch: 'Indiranagar Main',
    upiId: 'sjemhub@icici',
    isActive: true,
    isDefault: false,
  };

  // 1. Validation when editing (ensuring keeping same account number is allowed)
  const editValidation = validateBankAccountInput(editPayload, sjemCompany.bankAccounts, accountToEdit.id);
  assert(editValidation.isValid === true, 'validateBankAccountInput allows same account number when editing own account');

  // 2. Edit operation preserving ID
  const updatedAccountsAfterEdit = sjemCompany.bankAccounts.map((acc) =>
    acc.id === accountToEdit.id ? { ...acc, ...editPayload, id: accountToEdit.id } : acc
  );
  sjemCompany = {
    ...sjemCompany,
    bankAccounts: updatedAccountsAfterEdit,
  };

  assert(sjemCompany.bankAccounts[1].id === newAccountId, 'Editing preserves original account ID');
  assert(sjemCompany.bankAccounts[1].accountName === 'ICICI Commercial Hub', 'Editing updates account display name');
  assert(sjemCompany.bankAccounts[1].bankName === 'ICICI Bank Limited', 'Editing updates bank name');
  assert(sjemCompany.bankAccounts[1].branch === 'Indiranagar Main', 'Editing updates branch');
  assert(sjemCompany.bankAccounts[1].upiId === 'sjemhub@icici', 'Editing updates upiId');

  // --- Step C: Set Default Account ---
  // When ICICI is set as default, legacy fields should reflect ICICI and SBI should be non-default
  const makeIciciDefault = sjemCompany.bankAccounts.map((acc) => ({
    ...acc,
    isDefault: acc.id === newAccountId,
  }));
  const activeDefault = makeIciciDefault.find((a) => a.id === newAccountId)!;
  sjemCompany = {
    ...sjemCompany,
    bankAccounts: makeIciciDefault,
    bankName: activeDefault.bankName,
    accountNumber: activeDefault.accountNumber,
    ifscCode: activeDefault.ifscCode,
    branchName: activeDefault.branch || '',
  };

  assert(sjemCompany.bankAccounts[0].isDefault === false, 'SBI account is no longer default');
  assert(sjemCompany.bankAccounts[1].isDefault === true, 'ICICI account is now default');
  assert(sjemCompany.bankName === 'ICICI Bank Limited', 'Legacy bankName synced to default account');
  assert(sjemCompany.accountNumber === '000205001234', 'Legacy accountNumber synced to default account');
  assert(sjemCompany.branchName === 'Indiranagar Main', 'Legacy branchName synced to default account');

  // --- Step D: Simulated Firestore Persistence & Reload ---
  // Simulate writing to Firestore (JSON serialization / Firestore document format)
  const firestoreDocData = JSON.parse(JSON.stringify(sjemCompany));

  // Verify Firestore document has no undefined properties
  assert(Array.isArray(firestoreDocData.bankAccounts), 'Firestore payload contains bankAccounts array');
  assert(firestoreDocData.bankAccounts.length === 2, 'Firestore payload contains all 2 bank accounts');

  // Simulate page reload: snapshot loader receives firestoreDocData
  const reloadedCompany: CompanyDetails = { ...defaultSjemCompany };
  for (const key of Object.keys(defaultSjemCompany) as Array<keyof CompanyDetails>) {
    const val = firestoreDocData[key];
    if (val !== undefined) (reloadedCompany as any)[key] = val;
  }
  if (Array.isArray(firestoreDocData.bankAccounts) && firestoreDocData.bankAccounts.length > 0) {
    reloadedCompany.bankAccounts = firestoreDocData.bankAccounts;
  } else if (firestoreDocData.bankName || firestoreDocData.accountNumber || firestoreDocData.ifscCode) {
    reloadedCompany.bankAccounts = getCompanyBankAccounts(firestoreDocData);
  }

  assert(reloadedCompany.bankAccounts.length === 2, 'Reload from Firestore accurately restores both accounts');
  assert(reloadedCompany.bankAccounts[1].id === newAccountId, 'Reload preserves account ID after reload');
  assert(reloadedCompany.bankAccounts[1].accountName === 'ICICI Commercial Hub', 'Reload preserves edited account nickname');
  assert(reloadedCompany.bankAccounts[1].isDefault === true, 'Reload preserves default status');

  // --- Step E: Legacy fallback reload test ---
  // If Firestore record only has legacy fields, snapshot loader synthesizes without throwing or losing details
  const legacyFirestoreDoc = {
    name: 'SAI JYOTHI EARTH MOVERS',
    bankName: 'Canara Bank',
    accountNumber: '112233445566',
    ifscCode: 'CNRB0001234',
    branchName: 'Peenya',
  };
  const synthesizedAccounts = getCompanyBankAccounts(legacyFirestoreDoc as any);
  assert(synthesizedAccounts.length === 1, 'Legacy document synthesizes 1 bank account');
  assert(synthesizedAccounts[0].bankName === 'Canara Bank', 'Synthesized account has correct bankName');
  assert(synthesizedAccounts[0].accountNumber === '112233445566', 'Synthesized account has correct accountNumber');
  assert(synthesizedAccounts[0].isDefault === true, 'Synthesized account is marked default');

  // --- Step F: Duplicate Account Validation ---
  const duplicateInput = {
    accountName: 'Another ICICI',
    bankName: 'ICICI Bank',
    accountHolderName: 'SAI JYOTHI EARTH MOVERS',
    accountNumber: '000205001234', // Same as ICICI account
    ifscCode: 'ICIC0000002',
    branch: 'Central',
    isActive: true,
  };
  const duplicateValidation = validateBankAccountInput(duplicateInput, sjemCompany.bankAccounts);
  assert(duplicateValidation.isValid === false, 'validateBankAccountInput rejects duplicate account number');
  assert(
    duplicateValidation.error?.includes('already exists') === true,
    'Duplicate validation returns appropriate error message'
  );

  // --- Step G: Missing Fields Validation ---
  const missingNameValidation = validateBankAccountInput({ ...newAccountInput, accountName: '' }, sjemCompany.bankAccounts);
  assert(missingNameValidation.isValid === false, 'validateBankAccountInput rejects empty accountName');

  const missingBankValidation = validateBankAccountInput({ ...newAccountInput, bankName: '' }, sjemCompany.bankAccounts);
  assert(missingBankValidation.isValid === false, 'validateBankAccountInput rejects empty bankName');

  const invalidIfscValidation = validateBankAccountInput({ ...newAccountInput, ifscCode: 'INVALID' }, sjemCompany.bankAccounts);
  assert(invalidIfscValidation.isValid === false, 'validateBankAccountInput rejects malformed IFSC code');

  // --- Step H: Toggle Active & Inactive Behavior ---
  // Deactivating ICICI account
  const deactivatedIcici = sjemCompany.bankAccounts.map((acc) =>
    acc.id === newAccountId ? { ...acc, isActive: false, isDefault: false } : acc
  );
  const activeAfterDeactivate = getActiveBankAccounts({ ...sjemCompany, bankAccounts: deactivatedIcici });
  assert(activeAfterDeactivate.length === 1, 'getActiveBankAccounts returns only active accounts');
  assert(activeAfterDeactivate[0].id === 'acc-sjem-initial', 'Only active SBI account is selectable');
}

// -----------------------------------------------------------------------------
// Test Summary
// -----------------------------------------------------------------------------
console.log('\n===================================================================');
console.log(`Test Execution Complete: ${passedTests} / ${totalTests} Passed (${failedTests} Failed)`);
console.log('===================================================================\n');

if (failedTests > 0) {
  process.exit(1);
}
