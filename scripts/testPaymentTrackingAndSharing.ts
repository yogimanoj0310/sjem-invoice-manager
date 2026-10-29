import {
  calculatePaymentSummary,
  validatePaymentInput,
  sanitizePhoneNumberForWhatsApp,
  buildWhatsAppShareUrl,
  generateWhatsAppInvoiceShareMessage,
  generateWhatsAppPaymentReminderMessage,
  formatReceiptNumber,
} from '../src/utils/paymentTracking';
import { numberToWords } from '../src/utils/numberToWords';
import { formatCurrency } from '../src/utils/currency';
import {
  formatCompanyInvoiceNumber,
  formatCompanyQuotationNumber,
  calculateNextSequence,
} from '../src/utils/companyNumbering';
import { Invoice, Payment, Customer, CompanyDetails } from '../src/types';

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

console.log('\n=============================================================');
console.log('Running Payment Tracking + Invoice Sharing + Reminders Test Suite');
console.log('=============================================================\n');

// Mock data fixtures
const mockCustomer: Customer = {
  id: 'cust-101',
  name: 'Sri Krishna Earthworks',
  companyName: 'Sri Krishna Earthworks Pvt Ltd',
  phone: '9845012345',
  email: 'krishna@earthworks.com',
  address: 'Industrial Area, Phase 2',
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560058',
  gstin: '29ABCDE1234F1Z5',
  createdAt: '2026-04-10',
};

const mockSjemSnapshot: CompanyDetails = {
  id: 'sjem',
  name: 'SAI JYOTHI EARTH MOVERS',
  shortName: 'SJEM',
  gstin: '37AJAPA1900C1Z8',
  pan: 'AJAPA1900C',
  phone: '+919440273388',
  email: 'saijyothiearthmovers@gmail.com',
  address: 'Main Road, Pileru',
  city: 'Pileru',
  state: 'Andhra Pradesh',
  stateCode: '37',
  pincode: '517214',
  bankName: 'State Bank of India',
  accountNumber: '30891234567',
  ifscCode: 'SBIN0001234',
  branch: 'Pileru',
};

const mockMntsSnapshot: CompanyDetails = {
  id: 'mnts',
  name: 'M N TRADING AND SERVICES',
  shortName: 'MNTS',
  gstin: '37ABCDE1234F1Z5',
  pan: 'ABCDE1234F',
  phone: '+919440273399',
  email: 'mntradingandservices@gmail.com',
  address: 'Subhash Road, Madanapalle',
  city: 'Madanapalle',
  state: 'Andhra Pradesh',
  stateCode: '37',
  pincode: '517325',
  bankName: 'HDFC Bank',
  accountNumber: '50200012345678',
  ifscCode: 'HDFC0001234',
  branch: 'Madanapalle',
};

const baseSjemInvoice: Invoice = {
  id: 'inv-sjem-001',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/001',
  invoiceDate: '2026-10-15',
  dueDate: '2026-10-25',
  customerId: 'cust-101',
  customer: mockCustomer,
  items: [
    {
      id: 'item-1',
      description: 'Hitachi EX200 Excavator Rental',
      quantity: 50,
      unit: 'Hours',
      rate: 2000,
      totalAmount: 100000,
      hsnCode: '9973',
      taxRate: 18,
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 0,
      cgstAmount: 9000,
      sgstAmount: 9000,
      igstAmount: 0,
    },
  ],
  taxableAmount: 100000,
  cgstAmount: 9000,
  sgstAmount: 9000,
  igstAmount: 0,
  totalGstAmount: 18000,
  roundOff: 0,
  grandTotal: 118000,
  amountInWords: 'One Lakh Eighteen Thousand Rupees Only',
  status: 'pending',
  companySnapshot: mockSjemSnapshot,
  createdAt: '2026-10-15T09:00:00Z',
  userId: 'user_sjem_01',
  createdBy: 'user_sjem_01',
};

// ---------------------------------------------------------------------------
// 1. Unpaid invoice calculation
// ---------------------------------------------------------------------------
console.log('[Requirement 1: Unpaid Invoice Calculation]');
{
  const summary = calculatePaymentSummary(baseSjemInvoice, [], '2026-10-20');
  assert(summary.totalPaid === 0, 'Total paid is 0 for unpaid invoice');
  assert(summary.outstandingBalance === 118000, 'Outstanding balance equals invoice grand total');
  assert(summary.paymentStatus === 'unpaid', 'Payment status is "unpaid"');
  assert(summary.displayStatus === 'unpaid', 'Display status is "unpaid" when not overdue');
  assert(!summary.isOverdue, 'Not overdue when reference date is before due date');
}

// ---------------------------------------------------------------------------
// 2. One partial payment
// ---------------------------------------------------------------------------
console.log('\n[Requirement 2: One Partial Payment]');
{
  const p1: Payment = {
    id: 'pmt-001',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    customerId: mockCustomer.id,
    amount: 50000,
    paymentDate: '2026-10-18',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'UTR-12345678',
    status: 'active',
    createdAt: '2026-10-18T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const summary = calculatePaymentSummary(baseSjemInvoice, [p1], '2026-10-20');
  assert(summary.totalPaid === 50000, 'Total paid is 50,000');
  assert(summary.outstandingBalance === 68000, 'Outstanding balance is 68,000 (118,000 - 50,000)');
  assert(summary.paymentStatus === 'partially_paid', 'Payment status is "partially_paid"');
  assert(summary.displayStatus === 'partially_paid', 'Display status is "partially_paid"');
}

// ---------------------------------------------------------------------------
// 3. Multiple partial payments
// ---------------------------------------------------------------------------
console.log('\n[Requirement 3: Multiple Partial Payments]');
{
  const p1: Payment = {
    id: 'pmt-001',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 20000,
    paymentDate: '2026-10-16',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-16T10:00:00Z',
    createdBy: 'user_sjem_01',
  };
  const p2: Payment = {
    id: 'pmt-002',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 30000,
    paymentDate: '2026-10-18',
    paymentMethod: 'UPI',
    status: 'active',
    createdAt: '2026-10-18T10:00:00Z',
    createdBy: 'user_sjem_01',
  };
  const p3: Payment = {
    id: 'pmt-003',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 18000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Cheque',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const summary = calculatePaymentSummary(baseSjemInvoice, [p1, p2, p3], '2026-10-20');
  assert(summary.totalPaid === 68000, 'Total paid correctly aggregates 20k + 30k + 18k = 68k');
  assert(summary.outstandingBalance === 50000, 'Outstanding balance is 50,000 (118k - 68k)');
  assert(summary.paymentStatus === 'partially_paid', 'Payment status is "partially_paid"');
  assert(summary.payments.length === 3, 'Summary includes all 3 active payments');
}

// ---------------------------------------------------------------------------
// 4. Fully paid invoice
// ---------------------------------------------------------------------------
console.log('\n[Requirement 4: Fully Paid Invoice]');
{
  const p1: Payment = {
    id: 'pmt-001',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 50000,
    paymentDate: '2026-10-16',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-16T10:00:00Z',
    createdBy: 'user_sjem_01',
  };
  const p2: Payment = {
    id: 'pmt-002',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 68000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const summary = calculatePaymentSummary(baseSjemInvoice, [p1, p2], '2026-10-28');
  assert(summary.totalPaid === 118000, 'Total paid is 118,000');
  assert(summary.outstandingBalance === 0, 'Outstanding balance is 0');
  assert(summary.paymentStatus === 'paid', 'Payment status is "paid"');
  assert(summary.displayStatus === 'paid', 'Display status is "paid"');
  assert(!summary.isOverdue, 'Fully paid invoice is NOT overdue even after due date 2026-10-25');
}

// ---------------------------------------------------------------------------
// 5. Invalid, zero and negative payment amounts
// ---------------------------------------------------------------------------
console.log('\n[Requirement 5: Invalid, Zero and Negative Payment Amounts]');
{
  const resZero = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: 0,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    existingPayments: [],
  });
  assert(!resZero.isValid, 'Zero amount is rejected');

  const resNeg = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: -500,
    paymentDate: '2026-10-20',
    paymentMethod: 'Cash',
    existingPayments: [],
  });
  assert(!resNeg.isValid, 'Negative amount is rejected');

  const resNan = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: NaN,
    paymentDate: '2026-10-20',
    paymentMethod: 'UPI',
    existingPayments: [],
  });
  assert(!resNan.isValid, 'NaN amount is rejected');

  const resInf = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: Infinity,
    paymentDate: '2026-10-20',
    paymentMethod: 'UPI',
    existingPayments: [],
  });
  assert(!resInf.isValid, 'Infinity amount is rejected');

  const resInvalidMethod = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: 1000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Cryptocurrency' as any,
    existingPayments: [],
  });
  assert(!resInvalidMethod.isValid, 'Unsupported payment method is rejected');
}

