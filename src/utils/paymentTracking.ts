import { Invoice, Payment, InvoicePaymentSummary, PaymentMethod, InvoiceDisplayStatus } from '../types';
import { formatCurrency } from './currency';
import { formatDate, getTodayDateString } from './date';

const CURRENCY_PRECISION = 0.01;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Transfer',
  'UPI',
  'Cheque',
  'Cash',
  'Other',
];

/**
 * Calculates a verified payment summary for an invoice based on recorded active payments.
 * Ensures total paid, outstanding balance, payment status, and overdue status are deterministically computed.
 */
export function calculatePaymentSummary(
  invoice: Invoice,
  payments: Payment[] = [],
  referenceDateString: string = getTodayDateString()
): InvoicePaymentSummary {
  // Filter active (non-voided) payments belonging strictly to this invoice
  const activePayments = payments.filter(
    (p) => p.invoiceId === invoice.id && p.status !== 'voided'
  );

  const rawTotalPaid = activePayments.reduce((sum, p) => {
    const val = typeof p.amount === 'number' && Number.isFinite(p.amount) ? p.amount : 0;
    return sum + val;
  }, 0);

  const totalPaid = Math.round(rawTotalPaid * 100) / 100;
  const grandTotal = Number(invoice.grandTotal) || 0;
  const rawBalance = grandTotal - totalPaid;
  let outstandingBalance = Math.max(0, Math.round(rawBalance * 100) / 100);

  // Floating-point precision normalization: within 1 paisa (0.01) is considered settled
  if (outstandingBalance <= CURRENCY_PRECISION) {
    outstandingBalance = 0;
  }

  // Determine payment status strictly according to definitions:
  // - Unpaid: verified paid total is zero.
  // - Partially Paid: paid total is greater than zero but less than invoice grand total.
  // - Paid: verified paid total equals invoice grand total within defined currency precision.
  let paymentStatus: 'paid' | 'partially_paid' | 'unpaid';
  if (totalPaid >= (grandTotal - CURRENCY_PRECISION) && totalPaid > 0) {
    paymentStatus = 'paid';
  } else if (totalPaid > CURRENCY_PRECISION && totalPaid < grandTotal) {
    paymentStatus = 'partially_paid';
  } else {
    paymentStatus = 'unpaid';
  }

  // Determine overdue status:
  // - Overdue: outstanding balance is positive and the actual due date has passed.
  // CRITICAL REQUIREMENT: A fully paid invoice must NEVER be displayed as overdue!
  let isOverdue = false;
  if (paymentStatus !== 'paid' && outstandingBalance > 0 && invoice.dueDate) {
    const trimmedDue = String(invoice.dueDate).trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDue)) {
      isOverdue = trimmedDue < referenceDateString;
    }
  }

  // Determine final display badge status
  let displayStatus: InvoiceDisplayStatus;
  if (invoice.status === 'draft') {
    displayStatus = 'draft';
  } else if (invoice.status === 'void') {
    displayStatus = 'void';
  } else if (invoice.status === 'cancelled') {
    displayStatus = 'cancelled';
  } else if (paymentStatus === 'paid') {
    displayStatus = 'paid';
  } else if (isOverdue) {
    displayStatus = 'overdue';
  } else if (paymentStatus === 'partially_paid') {
    displayStatus = 'partially_paid';
  } else {
    displayStatus = 'unpaid';
  }

  return {
    totalPaid,
    outstandingBalance: paymentStatus === 'paid' ? 0 : outstandingBalance,
    paymentStatus,
    isOverdue,
    displayStatus,
    payments: activePayments,
  };
}

/**
 * Validates a payment input against the invoice and current balance.
 * Prevents negative/zero payments, overpayments, invalid dates, and rapid duplicate submissions.
 */
