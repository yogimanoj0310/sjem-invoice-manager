import { CompanyDetails } from '../types';

export type SupportedCompanyId = 'sjem' | 'mnts';

export interface SignatureMetadata {
  signatoryName: string;
  signatureUrl: string;
  companyShort: string;
  companyName: string;
  assetFilename: string;
}

export const DEFAULT_SIGNATURES: Record<SupportedCompanyId, SignatureMetadata> = {
  sjem: {
    signatoryName: 'Aruna',
    signatureUrl: '/assets/signatures/aruna-sign-cropped.png',
    companyShort: 'SJEM',
    companyName: 'SAI JYOTHI EARTH MOVERS',
    assetFilename: 'aruna-sign-cropped.png',
  },
  mnts: {
    signatoryName: 'M. Nagesh',
    signatureUrl: '/assets/signatures/nagesh-sign-cropped.png',
    companyShort: 'MNTS',
    companyName: 'M N TRADING AND SERVICES',
    assetFilename: 'nagesh-sign-cropped.png',
  },
};

/**
 * Accurately detects whether a given company profile or document belongs
 * to SJEM or MNTS based on companyId, document companyId, or company name.
 */
export function detectCompanyId(
  company?: (Partial<CompanyDetails> & { id?: string }) | null,
  docCompanyId?: string
): SupportedCompanyId {
  const normalizedDocId = (docCompanyId || '').trim().toLowerCase();
  if (normalizedDocId === 'mnts') return 'mnts';
  if (normalizedDocId === 'sjem') return 'sjem';

  const companyId = (company?.id || '').trim().toLowerCase();
  if (companyId === 'mnts') return 'mnts';
  if (companyId === 'sjem') return 'sjem';

  const name = (company?.name || '').trim().toUpperCase();
  if (name.includes('TRADING') || name.includes('M N TRADING') || name.includes('MNTS')) {
    return 'mnts';
  }

  return 'sjem';
}

export interface ResolvedSignature {
  companyId: SupportedCompanyId;
  signatoryName: string;
  signatureUrl: string | null;
  hasSignature: boolean;
  isDefault: boolean;
  assetFilename: string;
}

/**
 * Resolves the authorized signature and signatory name for a company or document,
 * enforcing company isolation, default fallback, and explicit removal handling.
 */
export function resolveCompanySignature(
  company?: (Partial<CompanyDetails> & { id?: string }) | null,
  docCompanyId?: string
): ResolvedSignature {
  const companyId = detectCompanyId(company, docCompanyId);
  const defaults = DEFAULT_SIGNATURES[companyId];

  // 1. Resolve Signatory Name
  let signatoryName = defaults.signatoryName;
  if (company?.authorizedSignatoryName && company.authorizedSignatoryName.trim()) {
    signatoryName = company.authorizedSignatoryName.trim();
  } else if (
    company?.proprietor &&
    company.proprietor.trim() &&
    company.proprietor.trim() !== 'M. S. Ramesh'
  ) {
    signatoryName = company.proprietor.trim();
  }

  // 2. Resolve Signature URL & Enablement
  let signatureUrl: string | null = null;
  let hasSignature = false;
  let isDefault = false;

  // Check explicit removal or disable
  const isExplicitlyDisabled =
    company?.signatureEnabled === false ||
    company?.signatureUrl === '' ||
    company?.signatureUrl === null;

  if (isExplicitlyDisabled) {
    signatureUrl = null;
    hasSignature = false;
    isDefault = false;
  } else if (typeof company?.signatureUrl === 'string' && company.signatureUrl.trim().length > 0) {
    const rawUrl = company.signatureUrl.trim();

    // Strict isolation guard: prevent SJEM asset on MNTS and vice versa
    if (companyId === 'mnts' && rawUrl.includes('aruna-sign')) {
      signatureUrl = defaults.signatureUrl;
      isDefault = true;
    } else if (companyId === 'sjem' && rawUrl.includes('nagesh-sign')) {
      signatureUrl = defaults.signatureUrl;
      isDefault = true;
    } else if (rawUrl === '/assets/signatures/nagesh-sign.png' || rawUrl === '/assets/signatures/nagesh-sign-cropped.png') {
      signatureUrl = defaults.signatureUrl;
      isDefault = true;
    } else if (rawUrl === '/assets/signatures/aruna-sign.jpg' || rawUrl === '/assets/signatures/aruna-sign-cropped.png') {
      signatureUrl = defaults.signatureUrl;
      isDefault = true;
    } else {
      signatureUrl = rawUrl;
      isDefault = rawUrl === defaults.signatureUrl;
    }
    hasSignature = true;
  } else {
    // Default signature applied
    signatureUrl = defaults.signatureUrl;
    hasSignature = true;
    isDefault = true;
  }

  return {
    companyId,
    signatoryName,
    signatureUrl,
    hasSignature,
    isDefault,
    assetFilename: defaults.assetFilename,
  };
}