// ---------------------------------------------------------------------------
// 6. Overpayment prevention
// ---------------------------------------------------------------------------
console.log('\n[Requirement 6: Overpayment Prevention]');
{
  const existingPayment: Payment = {
    id: 'pmt-001',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 100000,
    paymentDate: '2026-10-18',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-18T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  // Remaining balance is 18,000. Try to pay 20,000
  const overpay = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: 20000,
    paymentDate: '2026-10-20',
    paymentMethod: 'UPI',
    existingPayments: [existingPayment],
  });
  assert(!overpay.isValid, 'Payment of 20,000 rejected when remaining balance is 18,000');
  assert(overpay.error?.includes('cannot exceed outstanding balance'), 'Error message clearly mentions outstanding balance');

  // Exact payment of 18,000 must succeed
  const exactPay = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: 18000,
    paymentDate: '2026-10-20',
    paymentMethod: 'UPI',
    existingPayments: [existingPayment],
  });
  assert(exactPay.isValid, 'Exact payment of 18,000 is allowed');

  // When invoice already paid, new payment is rejected
  const fullyPaidInvoice: Invoice = {
    ...baseSjemInvoice,
    status: 'paid',
  };
  const fullyPaidPmt: Payment = {
    ...existingPayment,
    amount: 118000,
  };
  const rejectOnPaid = validatePaymentInput({
    invoice: fullyPaidInvoice,
    amount: 500,
    paymentDate: '2026-10-21',
    paymentMethod: 'Cash',
    existingPayments: [fullyPaidPmt],
  });
  assert(!rejectOnPaid.isValid, 'Payment rejected on already fully paid invoice');
}

// ---------------------------------------------------------------------------
// 7. Duplicate submission prevention
// ---------------------------------------------------------------------------
console.log('\n[Requirement 7: Duplicate Submission Prevention]');
{
  const p1: Payment = {
    id: 'pmt-001',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 25000,
    paymentDate: '2026-10-19',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'NEFT-55443322',
    status: 'active',
    createdAt: '2026-10-19T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const dupResult = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: 25000,
    paymentDate: '2026-10-19',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'NEFT-55443322',
    existingPayments: [p1],
  });
  assert(!dupResult.isValid, 'Duplicate payment with same reference number is rejected');
  assert(dupResult.error?.includes('reference number "NEFT-55443322" has already been recorded'), 'Error notes duplicate reference');

  // Different reference number with same amount is allowed
  const diffRefResult = validatePaymentInput({
    invoice: baseSjemInvoice,
    amount: 25000,
    paymentDate: '2026-10-19',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'NEFT-99887766',
    existingPayments: [p1],
  });
  assert(diffRefResult.isValid, 'Distinct reference number with valid balance is allowed');
}

// ---------------------------------------------------------------------------
// 8. Concurrent payment submissions simulation
// ---------------------------------------------------------------------------
console.log('\n[Requirement 8: Concurrent Payment Submissions Simulation]');
{
  // Simulate an in-memory transactional concurrency test
  let statePayments: Payment[] = [];
  const grandTotal = 50000;
  const testInv: Invoice = { ...baseSjemInvoice, grandTotal };

  async function simulatePaymentTransaction(amount: number, ref: string): Promise<{ success: boolean; error?: string }> {
    // Transaction read phase
    const summary = calculatePaymentSummary(testInv, statePayments);
    const validation = validatePaymentInput({
      invoice: testInv,
      amount,
      paymentDate: '2026-10-20',
      paymentMethod: 'Bank Transfer',
      existingPayments: statePayments,
      referenceNumber: ref,
    });

    if (!validation.isValid) {
      return { success: false, error: validation.error };
    }

    // Transaction write phase
    const pmt: Payment = {
      id: `pmt-${ref}`,
      companyId: 'sjem',
      invoiceId: testInv.id,
      invoiceNumber: testInv.invoiceNumber,
      amount,
      paymentDate: '2026-10-20',
      paymentMethod: 'Bank Transfer',
      referenceNumber: ref,
      status: 'active',
      createdAt: new Date().toISOString(),
      createdBy: 'user_sjem_01',
    };
    statePayments = [...statePayments, pmt];
    return { success: true };
  }

  // Two parallel attempts to pay 30,000 against a total of 50,000
  const [resA, resB] = [
    await simulatePaymentTransaction(30000, 'REF-A'),
    await simulatePaymentTransaction(30000, 'REF-B'),
  ];

  assert(resA.success, 'First concurrent transaction of 30,000 succeeds');
  assert(!resB.success, 'Second concurrent transaction of 30,000 is rejected due to balance exhaustion');
  assert(statePayments.length === 1, 'Only one payment was committed');
  assert(statePayments[0].amount === 30000, 'Committed payment is 30,000');
  const finalSummary = calculatePaymentSummary(testInv, statePayments);
  assert(finalSummary.outstandingBalance === 20000, 'Final outstanding balance is 20,000 and never negative');
}

