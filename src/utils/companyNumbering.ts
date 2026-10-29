import { CompanyCounter } from '../types';
import { getFinancialYearString } from './invoiceNumber';

export interface CompanyCounterState {
  invoiceSequence: number;
  quotationSequence: number;
  financialYear: string;
}

/**
 * Resolves a financial year string ('YY-YY') from either an explicit FY code,
 * an issue Date object, an issue date string (e.g. 'YYYY-MM-DD'), or system clock.
 */
export function resolveFinancialYear(financialYearOrDate?: string | Date): string {
  if (!financialYearOrDate) return getFinancialYearString();
  if (typeof financialYearOrDate === 'string' && /^\d{2}-\d{2}$/.test(financialYearOrDate.trim())) {
    return financialYearOrDate.trim();
  }
  return getFinancialYearString(financialYearOrDate);
}

/**
 * Returns the canonical Firestore document path for a company's financial year counter.
 * Kept scoped under companies/{companyId}/counters/{financialYear}
 */
export function getCompanyCounterDocPath(companyId: string, financialYearOrDate: string | Date = getFinancialYearString()): string {
  const safeCompany = (companyId || 'sjem').toLowerCase().trim();
  const safeFy = resolveFinancialYear(financialYearOrDate);
  return `companies/${safeCompany}/counters/${safeFy}`;
}

/**
 * Formats a sequential invoice number for a specific company prefix and financial year.
 * e.g. prefix: 'SJEM', seq: 5, fy: '26-27' => 'SJEM/26-27/005'
 * e.g. prefix: 'MNTS', seq: 1, fy: '26-27' => 'MNTS/26-27/001'
 * e.g. prefix: 'SJEM', seq: 1, date: '2027-04-01' => 'SJEM/27-28/001'
 */
export function formatCompanyInvoiceNumber(
  prefix: string,
  sequence: number,
  financialYearOrDate: string | Date = getFinancialYearString()
): string {
  const safePrefix = (prefix || 'SJEM').toUpperCase().trim();
  const fy = resolveFinancialYear(financialYearOrDate);
  const padSeq = String(Math.max(1, sequence)).padStart(3, '0');
  return `${safePrefix}/${fy}/${padSeq}`;
}

/**
 * Formats a sequential quotation number for a specific company prefix and financial year.
 * e.g. prefix: 'SJEM', seq: 2, fy: '26-27' => 'SJEM/QTN/26-27/002'
 * e.g. prefix: 'MNTS', seq: 1, fy: '26-27' => 'MNTS/QTN/26-27/001'
 * e.g. prefix: 'MNTS', seq: 1, date: '2027-04-01' => 'MNTS/QTN/27-28/001'
 */
export function formatCompanyQuotationNumber(
  prefix: string,
  sequence: number,
  financialYearOrDate: string | Date = getFinancialYearString()
): string {
  const safePrefix = (prefix || 'SJEM').toUpperCase().trim();
  const fy = resolveFinancialYear(financialYearOrDate);
  const padSeq = String(Math.max(1, sequence)).padStart(3, '0');
  return `${safePrefix}/QTN/${fy}/${padSeq}`;
}

/**
 * Pure state transition for company sequence counters.
 * Computes next sequence and updated counter state without side effects.
 */
export function calculateNextSequence(
  currentCounter: Partial<CompanyCounterState> | null | undefined,
  docType: 'invoice' | 'quotation',
  financialYearOrDate: string | Date = getFinancialYearString()
): { nextSequence: number; updatedState: CompanyCounterState } {
  const financialYear = resolveFinancialYear(financialYearOrDate);
  const currentInvoiceSeq = typeof currentCounter?.invoiceSequence === 'number' && Number.isFinite(currentCounter.invoiceSequence)
    ? Math.max(0, currentCounter.invoiceSequence)
    : 0;

  const currentQuotationSeq = typeof currentCounter?.quotationSequence === 'number' && Number.isFinite(currentCounter.quotationSequence)
    ? Math.max(0, currentCounter.quotationSequence)
    : 0;

  if (docType === 'invoice') {
    const nextSequence = currentInvoiceSeq + 1;
    return {
      nextSequence,
      updatedState: {
        financialYear,
        invoiceSequence: nextSequence,
        quotationSequence: currentQuotationSeq,
      },
    };
  }

  const nextSequence = currentQuotationSeq + 1;
  return {
    nextSequence,
    updatedState: {
      financialYear,
      invoiceSequence: currentInvoiceSeq,
      quotationSequence: nextSequence,
    },
  };
}

/**
 * Parses an existing document number to extract its prefix, financial year, and sequence.
 * Supports both standard invoice and quotation formats.
 */
export function parseDocumentNumber(documentNumber: string): {
  prefix: string;
  docType: 'invoice' | 'quotation';
  financialYear: string;
  sequence: number;
} | null {
  if (!documentNumber || typeof documentNumber !== 'string') return null;
  const trimmed = documentNumber.trim();

  // Quotation pattern: PREFIX/QTN/YY-YY/SEQ (e.g. SJEM/QTN/26-27/001)
  const qtnMatch = /^([A-Za-z0-9_-]+)\/QTN\/(\d{2}-\d{2})\/(\d+)$/i.exec(trimmed);
  if (qtnMatch) {
    return {
      prefix: qtnMatch[1].toUpperCase(),
      docType: 'quotation',
      financialYear: qtnMatch[2],
      sequence: parseInt(qtnMatch[3], 10),
    };
  }

  // Invoice pattern: PREFIX/YY-YY/SEQ (e.g. SJEM/26-27/004)
  const invMatch = /^([A-Za-z0-9_-]+)\/(\d{2}-\d{2})\/(\d+)$/i.exec(trimmed);
  if (invMatch) {
    return {
      prefix: invMatch[1].toUpperCase(),
      docType: 'invoice',
      financialYear: invMatch[2],
      sequence: parseInt(invMatch[3], 10),
    };
  }

  return null;
}

/**
 * Computes the next sequence number from a list of local documents.
 * Acts as a resilient fallback when counter documents are not yet provisioned.
 */
export function getFallbackNextSequence(
  documents: Array<{ invoiceNumber?: string; quotationNumber?: string; companyId?: string }>,
  companyId: string,
  docType: 'invoice' | 'quotation',
  financialYearOrDate: string | Date = getFinancialYearString()
): number {
  const financialYear = resolveFinancialYear(financialYearOrDate);
  const targetCompany = (companyId || 'sjem').toLowerCase().trim();
  let maxSeq = 0;

  for (const doc of documents) {
    const docCompany = (doc.companyId || 'sjem').toLowerCase().trim();
    if (docCompany !== targetCompany) continue;

    const numStr = docType === 'invoice' ? doc.invoiceNumber : doc.quotationNumber;
    if (!numStr) continue;

    const parsed = parseDocumentNumber(numStr);
    if (parsed && parsed.docType === docType && parsed.financialYear === financialYear) {
      if (parsed.sequence > maxSeq) {
        maxSeq = parsed.sequence;
      }
    }
  }

  return maxSeq + 1;
}