export function validatePaymentInput(params: {
  invoice: Invoice;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  existingPayments: Payment[];
  referenceNumber?: string;
}): { isValid: boolean; error?: string } {
  const { invoice, amount, paymentDate, paymentMethod, existingPayments, referenceNumber } = params;

  if (typeof amount !== 'number' || isNaN(amount) || !Number.isFinite(amount)) {
    return { isValid: false, error: 'Please enter a valid numeric payment amount.' };
  }

  if (amount <= 0) {
    return { isValid: false, error: 'Payment amount must be greater than zero.' };
  }

  if (!paymentDate || !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate.trim())) {
    return { isValid: false, error: 'Please enter a valid payment date (YYYY-MM-DD).' };
  }

  const validMethods: PaymentMethod[] = ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Other'];
  if (!validMethods.includes(paymentMethod as PaymentMethod)) {
    return { isValid: false, error: `Invalid payment method. Allowed: ${validMethods.join(', ')}` };
  }

  if (invoice.status === 'draft') {
    return { isValid: false, error: 'Payments cannot be recorded against draft or review invoices.' };
  }

  const summary = calculatePaymentSummary(invoice, existingPayments);

  if (summary.outstandingBalance <= 0) {
    return { isValid: false, error: 'This invoice is already fully paid. No further payments can be recorded.' };
  }

  // Prevent overpayments (allowing for currency precision tolerance)
  if (amount > summary.outstandingBalance + CURRENCY_PRECISION) {
    return {
      isValid: false,
      error: `Payment amount (₹${amount.toLocaleString('en-IN')}) cannot exceed outstanding balance of ₹${summary.outstandingBalance.toLocaleString('en-IN')}.`,
    };
  }

  // Prevent duplicate payment submission:
  // 1. If reference number is provided, check for existing active payment with identical reference on this invoice
  const trimmedRef = referenceNumber?.trim();
  if (trimmedRef) {
    const duplicateRef = summary.payments.find(
      (p) => p.referenceNumber?.trim().toLowerCase() === trimmedRef.toLowerCase()
    );
    if (duplicateRef) {
      return {
        isValid: false,
        error: `A payment with reference number "${trimmedRef}" has already been recorded for this invoice.`,
      };
    }
  } else {
    // 2. If no reference number provided, protect against rapid double-clicks within 60 seconds
    const now = Date.now();
    const duplicateRapid = summary.payments.find((p) => {
      const isSameData =
        p.amount === amount &&
        p.paymentDate === paymentDate &&
        p.paymentMethod === paymentMethod &&
        !p.referenceNumber;
      if (!isSameData) return false;
      if (!p.createdAt) return false;
      const createdTime = new Date(p.createdAt).getTime();
      return !isNaN(createdTime) && now - createdTime < 60000;
    });

    if (duplicateRapid) {
      return {
        isValid: false,
        error: 'An identical payment was just recorded. Please wait a moment or provide a transaction reference.',
      };
    }
  }

  return { isValid: true };
}

/**
 * Sanitizes phone numbers for WhatsApp click-to-chat links.
 * Formats Indian 10-digit mobile numbers with the 91 country code.
 */
export function sanitizePhoneNumberForWhatsApp(phone?: string | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';

  // 10-digit standard Indian mobile
  if (digits.length === 10) {
    return `91${digits}`;
  }

  // 11 digits starting with 0
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }

  // 12 digits starting with 91
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }

  // Any other international length with at least 8 digits
  if (digits.length >= 8 && digits.length <= 15) {
    return digits;
  }

  return '';
}

/**
 * Builds a WhatsApp click-to-chat URL with properly URL-encoded text.
 */