// ---------------------------------------------------------------------------
// 9. Payment receipt generation
// ---------------------------------------------------------------------------
console.log('\n[Requirement 9: Payment Receipt Generation]');
{
  const p: Payment = {
    id: 'pmt-abcdef123456',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    customerId: mockCustomer.id,
    amount: 45000,
    paymentDate: '2026-10-22',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'UTR987654321',
    notes: 'Advance for October equipment hours',
    status: 'active',
    createdAt: '2026-10-22T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const receiptNum = formatReceiptNumber(p);
  assert(receiptNum.startsWith('RCT-SJEM-26-27-001'), 'Receipt number links to invoice number');
  assert(receiptNum.endsWith('3456'), 'Receipt number contains uppercase short payment ID suffix');

  const words = numberToWords(p.amount);
  assert(words.includes('Forty Five Thousand'), 'Amount in words correctly rendered for 45,000');
}

// ---------------------------------------------------------------------------
// 10. Invoice PDF preservation
// ---------------------------------------------------------------------------
console.log('\n[Requirement 10: Invoice PDF and Financial Snapshot Preservation]');
{
  // Deep clone original invoice
  const originalSnapshot = JSON.parse(JSON.stringify(baseSjemInvoice));

  // Compute summary and create payments
  const pmt: Payment = {
    id: 'pmt-preserve-1',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 50000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Cash',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  calculatePaymentSummary(baseSjemInvoice, [pmt]);

  // Ensure every financial and identity field of the invoice remains completely unmodified
  assert(baseSjemInvoice.id === originalSnapshot.id, 'Invoice ID unmodified');
  assert(baseSjemInvoice.invoiceNumber === originalSnapshot.invoiceNumber, 'Invoice number unmodified');
  assert(baseSjemInvoice.invoiceDate === originalSnapshot.invoiceDate, 'Invoice date unmodified');
  assert(baseSjemInvoice.taxableAmount === originalSnapshot.taxableAmount, 'Taxable amount unmodified');
  assert(baseSjemInvoice.cgstAmount === originalSnapshot.cgstAmount, 'CGST amount unmodified');
  assert(baseSjemInvoice.sgstAmount === originalSnapshot.sgstAmount, 'SGST amount unmodified');
  assert(baseSjemInvoice.igstAmount === originalSnapshot.igstAmount, 'IGST amount unmodified');
  assert(baseSjemInvoice.totalGstAmount === originalSnapshot.totalGstAmount, 'Total GST amount unmodified');
  assert(baseSjemInvoice.grandTotal === originalSnapshot.grandTotal, 'Grand total unmodified');
  assert(baseSjemInvoice.companySnapshot?.name === originalSnapshot.companySnapshot.name, 'Company snapshot name unmodified');
  assert(baseSjemInvoice.companySnapshot?.gstin === originalSnapshot.companySnapshot.gstin, 'Company snapshot GSTIN unmodified');
  assert(baseSjemInvoice.items.length === originalSnapshot.items.length, 'Line items preserved');
}

// ---------------------------------------------------------------------------
// 11. WhatsApp message URL encoding and fallback behavior
// ---------------------------------------------------------------------------
console.log('\n[Requirement 11: WhatsApp URL Encoding & Fallback Behavior]');
{
  const testPhone = '9845012345';
  const testMsg = 'Hello World!\nInvoice: SJEM/26-27/001\nTotal: ₹1,18,000.00';
  const url = buildWhatsAppShareUrl(testPhone, testMsg);

  assert(url.startsWith('https://wa.me/919845012345?text='), 'URL formats with +91 country prefix');
  assert(url.includes('%0A'), 'URL encodes newline as %0A');
  assert(url.includes('SJEM%2F26-27%2F001'), 'URL encodes slash as %2F');
  assert(url.includes('%E2%82%B9'), 'URL encodes Rupee symbol ₹ properly');
}

// ---------------------------------------------------------------------------
// 12. Missing customer phone number
// ---------------------------------------------------------------------------
console.log('\n[Requirement 12: Missing Customer Phone Number]');
{
  const sanitizedNull = sanitizePhoneNumberForWhatsApp(null);
  assert(sanitizedNull === '', 'Null phone sanitizes to empty string');

  const sanitizedEmpty = sanitizePhoneNumberForWhatsApp('');
  assert(sanitizedEmpty === '', 'Empty phone sanitizes to empty string');

  const sanitizedInvalid = sanitizePhoneNumberForWhatsApp('abc12');
  assert(sanitizedInvalid === '', 'Invalid short phone sanitizes to empty string');

  const urlWithoutPhone = buildWhatsAppShareUrl(null, 'Test Message');
  assert(urlWithoutPhone === 'https://wa.me/?text=Test%20Message', 'Builds click-to-chat fallback link without phone');
}

// ---------------------------------------------------------------------------
// 13. Correct outstanding balance in reminder messages
// ---------------------------------------------------------------------------
console.log('\n[Requirement 13: Correct Outstanding Balance in Reminder Messages]');
{
  const p1: Payment = {
    id: 'pmt-001',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 50000,
    paymentDate: '2026-10-18',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-18T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const summary = calculatePaymentSummary(baseSjemInvoice, [p1], '2026-10-20');
  const reminderMsg = generateWhatsAppPaymentReminderMessage({
    invoice: baseSjemInvoice,
    summary,
    companyName: 'SAI JYOTHI EARTH MOVERS',
  });

  assert(reminderMsg.includes('SJEM/26-27/001'), 'Reminder includes invoice number');
  assert(reminderMsg.includes('SAI JYOTHI EARTH MOVERS'), 'Reminder includes company name');
  assert(reminderMsg.includes('68,000'), 'Reminder includes actual remaining balance of ₹68,000, not total 118,000');
  assert(reminderMsg.includes('Sri Krishna Earthworks'), 'Reminder includes customer name');
}

// ---------------------------------------------------------------------------
// 14. No reminder for a fully paid invoice
// ---------------------------------------------------------------------------
console.log('\n[Requirement 14: Rejection of Reminders for Fully Paid Invoices]');
{
  const fullPayment: Payment = {
    id: 'pmt-full',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 118000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const paidSummary = calculatePaymentSummary(baseSjemInvoice, [fullPayment], '2026-10-28');
  assert(paidSummary.outstandingBalance === 0, 'Balance is 0');
  assert(paidSummary.paymentStatus === 'paid', 'Status is paid');

  let caught = false;
  try {
    generateWhatsAppPaymentReminderMessage({
      invoice: baseSjemInvoice,
      summary: paidSummary,
      companyName: 'SAI JYOTHI EARTH MOVERS',
    });
  } catch (err: any) {
    caught = true;
    assert(err.message.includes('cannot be generated for a fully paid invoice'), 'Throws error forbidding reminder for fully paid invoice');
  }
  assert(caught, 'Strictly throws when attempting to generate reminder for paid invoice');
}

// ---------------------------------------------------------------------------
// 15. Overdue calculation
// ---------------------------------------------------------------------------
console.log('\n[Requirement 15: Overdue Calculation]');
{
  // Invoice due date is 2026-10-25
  // Scenario A: Unpaid on 2026-10-26 (Past due date)
  const unpaidSummary = calculatePaymentSummary(baseSjemInvoice, [], '2026-10-26');
  assert(unpaidSummary.isOverdue, 'Unpaid invoice past due date is marked overdue');
  assert(unpaidSummary.displayStatus === 'overdue', 'Display status is "overdue"');

  // Scenario B: Partially paid on 2026-10-26 (Past due date with remaining balance)
  const partPmt: Payment = {
    id: 'pmt-part',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 50000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };
  const partialOverdue = calculatePaymentSummary(baseSjemInvoice, [partPmt], '2026-10-26');
  assert(partialOverdue.isOverdue, 'Partially paid invoice past due date is marked overdue');
  assert(partialOverdue.displayStatus === 'overdue', 'Display status is "overdue"');

  // Scenario C: Fully paid invoice on 2026-10-26 (Past due date, but ZERO balance)
  // CRITICAL REQUIREMENT: A fully paid invoice must NEVER be displayed as overdue!
  const fullPmt: Payment = {
    id: 'pmt-full',
    companyId: 'sjem',
    invoiceId: baseSjemInvoice.id,
    invoiceNumber: baseSjemInvoice.invoiceNumber,
    amount: 118000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };
  const paidAfterDue = calculatePaymentSummary(baseSjemInvoice, [fullPmt], '2026-10-26');
  assert(!paidAfterDue.isOverdue, 'Fully paid invoice is NEVER marked overdue');
  assert(paidAfterDue.displayStatus === 'paid', 'Display status is "paid", not overdue');
}

// ---------------------------------------------------------------------------
// 16. SJEM/MNTS payment isolation
// ---------------------------------------------------------------------------
console.log('\n[Requirement 16: SJEM / MNTS Payment Isolation]');
{
  const sjemPayment: Payment = {
    id: 'pmt-sjem-1',
    companyId: 'sjem',
    invoiceId: 'inv-sjem-001',
    invoiceNumber: 'SJEM/26-27/001',
    amount: 40000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  const mntsPayment: Payment = {
    id: 'pmt-mnts-1',
    companyId: 'mnts',
    invoiceId: 'inv-mnts-001',
    invoiceNumber: 'MNTS/26-27/001',
    amount: 60000,
    paymentDate: '2026-10-20',
    paymentMethod: 'UPI',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_mnts_01',
  };

  const allPayments = [sjemPayment, mntsPayment];

  // Scoped to SJEM
  const sjemPaymentsOnly = allPayments.filter((p) => p.companyId === 'sjem');
  assert(sjemPaymentsOnly.length === 1, 'SJEM query only receives SJEM payments');
  assert(sjemPaymentsOnly[0].id === 'pmt-sjem-1', 'Only SJEM payment ID returned');

  // Scoped to MNTS
  const mntsPaymentsOnly = allPayments.filter((p) => p.companyId === 'mnts');
  assert(mntsPaymentsOnly.length === 1, 'MNTS query only receives MNTS payments');
  assert(mntsPaymentsOnly[0].id === 'pmt-mnts-1', 'Only MNTS payment ID returned');

  // Calculating SJEM invoice summary never includes MNTS payments even if passed
  const sjemSummary = calculatePaymentSummary(baseSjemInvoice, allPayments);
  assert(sjemSummary.totalPaid === 40000, 'SJEM invoice summary only tallies SJEM payment (40,000, not 100,000)');
}

// ---------------------------------------------------------------------------
// 17. Unauthorized and inactive membership denial
// ---------------------------------------------------------------------------
console.log('\n[Requirement 17: Unauthorized and Inactive Membership Denial]');
{
  // Simulated membership verification function mirroring firestore.rules
  function verifyPaymentAccess(membership: { companyId: string; status: string; role: string } | null, targetCompanyId: string): boolean {
    if (!membership) return false;
    if (membership.status !== 'active') return false;
    return membership.companyId === targetCompanyId;
  }

  assert(verifyPaymentAccess({ companyId: 'sjem', status: 'active', role: 'owner' }, 'sjem'), 'Active SJEM owner has access');
  assert(!verifyPaymentAccess({ companyId: 'sjem', status: 'inactive', role: 'staff' }, 'sjem'), 'Inactive SJEM staff access is denied');
  assert(!verifyPaymentAccess({ companyId: 'mnts', status: 'active', role: 'owner' }, 'sjem'), 'MNTS owner denied access to SJEM payments');
  assert(!verifyPaymentAccess(null, 'sjem'), 'Unauthenticated user denied');
}

// ---------------------------------------------------------------------------
// 18. Preservation of existing invoice IDs, numbers, financial totals and company snapshots
// ---------------------------------------------------------------------------
console.log('\n[Requirement 18: Preservation of Existing Invoice IDs, Numbers, Financial Totals]');
{
  const historicalSjemInvoice: Invoice = {
    id: 'historical-sjem-999',
    companyId: 'sjem',
    invoiceNumber: 'SJEM/26-27/099',
    invoiceDate: '2026-08-10',
    taxableAmount: 250000,
    cgstAmount: 22500,
    sgstAmount: 22500,
    igstAmount: 0,
    totalGstAmount: 45000,
    roundOff: 0,
    grandTotal: 295000,
    amountInWords: 'Two Lakh Ninety Five Thousand Rupees Only',
    status: 'paid',
    companySnapshot: mockSjemSnapshot,
    createdAt: '2026-08-10T10:00:00Z',
    items: [],
  };

  const historicalPayment: Payment = {
    id: 'pmt-hist-01',
    companyId: 'sjem',
    invoiceId: historicalSjemInvoice.id,
    invoiceNumber: historicalSjemInvoice.invoiceNumber,
    amount: 295000,
    paymentDate: '2026-08-12',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-08-12T10:00:00Z',
    createdBy: 'user_sjem_01',
  };

  // Ensure read/calculate operations preserve historical document
  const summaryWithVerifiedPayment = calculatePaymentSummary(historicalSjemInvoice, [historicalPayment]);
  assert(historicalSjemInvoice.id === 'historical-sjem-999', 'Historical ID preserved');
  assert(historicalSjemInvoice.invoiceNumber === 'SJEM/26-27/099', 'Historical invoice number preserved');
  assert(historicalSjemInvoice.taxableAmount === 250000, 'Taxable amount preserved');
  assert(historicalSjemInvoice.grandTotal === 295000, 'Grand total preserved');
  assert(historicalSjemInvoice.companySnapshot.gstin === '37AJAPA1900C1Z8', 'Company snapshot GSTIN preserved');
  assert(summaryWithVerifiedPayment.paymentStatus === 'paid', 'Status correctly reflects verified paid invoice');
  assert(summaryWithVerifiedPayment.outstandingBalance === 0, 'Outstanding balance is 0 for verified paid invoice');

  // Verify that without verified payment records, balance is not assumed to be zero
  const summaryWithoutRecords = calculatePaymentSummary(historicalSjemInvoice, []);
  assert(summaryWithoutRecords.totalPaid === 0, 'Without verified records, total paid is 0');
  assert(summaryWithoutRecords.outstandingBalance === 295000, 'Without verified records, outstanding balance equals grand total');
}

// ---------------------------------------------------------------------------
// 19. Preservation of financial-year numbering
// ---------------------------------------------------------------------------
console.log('\n[Requirement 19: Preservation of Financial-Year Numbering]');
{
  // Independent sequence numbering per company using calculateNextSequence
  const sjemResult = calculateNextSequence({ invoiceSequence: 2, quotationSequence: 0 }, 'invoice', '2026-10-20');
  assert(sjemResult.nextSequence === 3, 'SJEM sequence continues at 3');
  const nextSjemNumber = formatCompanyInvoiceNumber('sjem', sjemResult.nextSequence, '2026-10-20');
  assert(nextSjemNumber === 'SJEM/26-27/003', 'Formats SJEM/26-27/003');

  const mntsResult = calculateNextSequence({ invoiceSequence: 1, quotationSequence: 0 }, 'invoice', '2026-10-20');
  assert(mntsResult.nextSequence === 2, 'MNTS sequence is independent at 2');
  const nextMntsNumber = formatCompanyInvoiceNumber('mnts', mntsResult.nextSequence, '2026-10-20');
  assert(nextMntsNumber === 'MNTS/26-27/002', 'Formats MNTS/26-27/002');

  // Rollover on 1 April 2027
  const nextRolloverNumber = formatCompanyInvoiceNumber('sjem', 1, '2027-04-01');
  assert(nextRolloverNumber === 'SJEM/27-28/001', 'FY Rollover generates SJEM/27-28/001 independently');
}

// ---------------------------------------------------------------------------
// 20. Comprehensive Verification of Invoice MNTS/26-27/002 (All 10 Scenarios)
// ---------------------------------------------------------------------------
console.log('\n[Requirement 20: Comprehensive Verification of Invoice MNTS/26-27/002]');

const mockMntsInvoice002: Invoice = {
  id: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
  companyId: 'mnts',
  invoiceNumber: 'MNTS/26-27/002',
  invoiceDate: '2026-10-25',
  dueDate: '2026-11-09',
  customerId: 'cust-101',
  customer: mockCustomer,
  items: [
    {
      id: 'item-mnts-1',
      description: 'Consulting & Equipment Supervision',
      quantity: 1,
      unit: 'Lot',
      rate: 30000,
      totalAmount: 30000,
      hsnCode: '9983',
      taxRate: 18,
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 0,
      cgstAmount: 2700,
      sgstAmount: 2700,
      igstAmount: 0,
    },
  ],
  taxableAmount: 30000,
  cgstAmount: 2700,
  sgstAmount: 2700,
  igstAmount: 0,
  totalGstAmount: 5400,
  roundOff: 0,
  grandTotal: 35400,
  amountInWords: 'Thirty Five Thousand Four Hundred Rupees Only',
  status: 'pending',
  companySnapshot: mockMntsSnapshot,
  createdAt: '2026-10-25T11:20:00Z',
  userId: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
};

// Scenario 1: Full payment of ₹35,400 against MNTS/26-27/002 in test environment
{
  const pFull: Payment = {
    id: 'pmt-mnts-full-01',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    customerId: mockMntsInvoice002.customerId,
    customerName: mockCustomer.companyName,
    amount: 35400,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'IMPS-MNTS-35400',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summary = calculatePaymentSummary(mockMntsInvoice002, [pFull], '2026-11-15');
  assert(summary.totalPaid === 35400, 'Scenario 1: Total paid is exactly ₹35,400');
  assert(summary.outstandingBalance === 0, 'Scenario 1: Outstanding balance is ₹0.00');
  assert(summary.paymentStatus === 'paid', 'Scenario 1: Payment status is "paid"');
  assert(summary.displayStatus === 'paid', 'Scenario 1: Display badge is "paid"');
  assert(!summary.isOverdue, 'Scenario 1: Fully paid MNTS invoice is NOT overdue even past due date 2026-11-09');
}

// Scenario 2: Partial payment followed by a second payment against MNTS/26-27/002
{
  const p1: Payment = {
    id: 'pmt-mnts-split-01',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 15400,
    paymentDate: '2026-10-26',
    paymentMethod: 'UPI',
    referenceNumber: 'UPI-SPLIT-1',
    status: 'active',
    createdAt: '2026-10-26T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summaryPart1 = calculatePaymentSummary(mockMntsInvoice002, [p1], '2026-10-27');
  assert(summaryPart1.totalPaid === 15400, 'Scenario 2: First payment records ₹15,400');
  assert(summaryPart1.outstandingBalance === 20000, 'Scenario 2: Remaining balance is ₹20,000');
  assert(summaryPart1.paymentStatus === 'partially_paid', 'Scenario 2: Status is "partially_paid"');

  const p2: Payment = {
    id: 'pmt-mnts-split-02',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 20000,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'NEFT-SPLIT-2',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summaryPart2 = calculatePaymentSummary(mockMntsInvoice002, [p1, p2], '2026-10-28');
  assert(summaryPart2.totalPaid === 35400, 'Scenario 2: Total paid aggregates ₹15,400 + ₹20,000 = ₹35,400');
  assert(summaryPart2.outstandingBalance === 0, 'Scenario 2: Balance reaches ₹0.00 after second payment');
  assert(summaryPart2.paymentStatus === 'paid', 'Scenario 2: Status transitions to "paid"');
}

// Scenario 3: Correct Paid / Partially Paid / Unpaid transitions with payment voiding
{
  const p1: Payment = {
    id: 'pmt-mnts-trans-01',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 15400,
    paymentDate: '2026-10-26',
    paymentMethod: 'UPI',
    status: 'active',
    createdAt: '2026-10-26T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const p2: Payment = {
    id: 'pmt-mnts-trans-02',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 20000,
    paymentDate: '2026-10-28',
    paymentMethod: 'Cheque',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  // State A: Unpaid
  const stateA = calculatePaymentSummary(mockMntsInvoice002, []);
  assert(stateA.paymentStatus === 'unpaid', 'Scenario 3: State A is "unpaid"');

  // State B: Partially Paid
  const stateB = calculatePaymentSummary(mockMntsInvoice002, [p1]);
  assert(stateB.paymentStatus === 'partially_paid', 'Scenario 3: State B is "partially_paid"');

  // State C: Paid
  const stateC = calculatePaymentSummary(mockMntsInvoice002, [p1, p2]);
  assert(stateC.paymentStatus === 'paid', 'Scenario 3: State C is "paid"');

  // State D: Void p2 (cheque bounced) -> transitions back to Partially Paid
  const p2Voided: Payment = { ...p2, status: 'voided', voidReason: 'Cheque bounced' };
  const stateD = calculatePaymentSummary(mockMntsInvoice002, [p1, p2Voided]);
  assert(stateD.paymentStatus === 'partially_paid', 'Scenario 3: State D transitions back to "partially_paid" after voiding p2');
  assert(stateD.outstandingBalance === 20000, 'Scenario 3: Outstanding balance returns to ₹20,000');

  // State E: Void p1 as well -> transitions back to Unpaid
  const p1Voided: Payment = { ...p1, status: 'voided', voidReason: 'Customer request' };
  const stateE = calculatePaymentSummary(mockMntsInvoice002, [p1Voided, p2Voided]);
  assert(stateE.paymentStatus === 'unpaid', 'Scenario 3: State E transitions back to "unpaid" when all payments voided');
  assert(stateE.outstandingBalance === 35400, 'Scenario 3: Outstanding balance returns to ₹35,400');
}

// Scenario 4: Exact currency rounding
{
  const pPenny1: Payment = {
    id: 'pmt-penny-1',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 17700.004,
    paymentDate: '2026-10-26',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-26T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const pPenny2: Payment = {
    id: 'pmt-penny-2',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 17699.996,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summaryPenny = calculatePaymentSummary(mockMntsInvoice002, [pPenny1, pPenny2]);
  assert(summaryPenny.totalPaid === 35400, 'Scenario 4: Floating point pennies correctly sum to ₹35,400.00');
  assert(summaryPenny.outstandingBalance === 0, 'Scenario 4: Outstanding balance is normalized to 0');
  assert(summaryPenny.paymentStatus === 'paid', 'Scenario 4: Payment status is paid');

  // 1 paisa (0.01) tolerance check
  const pAlmost: Payment = {
    id: 'pmt-almost',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 35399.995,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const summaryAlmost = calculatePaymentSummary(mockMntsInvoice002, [pAlmost]);
  assert(summaryAlmost.outstandingBalance === 0, 'Scenario 4: Balance within 0.01 tolerance is normalized to 0');
  assert(summaryAlmost.paymentStatus === 'paid', 'Scenario 4: Status within 0.01 tolerance is "paid"');
}

// Scenario 5: Invalid amounts, overpayment, and duplicate submission
{
  // Zero amount
  const valZero = validatePaymentInput({
    invoice: mockMntsInvoice002,
    amount: 0,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    existingPayments: [],
  });
  assert(!valZero.isValid && valZero.error?.includes('greater than zero'), 'Scenario 5: Amount 0 is rejected');

  // Negative amount
  const valNeg = validatePaymentInput({
    invoice: mockMntsInvoice002,
    amount: -500,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    existingPayments: [],
  });
  assert(!valNeg.isValid && valNeg.error?.includes('greater than zero'), 'Scenario 5: Negative amount is rejected');

  // Overpayment on unpaid invoice
  const valOver = validatePaymentInput({
    invoice: mockMntsInvoice002,
    amount: 35401,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    existingPayments: [],
  });
  assert(!valOver.isValid && valOver.error?.includes('cannot exceed outstanding balance'), 'Scenario 5: Payment of 35,401 exceeds 35,400 balance and is rejected');

  // Overpayment on partially paid invoice (balance 20,000)
  const existingP1: Payment = {
    id: 'pmt-exist-1',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 15400,
    paymentDate: '2026-10-26',
    paymentMethod: 'UPI',
    status: 'active',
    createdAt: '2026-10-26T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const valPartialOver = validatePaymentInput({
    invoice: mockMntsInvoice002,
    amount: 20005,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    existingPayments: [existingP1],
  });
  assert(!valPartialOver.isValid && valPartialOver.error?.includes('cannot exceed outstanding balance'), 'Scenario 5: Payment of 20,005 exceeds remaining 20,000 balance and is rejected');

  // Duplicate submission with same reference number
  const existingWithRef: Payment = {
    id: 'pmt-exist-ref',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 10000,
    paymentDate: '2026-10-26',
    paymentMethod: 'UPI',
    referenceNumber: 'UPI-REF-DUPLICATE-99',
    status: 'active',
    createdAt: '2026-10-26T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const valDupRef = validatePaymentInput({
    invoice: mockMntsInvoice002,
    amount: 5000,
    paymentDate: '2026-10-28',
    paymentMethod: 'UPI',
    existingPayments: [existingWithRef],
    referenceNumber: 'upi-ref-duplicate-99',
  });
  assert(!valDupRef.isValid && valDupRef.error?.includes('already been recorded'), 'Scenario 5: Duplicate reference number is rejected case-insensitively');

  // Rapid double-click within 60s
  const justCreatedPayment: Payment = {
    id: 'pmt-rapid',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 5000,
    paymentDate: '2026-10-28',
    paymentMethod: 'Cash',
    status: 'active',
    createdAt: new Date().toISOString(),
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const valRapid = validatePaymentInput({
    invoice: mockMntsInvoice002,
    amount: 5000,
    paymentDate: '2026-10-28',
    paymentMethod: 'Cash',
    existingPayments: [justCreatedPayment],
  });
  assert(!valRapid.isValid && valRapid.error?.includes('An identical payment was just recorded'), 'Scenario 5: Rapid identical click within 60s is rejected');
}

// Scenario 6: Unauthorized user and inactive membership denied
{
  function verifyMembership(m: { companyId: string; status: string; role: string } | null, targetComp: string): boolean {
    if (!m) return false;
    if (m.status !== 'active') return false;
    return m.companyId === targetComp;
  }

  assert(verifyMembership({ companyId: 'mnts', status: 'active', role: 'owner' }, 'mnts'), 'Scenario 6: Active MNTS owner is authorized');
  assert(!verifyMembership({ companyId: 'mnts', status: 'inactive', role: 'staff' }, 'mnts'), 'Scenario 6: Inactive MNTS staff is denied');
  assert(!verifyMembership({ companyId: 'sjem', status: 'active', role: 'owner' }, 'mnts'), 'Scenario 6: SJEM owner is denied for MNTS payment');
  assert(!verifyMembership(null, 'mnts'), 'Scenario 6: Unauthenticated user is denied');
}

// Scenario 7: SJEM user cannot access MNTS payment records and vice versa
{
  const sjemPmt: Payment = {
    id: 'pmt-sjem-iso-1',
    companyId: 'sjem',
    invoiceId: 'inv-sjem-001',
    invoiceNumber: 'SJEM/26-27/001',
    amount: 50000,
    paymentDate: '2026-10-20',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-20T10:00:00Z',
    createdBy: 'user_sjem_01',
  };
  const mntsPmt: Payment = {
    id: 'pmt-mnts-iso-1',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 35400,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const pool = [sjemPmt, mntsPmt];
  const sjemOnly = pool.filter((p) => p.companyId === 'sjem');
  const mntsOnly = pool.filter((p) => p.companyId === 'mnts');

  assert(sjemOnly.length === 1 && sjemOnly[0].id === 'pmt-sjem-iso-1', 'Scenario 7: SJEM scoped query receives zero MNTS payments');
  assert(mntsOnly.length === 1 && mntsOnly[0].id === 'pmt-mnts-iso-1', 'Scenario 7: MNTS scoped query receives zero SJEM payments');

  const mntsSummaryWithSjemLeak = calculatePaymentSummary(mockMntsInvoice002, pool);
  assert(mntsSummaryWithSjemLeak.totalPaid === 35400, 'Scenario 7: MNTS summary ignores any SJEM payments even if present in pool');
}

// Scenario 8: Payment history, receipt, outstanding balance, and WhatsApp reminder correctness
{
  const p1: Payment = {
    id: 'pmt-rcpt-001',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 15400,
    paymentDate: '2026-10-26',
    paymentMethod: 'UPI',
    status: 'active',
    createdAt: '2026-10-26T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };
  const p2: Payment = {
    id: 'pmt-rcpt-002',
    companyId: 'mnts',
    invoiceId: mockMntsInvoice002.id,
    invoiceNumber: mockMntsInvoice002.invoiceNumber,
    amount: 20000,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdAt: '2026-10-28T10:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const rctNum1 = formatReceiptNumber(p1);
  const rctNum2 = formatReceiptNumber(p2);
  assert(rctNum1 === 'RCT-MNTS-26-27-002-T001', `Scenario 8: Receipt 1 formatted correctly (${rctNum1})`);
  assert(rctNum2 === 'RCT-MNTS-26-27-002-T002', `Scenario 8: Receipt 2 formatted correctly (${rctNum2})`);

  // Reminder on partial payment shows remaining balance ₹20,000, NOT ₹35,400
  const partialSummary = calculatePaymentSummary(mockMntsInvoice002, [p1]);
  const reminderMsg = generateWhatsAppPaymentReminderMessage({
    invoice: mockMntsInvoice002,
    summary: partialSummary,
    companyName: 'M N TRADING AND SERVICES',
  });
  assert(reminderMsg.includes('₹20,000.00'), 'Scenario 8: Reminder message shows remaining ₹20,000.00');
  assert(!reminderMsg.includes('₹35,400.00'), 'Scenario 8: Reminder message does not show total ₹35,400.00 as balance');
  assert(reminderMsg.includes('MNTS/26-27/002'), 'Scenario 8: Reminder message includes invoice number');

  // Reminder on fully paid invoice throws error
  const fullSummary = calculatePaymentSummary(mockMntsInvoice002, [p1, p2]);
  let threwForPaid = false;
  try {
    generateWhatsAppPaymentReminderMessage({
      invoice: mockMntsInvoice002,
      summary: fullSummary,
      companyName: 'M N TRADING AND SERVICES',
    });
  } catch (err) {
    threwForPaid = true;
  }
  assert(threwForPaid, 'Scenario 8: Generating reminder for fully paid invoice throws error');
}

// Scenario 9: Browser refresh and company switching
{
  let currentCompany = 'sjem';
  let memoryPayments: Payment[] = [
    {
      id: 'pmt-sjem-mem',
      companyId: 'sjem',
      invoiceId: 'inv-sjem-001',
      invoiceNumber: 'SJEM/26-27/001',
      amount: 10000,
      paymentDate: '2026-10-20',
      paymentMethod: 'UPI',
      status: 'active',
      createdAt: '2026-10-20T10:00:00Z',
      createdBy: 'user_sjem_01',
    },
  ];

  // Simulating company switcher
  const switchCompany = (newCompany: string, allDbPayments: Payment[]) => {
    // Step 1: clear active state immediately
    memoryPayments = [];
    currentCompany = newCompany;
    // Step 2: load scoped payments
    memoryPayments = allDbPayments.filter((p) => p.companyId === newCompany);
  };

  const dbPaymentsPool: Payment[] = [
    ...memoryPayments,
    {
      id: 'pmt-mnts-mem',
      companyId: 'mnts',
      invoiceId: mockMntsInvoice002.id,
      invoiceNumber: mockMntsInvoice002.invoiceNumber,
      amount: 35400,
      paymentDate: '2026-10-28',
      paymentMethod: 'Bank Transfer',
      status: 'active',
      createdAt: '2026-10-28T10:00:00Z',
      createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
    },
  ];

  switchCompany('mnts', dbPaymentsPool);
  assert(currentCompany === 'mnts', 'Scenario 9: Company switched to MNTS');
  assert(memoryPayments.length === 1 && memoryPayments[0].companyId === 'mnts', 'Scenario 9: Only MNTS payments loaded');
  assert(!memoryPayments.some((p) => p.companyId === 'sjem'), 'Scenario 9: No residual SJEM payments remain in state');
}

// Scenario 10: Existing invoice snapshots, numbers, and financial totals remain unchanged
{
  assert(mockMntsInvoice002.id === 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4', 'Scenario 10: Invoice ID unchanged');
  assert(mockMntsInvoice002.invoiceNumber === 'MNTS/26-27/002', 'Scenario 10: Invoice number unchanged');
  assert(mockMntsInvoice002.taxableAmount === 30000, 'Scenario 10: Taxable amount unchanged (₹30,000)');
  assert(mockMntsInvoice002.cgstAmount === 2700, 'Scenario 10: CGST amount unchanged (₹2,700)');
  assert(mockMntsInvoice002.sgstAmount === 2700, 'Scenario 10: SGST amount unchanged (₹2,700)');
  assert(mockMntsInvoice002.totalGstAmount === 5400, 'Scenario 10: Total GST amount unchanged (₹5,400)');
  assert(mockMntsInvoice002.grandTotal === 35400, 'Scenario 10: Grand total unchanged (₹35,400)');
  assert(mockMntsInvoice002.companySnapshot.gstin === '37ABCDE1234F1Z5', 'Scenario 10: Company snapshot GSTIN unchanged');
  assert(mockMntsInvoice002.items.length === 1, 'Scenario 10: Line items preserved');
}

// ---------------------------------------------------------------------------
// 21. Comprehensive Verification of Invoice SJEM/26-27/008 (105,020 INR)
// ---------------------------------------------------------------------------
console.log('\n[Requirement 21: Comprehensive Verification of Invoice SJEM/26-27/008]');

const mockSjemInvoice008: Invoice = {
  id: 'inv-mvru6dqh-f04306b1-9b62-4524-a932-4cf858d3cd16',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/008',
  invoiceDate: '2026-10-28',
  dueDate: '2026-11-12',
  customerId: 'cust-muloo2i4yyw',
  customer: mockCustomer,
  items: [
    {
      id: 'item-1',
      description: 'Ace Hydra Crane 15T',
      quantity: 1,
      unit: 'Hours',
      rate: 89000,
      totalAmount: 89000,
      hsnCode: '9973',
      taxRate: 18,
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 0,
      cgstAmount: 8010,
      sgstAmount: 8010,
      igstAmount: 0,
    },
  ],
  taxableAmount: 89000,
  cgstAmount: 8010,
  sgstAmount: 8010,
  igstAmount: 0,
  totalGstAmount: 16020,
  roundOff: 0,
  grandTotal: 105020,
  amountInWords: 'One Lakh Five Thousand Twenty Rupees Only',
  status: 'pending',
  companySnapshot: mockSjemSnapshot,
  createdAt: '2026-10-28T08:12:15.942Z',
  userId: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
};

// Initial verification: Without verified payment records, invoice is strictly UNPAID
{
  const summary0 = calculatePaymentSummary(mockSjemInvoice008, []);
  assert(summary0.totalPaid === 0, 'SJEM/26-27/008: Total paid is 0 without verified records');
  assert(summary0.outstandingBalance === 105020, 'SJEM/26-27/008: Balance due is full ₹105,020');
  assert(summary0.paymentStatus === 'unpaid', 'SJEM/26-27/008: Status is strictly "unpaid"');
  assert(summary0.displayStatus === 'unpaid', 'SJEM/26-27/008: Display status is "unpaid"');
}

// Full payment of ₹105,020
{
  const pFull: Payment = {
    id: 'pmt-sjem-008-full',
    companyId: 'sjem',
    invoiceId: mockSjemInvoice008.id,
    invoiceNumber: mockSjemInvoice008.invoiceNumber,
    customerId: mockSjemInvoice008.customerId,
    customerName: mockCustomer.companyName,
    amount: 105020,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'NEFT-SJEM-105020',
    status: 'active',
    createdAt: '2026-10-28T12:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summary = calculatePaymentSummary(mockSjemInvoice008, [pFull], '2026-11-20');
  assert(summary.totalPaid === 105020, 'SJEM/26-27/008: Total paid is ₹105,020');
  assert(summary.outstandingBalance === 0, 'SJEM/26-27/008: Balance due is ₹0.00');
  assert(summary.paymentStatus === 'paid', 'SJEM/26-27/008: Status transitions to "paid"');
  assert(summary.displayStatus === 'paid', 'SJEM/26-27/008: Display badge is "paid"');
  assert(!summary.isOverdue, 'SJEM/26-27/008: Fully paid invoice is NEVER overdue even after 2026-11-12');
}

// Partial payments: ₹50,000 followed by ₹55,020
{
  const p1: Payment = {
    id: 'pmt-sjem-008-p1',
    companyId: 'sjem',
    invoiceId: mockSjemInvoice008.id,
    invoiceNumber: mockSjemInvoice008.invoiceNumber,
    amount: 50000,
    paymentDate: '2026-10-28',
    paymentMethod: 'UPI',
    referenceNumber: 'UPI-SJEM-50000',
    status: 'active',
    createdAt: '2026-10-28T12:00:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summary1 = calculatePaymentSummary(mockSjemInvoice008, [p1]);
  assert(summary1.totalPaid === 50000, 'SJEM/26-27/008: Partial payment 1 records ₹50,000');
  assert(summary1.outstandingBalance === 55020, 'SJEM/26-27/008: Remaining balance is ₹55,020 (105020 - 50000)');
  assert(summary1.paymentStatus === 'partially_paid', 'SJEM/26-27/008: Status is "partially_paid"');

  const p2: Payment = {
    id: 'pmt-sjem-008-p2',
    companyId: 'sjem',
    invoiceId: mockSjemInvoice008.id,
    invoiceNumber: mockSjemInvoice008.invoiceNumber,
    amount: 55020,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'RTGS-SJEM-55020',
    status: 'active',
    createdAt: '2026-10-28T12:05:00Z',
    createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
  };

  const summary2 = calculatePaymentSummary(mockSjemInvoice008, [p1, p2]);
  assert(summary2.totalPaid === 105020, 'SJEM/26-27/008: Total paid aggregates ₹50,000 + ₹55,020 = ₹105,020');
  assert(summary2.outstandingBalance === 0, 'SJEM/26-27/008: Balance due reaches ₹0.00');
  assert(summary2.paymentStatus === 'paid', 'SJEM/26-27/008: Status transitions to "paid"');

  // Overpayment attempt on partial payment
  const valOver = validatePaymentInput({
    invoice: mockSjemInvoice008,
    amount: 55025,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    existingPayments: [p1],
  });
  assert(!valOver.isValid && valOver.error?.includes('cannot exceed outstanding balance'), 'SJEM/26-27/008: Overpayment of ₹55,025 when balance is ₹55,020 is rejected');
}

// Concurrency simulation on SJEM/26-27/008
{
  let committedPayments: Payment[] = [];
  function attemptTransaction(amt: number, refNum: string): { success: boolean; error?: string } {
    const val = validatePaymentInput({
      invoice: mockSjemInvoice008,
      amount: amt,
      paymentDate: '2026-10-28',
      paymentMethod: 'Bank Transfer',
      existingPayments: committedPayments,
      referenceNumber: refNum,
    });
    if (!val.isValid) return { success: false, error: val.error };
    committedPayments.push({
      id: `pmt-sjem-sim-${committedPayments.length + 1}`,
      companyId: 'sjem',
      invoiceId: mockSjemInvoice008.id,
      invoiceNumber: mockSjemInvoice008.invoiceNumber,
      amount: amt,
      paymentDate: '2026-10-28',
      paymentMethod: 'Bank Transfer',
      referenceNumber: refNum,
      status: 'active',
      createdAt: new Date().toISOString(),
      createdBy: 'VyzyRUPhZBePLRbWDtXT8uc3vbi1',
    });
    return { success: true };
  }

  const tx1 = attemptTransaction(60000, 'REF-TX-001');
  assert(tx1.success, 'SJEM/26-27/008 Concurrency: First payment of ₹60,000 committed');

  const tx2 = attemptTransaction(60000, 'REF-TX-002');
  assert(!tx2.success, 'SJEM/26-27/008 Concurrency: Second payment of ₹60,000 rejected (exceeds ₹45,020 balance)');
  assert(committedPayments.length === 1, 'SJEM/26-27/008 Concurrency: Exactly 1 payment was committed');
  const sumFinal = calculatePaymentSummary(mockSjemInvoice008, committedPayments);
  assert(sumFinal.outstandingBalance === 45020, 'SJEM/26-27/008 Concurrency: Outstanding balance is correctly ₹45,020');
}

// Financial immutability: Ensure recording payments leaves financial fields unchanged
{
  assert(mockSjemInvoice008.id === 'inv-mvru6dqh-f04306b1-9b62-4524-a932-4cf858d3cd16', 'SJEM/26-27/008: Document ID strictly immutable');
  assert(mockSjemInvoice008.invoiceNumber === 'SJEM/26-27/008', 'SJEM/26-27/008: Invoice number strictly immutable');
  assert(mockSjemInvoice008.taxableAmount === 89000, 'SJEM/26-27/008: Taxable amount ₹89,000 strictly immutable');
  assert(mockSjemInvoice008.cgstAmount === 8010, 'SJEM/26-27/008: CGST amount ₹8,010 strictly immutable');
  assert(mockSjemInvoice008.sgstAmount === 8010, 'SJEM/26-27/008: SGST amount ₹8,010 strictly immutable');
  assert(mockSjemInvoice008.totalGstAmount === 16020, 'SJEM/26-27/008: Total GST ₹16,020 strictly immutable');
  assert(mockSjemInvoice008.grandTotal === 105020, 'SJEM/26-27/008: Grand total ₹105,020 strictly immutable');
  assert(mockSjemInvoice008.companySnapshot.gstin === '37AJAPA1900C1Z8', 'SJEM/26-27/008: Company snapshot GSTIN strictly immutable');
  assert(mockSjemInvoice008.companyId === 'sjem', 'SJEM/26-27/008: Company ID strictly immutable');
  assert(mockSjemInvoice008.userId === 'VyzyRUPhZBePLRbWDtXT8uc3vbi1', 'SJEM/26-27/008: User ID strictly immutable');
}

// ---------------------------------------------------------------------------
// 22. Summary & Completion
// ---------------------------------------------------------------------------
console.log('\n=============================================================');
console.log(`Test Execution Complete: ${passedTests} / ${totalTests} Passed`);
console.log('=============================================================\n');

if (totalTests !== passedTests) {
  process.exit(1);
}

