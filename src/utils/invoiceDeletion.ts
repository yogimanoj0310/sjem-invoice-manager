import { Invoice, Payment, InvoiceDeletionPreview } from '../types';

export const INVOICE_DELETION_BATCH_CHUNK_SIZE = 400;

/**
 * Computes preview information for deleting an invoice and its linked payments.
 * Checks for company isolation and detects any ACTIVE payments that must block deletion.
 */
export function computeInvoiceDeletionPreview(params: {
  invoiceId: string;
  invoice?: Invoice;
  payments: Payment[];
}): InvoiceDeletionPreview {
  const { invoiceId, invoice, payments } = params;
  const invoiceNumber = invoice?.invoiceNumber || invoiceId;
  const companyId = invoice?.companyId;

  // Filter linked payments with company separation
  const linkedPayments = payments.filter(
    (p) => p.invoiceId === invoiceId && (!companyId || p.companyId === companyId)
  );

  const activePayments = linkedPayments.filter((p) => p.status !== 'voided' && !p.voidedAt);
  const voidedPayments = linkedPayments.filter((p) => p.status === 'voided' || Boolean(p.voidedAt));

  const isBlocked = activePayments.length > 0;
  const canDelete = !isBlocked;

  let confirmationTitle: string;
  let confirmationMessage: string;
  let confirmButtonLabel: string;
  let blockingReason: string | undefined;

  if (isBlocked) {
    confirmationTitle = 'Cannot Delete Invoice';
    blockingReason = `This invoice has ${activePayments.length} ACTIVE payment record${
      activePayments.length > 1 ? 's' : ''
    } linked to it. Invoices with active payments cannot be deleted. Please resolve or void those payments first.`;
    confirmationMessage = blockingReason;
    confirmButtonLabel = 'Cannot Delete';
  } else if (voidedPayments.length > 0) {
    confirmationTitle = 'Delete Tax Invoice & Linked VOID Payments';
    confirmationMessage = `This invoice has ${voidedPayments.length} VOID payment record${
      voidedPayments.length > 1 ? 's' : ''
    } linked to it. Deleting this invoice will also permanently delete those ${voidedPayments.length} VOID payment record${
      voidedPayments.length > 1 ? 's' : ''
    }. Continue?`;
    confirmButtonLabel = `Delete Invoice & ${voidedPayments.length} VOID Payment${
      voidedPayments.length > 1 ? 's' : ''
    }`;
  } else {
    confirmationTitle = 'Delete Tax Invoice';
    confirmationMessage = `Are you sure you want to permanently delete invoice ${invoiceNumber}? This action cannot be undone.`;
    confirmButtonLabel = 'Delete Invoice';
  }

  return {
    invoiceId,
    invoiceNumber,
    canDelete,
    activePaymentsCount: activePayments.length,
    activePayments,
    voidedPaymentsCount: voidedPayments.length,
    voidedPayments,
    confirmationTitle,
    confirmationMessage,
    confirmButtonLabel,
    isBlocked,
    blockingReason,
  };
}

/**
 * Splits an array into chunks of specified maximum size (default 400).
 */
export function chunkArray<T>(items: T[], chunkSize: number = INVOICE_DELETION_BATCH_CHUNK_SIZE): T[][] {
  if (chunkSize <= 0) throw new Error('chunkSize must be greater than 0');
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Prepares audit-compliant payloads for marking an invoice and its linked payments as VOID.
 */
export function prepareInvoiceVoidPayloads(params: {
  userUid: string;
  reason?: string;
  now?: string;
}): {
  invoicePayload: Partial<Invoice>;
  paymentPayload: Partial<Payment>;
} {
  const timestamp = params.now || new Date().toISOString();
  const invoiceReason = params.reason || 'Invoice voided by authorized user';
  const paymentReason = params.reason ? `Invoice voided: ${params.reason}` : 'Invoice voided by authorized user';

  return {
    invoicePayload: {
      status: 'void',
      voidedAt: timestamp,
      voidedBy: params.userUid,
      voidReason: invoiceReason,
      updatedAt: timestamp,
      updatedBy: params.userUid,
    },
    paymentPayload: {
      status: 'voided',
      voidedAt: timestamp,
      voidedBy: params.userUid,
      voidReason: paymentReason,
      updatedAt: timestamp,
      updatedBy: params.userUid,
    },
  };
}

