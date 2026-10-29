import { BankAccount, BankAccountSnapshot, CompanyDetails } from '../types';

/**
 * Masks an account number to show only the last 4 digits for secure dropdown displays.
 * E.g., "123456789012" -> "****9012"
 */
export function maskAccountNumber(accNum?: string | null): string {
  if (!accNum) return '';
  const trimmed = String(accNum).trim();
  if (trimmed.length === 0) return '';
  return '****' + trimmed.slice(-4);
}

/**
 * Retrieves the list of bank accounts configured for a company.
 * If companyDetails.bankAccounts is present and populated, returns it.
 * Otherwise, safely synthesizes a default legacy BankAccount from existing
 * single-account fields (bankName, accountNumber, ifscCode, branch, upiId).
 * This ensures 100% backward compatibility with existing company settings.
 */
export function getCompanyBankAccounts(
  details: Partial<CompanyDetails> | null | undefined
): BankAccount[] {
  if (!details) return [];

  if (Array.isArray(details.bankAccounts) && details.bankAccounts.length > 0) {
    return details.bankAccounts;
  }

  // Synthesize legacy fallback if primary bank fields exist
  if (details.bankName || details.accountNumber || details.ifscCode) {
    return [
      {
        id: 'legacy-primary',
        accountName: details.bankName ? `${details.bankName} Primary` : 'Primary Bank Account',
        bankName: details.bankName || '',
        accountHolderName: details.name || details.proprietor || '',
        accountNumber: details.accountNumber || '',
        ifscCode: details.ifscCode || '',
        branch: details.branch || '',
        upiId: details.upiId || '',
        isActive: true,
        isDefault: true,
      },
    ];
  }

  return [];
}

/**
 * Returns only active bank accounts for the given company.
 */
export function getActiveBankAccounts(
  details: Partial<CompanyDetails> | null | undefined
): BankAccount[] {
  return getCompanyBankAccounts(details).filter((acc) => acc.isActive !== false);
}

/**
 * Returns the default active bank account for the company.
 * Prefers an active account designated with isDefault === true,
 * falling back to the first active account.
 */
export function getDefaultBankAccount(
  details: Partial<CompanyDetails> | null | undefined
): BankAccount | undefined {
  const active = getActiveBankAccounts(details);
  return active.find((acc) => acc.isDefault) || active[0];
}

/**
 * Formats a bank account for dropdown option display with masked account number.
 * E.g. "HDFC Current Account — ending ****1234"
 */
export function formatBankAccountOption(account: BankAccount): string {
  const name = account.accountName || account.bankName || 'Bank Account';
  const masked = maskAccountNumber(account.accountNumber);
  const defaultSuffix = account.isDefault ? ' (Default)' : '';
  return masked ? `${name} — ending ${masked}${defaultSuffix}` : `${name}${defaultSuffix}`;
}

/**
 * Creates an immutable BankAccountSnapshot from a BankAccount for persisting on an invoice.
 */
export function createBankAccountSnapshot(
  account: Partial<BankAccount> | undefined | null,
  companyFallback?: Partial<CompanyDetails>
): BankAccountSnapshot | undefined {
  if (!account && !companyFallback?.bankName && !companyFallback?.accountNumber) {
    return undefined;
  }

  const bankName = account?.bankName || companyFallback?.bankName || '';
  const accountNumber = account?.accountNumber || companyFallback?.accountNumber || '';
  const ifscCode = account?.ifscCode || companyFallback?.ifscCode || '';
  const branch = account?.branch || companyFallback?.branch || '';
  const upiId = account?.upiId || companyFallback?.upiId || undefined;
  const accountHolderName =
    account?.accountHolderName ||
    companyFallback?.name ||
    companyFallback?.proprietor ||
    undefined;
  const accountName = account?.accountName || (bankName ? `${bankName} Account` : undefined);

  return {
    id: account?.id || undefined,
    accountName,
    bankName,
    accountHolderName,
    accountNumber,
    ifscCode,
    branch,
    upiId,
  };
}

/**
 * Validates a bank account form input before saving.
 * Checks required fields and prevents accidental duplicate account numbers within the company.
 */
export function validateBankAccountInput(
  account: Partial<BankAccount>,
  existingAccounts: BankAccount[],
  editingId?: string
): { isValid: boolean; error?: string } {
  if (account.accountName !== undefined && !account.accountName.trim()) {
    return { isValid: false, error: 'Please enter an account nickname or display name.' };
  }
  if (!account.bankName || !account.bankName.trim()) {
    return { isValid: false, error: 'Please enter the bank name.' };
  }
  if (!account.accountNumber || !account.accountNumber.trim()) {
    return { isValid: false, error: 'Please enter the account number.' };
  }
  if (!account.ifscCode || !account.ifscCode.trim()) {
    return { isValid: false, error: 'Please enter the IFSC code.' };
  }

  const normalizedIfsc = account.ifscCode.trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(normalizedIfsc)) {
    return { isValid: false, error: 'Invalid IFSC code format. Expected 11 characters (e.g. SBIN0004567).' };
  }

  // Duplicate account number check within this company
  const normalizedAcc = account.accountNumber.trim().replace(/\s+/g, '');
  const isDuplicate = existingAccounts.some(
    (existing) =>
      existing.id !== editingId &&
      existing.accountNumber.trim().replace(/\s+/g, '') === normalizedAcc
  );

  if (isDuplicate) {
    return {
      isValid: false,
      error: `An account with number ending ${maskAccountNumber(account.accountNumber)} already exists for this company.`,
    };
  }

  return { isValid: true };
}

/**
 * Resolves the initial default invoice terms for a company.
 * Prefers dedicated invoiceTerms, falling back to legacy termsAndConditions.
 */
export function resolveInvoiceTerms(details?: Partial<CompanyDetails> | null): string {
  if (!details) return '';
  return details.invoiceTerms?.trim() || details.termsAndConditions?.trim() || '';
}

/**
 * Resolves the initial default quotation terms for a company.
 * Prefers dedicated quotationTerms, falling back to legacy termsAndConditions.
 */
export function resolveQuotationTerms(details?: Partial<CompanyDetails> | null): string {
  if (!details) return '';
  return details.quotationTerms?.trim() || details.termsAndConditions?.trim() || '';
}