export function buildWhatsAppShareUrl(phone: string | undefined | null, message: string): string {
  const sanitized = sanitizePhoneNumberForWhatsApp(phone);
  const encodedText = encodeURIComponent(message);
  if (sanitized) {
    return `https://wa.me/${sanitized}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

/**
 * Generates the ready-to-send WhatsApp message for sharing an invoice.
 */
export function generateWhatsAppInvoiceShareMessage(params: {
  invoice: Invoice;
  summary: InvoicePaymentSummary;
  companyName: string;
}): string {
  const { invoice, summary, companyName } = params;
  const customerName = invoice.customer?.companyName || invoice.customer?.name || 'Customer';
  const totalStr = formatCurrency(invoice.grandTotal);
  const balanceStr = formatCurrency(summary.outstandingBalance);
  const dateStr = formatDate(invoice.invoiceDate);
  const dueStr = invoice.dueDate ? formatDate(invoice.dueDate) : null;

  let msg = `Dear ${customerName},\n\n`;
  msg += `Here are the tax invoice details from *${companyName}*:\n`;
  msg += `• *Invoice No:* ${invoice.invoiceNumber}\n`;
  msg += `• *Invoice Date:* ${dateStr}\n`;
  msg += `• *Total Amount:* ${totalStr}\n`;

  if (summary.totalPaid > 0) {
    msg += `• *Paid to Date:* ${formatCurrency(summary.totalPaid)}\n`;
  }

  msg += `• *Outstanding Balance:* ${balanceStr}\n`;

  if (dueStr && summary.outstandingBalance > 0) {
    msg += `• *Due Date:* ${dueStr}\n`;
  }

  msg += `\nPlease find your invoice copy attached. Thank you for your business!`;
  return msg;
}

/**
 * Generates the polite manual WhatsApp payment reminder message.
 * Strict rule: NEVER generate for fully paid invoices.
 */
export function generateWhatsAppPaymentReminderMessage(params: {
  invoice: Invoice;
  summary: InvoicePaymentSummary;
  companyName: string;
}): string {
  const { invoice, summary, companyName } = params;

  if (summary.paymentStatus === 'paid' || summary.outstandingBalance <= 0) {
    throw new Error('Payment reminders cannot be generated for a fully paid invoice.');
  }

  const customerName = invoice.customer?.companyName || invoice.customer?.name || 'Customer';
  const balanceStr = formatCurrency(summary.outstandingBalance);
  const dueStr = invoice.dueDate ? formatDate(invoice.dueDate) : null;

  let msg = `Hello ${customerName}, this is a friendly reminder regarding invoice *${invoice.invoiceNumber}* from *${companyName}*. `;
  msg += `The outstanding balance is *${balanceStr}*`;

  if (dueStr) {
    msg += `, with a due date of ${dueStr}`;
  }

  msg += `. Kindly arrange payment when convenient. Thank you.`;
  return msg;
}

/**
 * Formats a canonical receipt reference number for display and printouts.
 */
export function formatReceiptNumber(payment: Payment): string {
  const safeInv = (payment.invoiceNumber || 'INV').replace(/[^a-zA-Z0-9-]/g, '-');
  const cleanId = (payment.id || 'RCT').replace(/[^a-zA-Z0-9]/g, '');
  const shortId = (cleanId.length >= 4 ? cleanId.slice(-4) : cleanId.padStart(4, '0')).toUpperCase();
  return `RCT-${safeInv}-${shortId}`;
}

export function validatePaymentEntry(params: {
  amount: number;
  outstandingBalance: number;
  paymentDate: string;
  paymentMethod: string;
  invoiceStatus?: string;
}): string | null {
  const { amount, outstandingBalance, paymentDate, paymentMethod, invoiceStatus } = params;
  if (typeof amount !== 'number' || isNaN(amount) || !Number.isFinite(amount) || amount <= 0) {
    return 'Payment amount must be greater than zero.';
  }
  if (!paymentDate || !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate.trim())) {
    return 'Please enter a valid payment date (YYYY-MM-DD).';
  }
  if (!PAYMENT_METHODS.includes(paymentMethod as PaymentMethod)) {
    return `Invalid payment method. Allowed: ${PAYMENT_METHODS.join(', ')}`;
  }
  if (invoiceStatus === 'draft') {
    return 'Payments cannot be recorded against draft invoices.';
  }
  if (outstandingBalance <= 0) {
    return 'This invoice is already fully paid.';
  }
  if (amount > outstandingBalance + CURRENCY_PRECISION) {
    return `Payment amount (₹${amount.toLocaleString('en-IN')}) cannot exceed outstanding balance of ₹${outstandingBalance.toLocaleString('en-IN')}.`;
  }
  return null;
}
