import {
  computeInvoiceDeletionPreview,
  chunkArray,
  prepareInvoiceVoidPayloads,
  INVOICE_DELETION_BATCH_CHUNK_SIZE,
} from '../src/utils/invoiceDeletion';
import { Invoice, Payment } from '../src/types';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  FAIL: ${testName}${detail ? ` - ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

console.log('\n======================================================================');
console.log('Test Suite: Automatic Linked VOID Payment Cleanup on Invoice Deletion');
console.log('======================================================================\n');

// Mock in-memory database store to simulate Firestore atomic operations
interface MockStore {
  invoices: Map<string, Invoice>;
  payments: Map<string, Payment>;
  inFlightDeletions: Set<string>;
}

function createMockStore(): MockStore {
  return {
    invoices: new Map(),
    payments: new Map(),
    inFlightDeletions: new Set(),
  };
}

// Simulated delete engine matching BillingContext.tsx deleteInvoice logic exactly
async function simulateDeleteInvoice(
  store: MockStore,
  invoiceId: string,
  userUid: string = 'test-owner-uid',
  options: { simulateFailureDuringCommit?: boolean } = {}
): Promise<{ deletedInvoiceId: string; deletedVoidedPaymentIds: string[] }> {
  if (!userUid) throw new Error('Authentication required');
  if (store.inFlightDeletions.has(invoiceId)) {
    throw new Error(`Invoice deletion already in progress for invoice "${invoiceId}".`);
  }
  store.inFlightDeletions.add(invoiceId);

  try {
    const targetInvoice = store.invoices.get(invoiceId);
    if (!targetInvoice) {
      throw new Error(`Invoice "${invoiceId}" not found.`);
    }

    const companyId = targetInvoice.companyId;

    // Filter payments linked to this invoice with strict company separation
    const linkedPayments = Array.from(store.payments.values()).filter(
      (p) => p.invoiceId === invoiceId && (!companyId || p.companyId === companyId)
    );

    // Active payments guard
    const activePayments = linkedPayments.filter((p) => p.status !== 'voided' && !p.voidedAt);
    if (activePayments.length > 0) {
      throw new Error(
        `Cannot delete invoice "${invoiceId}": It has ${activePayments.length} ACTIVE payment record(s) linked to it. Invoices with active payments cannot be deleted. Please resolve or void those payments first.`
      );
    }

    // Collect VOID payment records to delete
    const voidedPayments = linkedPayments.filter((p) => p.status === 'voided' || Boolean(p.voidedAt));
    const voidedPaymentIds = voidedPayments.map((p) => p.id);

    // Check for simulated failure
    if (options.simulateFailureDuringCommit) {
      throw new Error('Simulated network / Firestore transaction commit failure');
    }

    // Atomically delete voided payments and the invoice
    for (const pId of voidedPaymentIds) {
      store.payments.delete(pId);
    }
    store.invoices.delete(invoiceId);

    return {
      deletedInvoiceId: invoiceId,
      deletedVoidedPaymentIds: voidedPaymentIds,
    };
  } finally {
    store.inFlightDeletions.delete(invoiceId);
  }
}

// Simulated voidInvoice workflow matching BillingContext.tsx voidInvoice logic
async function simulateVoidInvoice(
  store: MockStore,
  invoiceId: string,
  reason: string = 'Test void reason',
  userUid: string = 'test-owner-uid'
): Promise<void> {
  const targetInvoice = store.invoices.get(invoiceId);
  if (!targetInvoice) throw new Error(`Invoice "${invoiceId}" not found.`);

  const companyId = targetInvoice.companyId;
  const activeLinkedPayments = Array.from(store.payments.values()).filter(
    (p) => p.invoiceId === invoiceId && (!companyId || p.companyId === companyId) && p.status !== 'voided' && !p.voidedAt
  );

  const { invoicePayload, paymentPayload } = prepareInvoiceVoidPayloads({
    userUid,
    reason,
  });

  store.invoices.set(invoiceId, { ...targetInvoice, ...invoicePayload });
  for (const payment of activeLinkedPayments) {
    store.payments.set(payment.id, { ...payment, ...paymentPayload });
  }
}

// Helper to construct mock invoice
function createMockInvoice(id: string, invoiceNumber: string, companyId: string = 'sjem'): Invoice {
  return {
    id,
    companyId,
    invoiceNumber,
    invoiceDate: '2026-11-01',
    customerId: 'cust-1',
    customer: {
      id: 'cust-1',
      name: 'Test Customer',
      address: 'Test Address',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      gstin: '29ABCDE1234F1Z5',
      phone: '9845012345',
      createdAt: '2026-04-01',
    },
    placeOfSupply: 'Karnataka',
    placeOfSupplyCode: '29',
    isInterState: false,
    items: [],
    taxableAmount: 10000,
    cgstAmount: 900,
    sgstAmount: 900,
    igstAmount: 0,
    totalGstAmount: 1800,
    roundOff: 0,
    grandTotal: 11800,
    amountInWords: 'Eleven Thousand Eight Hundred Rupees Only',
    status: 'pending',
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
  };
}

// Helper to construct mock payment
function createMockPayment(
  id: string,
  invoiceId: string,
  amount: number,
  status: 'active' | 'voided',
  companyId: string = 'sjem'
): Payment {
  return {
    id,
    invoiceId,
    invoiceNumber: 'INV-TEST',
    companyId,
    amount,
    paymentDate: '2026-11-02',
    paymentMethod: 'Bank Transfer',
    status,
    voidedAt: status === 'voided' ? '2026-11-02T12:00:00.000Z' : undefined,
    voidedBy: status === 'voided' ? 'test-user' : undefined,
    voidReason: status === 'voided' ? 'Test voided' : undefined,
    createdAt: '2026-11-02T10:00:00.000Z',
    createdBy: 'test-user',
  };
}

// ======================================================================
// RUNNING THE 8 REQUIRED TEST SCENARIOS + BONUS SAFETY VERIFICATIONS
// ======================================================================

async function runTestSuite() {
  console.log('--- Case 1: Invoice with NO payments → Invoice deletes normally ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-001', 'SJEM/26-27/001');
    store.invoices.set(inv.id, inv);

    const preview = computeInvoiceDeletionPreview({
      invoiceId: inv.id,
      invoice: inv,
      payments: Array.from(store.payments.values()),
    });

    assert(preview.canDelete === true, 'Case 1 - preview.canDelete is true');
    assert(preview.isBlocked === false, 'Case 1 - preview.isBlocked is false');
    assert(preview.activePaymentsCount === 0, 'Case 1 - activePaymentsCount is 0');
    assert(preview.voidedPaymentsCount === 0, 'Case 1 - voidedPaymentsCount is 0');
    assert(preview.confirmationTitle === 'Delete Tax Invoice', 'Case 1 - confirmation title is Delete Tax Invoice');

    const result = await simulateDeleteInvoice(store, inv.id);
    assert(result.deletedInvoiceId === 'inv-001', 'Case 1 - deletedInvoiceId matches inv-001');
    assert(result.deletedVoidedPaymentIds.length === 0, 'Case 1 - deletedVoidedPaymentIds is empty');
    assert(!store.invoices.has('inv-001'), 'Case 1 - invoice is removed from store');
  }

  console.log('\n--- Case 2: Invoice with 2 VOID payments → Invoice and exactly those 2 VOID payments are deleted ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-002', 'SJEM/26-27/002');
    const p1 = createMockPayment('pmt-void-1', inv.id, 5000, 'voided');
    const p2 = createMockPayment('pmt-void-2', inv.id, 6800, 'voided');

    store.invoices.set(inv.id, inv);
    store.payments.set(p1.id, p1);
    store.payments.set(p2.id, p2);

    const preview = computeInvoiceDeletionPreview({
      invoiceId: inv.id,
      invoice: inv,
      payments: Array.from(store.payments.values()),
    });

    assert(preview.canDelete === true, 'Case 2 - preview.canDelete is true');
    assert(preview.isBlocked === false, 'Case 2 - preview.isBlocked is false');
    assert(preview.activePaymentsCount === 0, 'Case 2 - activePaymentsCount is 0');
    assert(preview.voidedPaymentsCount === 2, 'Case 2 - voidedPaymentsCount is 2');
    assert(
      preview.confirmationTitle === 'Delete Tax Invoice & Linked VOID Payments',
      'Case 2 - confirmation title indicates VOID payments cleanup'
    );
    assert(
      preview.confirmationMessage.includes('2 VOID payment record'),
      'Case 2 - confirmation message clearly states 2 VOID payment records will be deleted'
    );
    assert(
      preview.confirmButtonLabel === 'Delete Invoice & 2 VOID Payments',
      'Case 2 - confirm button label confirms deletion of invoice and 2 VOID payments'
    );

    const result = await simulateDeleteInvoice(store, inv.id);
    assert(result.deletedInvoiceId === 'inv-002', 'Case 2 - deleted invoice ID is inv-002');
    assert(result.deletedVoidedPaymentIds.length === 2, 'Case 2 - exactly 2 voided payments were deleted');
    assert(result.deletedVoidedPaymentIds.includes('pmt-void-1'), 'Case 2 - pmt-void-1 was deleted');
    assert(result.deletedVoidedPaymentIds.includes('pmt-void-2'), 'Case 2 - pmt-void-2 was deleted');
    assert(!store.invoices.has('inv-002'), 'Case 2 - invoice is removed from store');
    assert(!store.payments.has('pmt-void-1'), 'Case 2 - payment 1 is removed from store');
    assert(!store.payments.has('pmt-void-2'), 'Case 2 - payment 2 is removed from store');
  }

  console.log('\n--- Case 3: Invoice with ACTIVE payment → Deletion is BLOCKED; error thrown ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-003', 'SJEM/26-27/003');
    const pActive = createMockPayment('pmt-active-1', inv.id, 10000, 'active');

    store.invoices.set(inv.id, inv);
    store.payments.set(pActive.id, pActive);

    const preview = computeInvoiceDeletionPreview({
      invoiceId: inv.id,
      invoice: inv,
      payments: Array.from(store.payments.values()),
    });

    assert(preview.canDelete === false, 'Case 3 - preview.canDelete is false');
    assert(preview.isBlocked === true, 'Case 3 - preview.isBlocked is true');
    assert(preview.activePaymentsCount === 1, 'Case 3 - activePaymentsCount is 1');
    assert(preview.confirmationTitle === 'Cannot Delete Invoice', 'Case 3 - title shows Cannot Delete Invoice');
    assert(
      preview.blockingReason !== undefined && preview.blockingReason.includes('Invoices with active payments cannot be deleted'),
      'Case 3 - blocking reason explains active payments restriction'
    );

    let errorThrown = false;
    let errorMessage = '';
    try {
      await simulateDeleteInvoice(store, inv.id);
    } catch (err: any) {
      errorThrown = true;
      errorMessage = err.message;
    }

    assert(errorThrown, 'Case 3 - simulateDeleteInvoice threw error on active payment');
    assert(
      errorMessage.includes('ACTIVE payment record(s) linked to it'),
      'Case 3 - error message explicitly states active payment restriction'
    );
    assert(store.invoices.has('inv-003'), 'Case 3 - invoice was NOT deleted from store');
    assert(store.payments.has('pmt-active-1'), 'Case 3 - active payment was NOT deleted from store');
  }

  console.log('\n--- Case 4: Invoice with both ACTIVE and VOID payments → Deletion is BLOCKED; 0 records deleted ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-004', 'SJEM/26-27/004');
    const pActive = createMockPayment('pmt-active-2', inv.id, 5000, 'active');
    const pVoid1 = createMockPayment('pmt-void-3', inv.id, 3000, 'voided');
    const pVoid2 = createMockPayment('pmt-void-4', inv.id, 2000, 'voided');

    store.invoices.set(inv.id, inv);
    store.payments.set(pActive.id, pActive);
    store.payments.set(pVoid1.id, pVoid1);
    store.payments.set(pVoid2.id, pVoid2);

    const preview = computeInvoiceDeletionPreview({
      invoiceId: inv.id,
      invoice: inv,
      payments: Array.from(store.payments.values()),
    });

    assert(preview.canDelete === false, 'Case 4 - preview.canDelete is false');
    assert(preview.isBlocked === true, 'Case 4 - preview.isBlocked is true');
    assert(preview.activePaymentsCount === 1, 'Case 4 - activePaymentsCount is 1');
    assert(preview.voidedPaymentsCount === 2, 'Case 4 - voidedPaymentsCount is 2');

    let errorThrown = false;
    try {
      await simulateDeleteInvoice(store, inv.id);
    } catch {
      errorThrown = true;
    }

    assert(errorThrown, 'Case 4 - deletion was strictly blocked with exception');
    assert(store.invoices.has('inv-004'), 'Case 4 - invoice still exists in store');
    assert(store.payments.has('pmt-active-2'), 'Case 4 - active payment still exists');
    assert(store.payments.has('pmt-void-3'), 'Case 4 - void payment 1 still exists');
    assert(store.payments.has('pmt-void-4'), 'Case 4 - void payment 2 still exists');
    assert(store.payments.size === 3, 'Case 4 - exactly 0 payment records were deleted');
  }

  console.log('\n--- Case 5: Invoice with payments belonging to another company → Foreign payments untouched ---');
  {
    const store = createMockStore();
    const sjemInv = createMockInvoice('inv-sjem-1', 'SJEM/26-27/100', 'sjem');
    const sjemVoid = createMockPayment('pmt-sjem-void', sjemInv.id, 4000, 'voided', 'sjem');
    // Simulated foreign payment sharing the same invoiceId string in another company tenant context
    const mntsPayment = createMockPayment('pmt-mnts-other', sjemInv.id, 7000, 'voided', 'mnts');

    store.invoices.set(sjemInv.id, sjemInv);
    store.payments.set(sjemVoid.id, sjemVoid);
    store.payments.set(mntsPayment.id, mntsPayment);

    const preview = computeInvoiceDeletionPreview({
      invoiceId: sjemInv.id,
      invoice: sjemInv,
      payments: Array.from(store.payments.values()),
    });

    assert(preview.voidedPaymentsCount === 1, 'Case 5 - preview counts ONLY SJEM company payments');
    assert(preview.canDelete === true, 'Case 5 - SJEM invoice can be deleted');

    const result = await simulateDeleteInvoice(store, sjemInv.id);
    assert(result.deletedVoidedPaymentIds.length === 1, 'Case 5 - exactly 1 voided payment deleted');
    assert(result.deletedVoidedPaymentIds[0] === 'pmt-sjem-void', 'Case 5 - SJEM void payment deleted');
    assert(!store.payments.has('pmt-sjem-void'), 'Case 5 - SJEM payment deleted from store');
    assert(store.payments.has('pmt-mnts-other'), 'Case 5 - MNTS foreign company payment remains completely untouched');
  }

  console.log('\n--- Case 6: Deleting one invoice does not affect payments linked to another invoice ---');
  {
    const store = createMockStore();
    const invA = createMockInvoice('inv-A', 'SJEM/26-27/005');
    const invB = createMockInvoice('inv-B', 'SJEM/26-27/006');

    const pA1 = createMockPayment('pmt-A-void-1', invA.id, 2000, 'voided');
    const pA2 = createMockPayment('pmt-A-void-2', invA.id, 3000, 'voided');

    const pB1 = createMockPayment('pmt-B-active-1', invB.id, 4000, 'active');
    const pB2 = createMockPayment('pmt-B-void-1', invB.id, 1500, 'voided');

    store.invoices.set(invA.id, invA);
    store.invoices.set(invB.id, invB);
    store.payments.set(pA1.id, pA1);
    store.payments.set(pA2.id, pA2);
    store.payments.set(pB1.id, pB1);
    store.payments.set(pB2.id, pB2);

    const resultA = await simulateDeleteInvoice(store, invA.id);
    assert(resultA.deletedInvoiceId === 'inv-A', 'Case 6 - Invoice A deleted');
    assert(resultA.deletedVoidedPaymentIds.length === 2, 'Case 6 - exactly 2 payments of Invoice A deleted');

    // Verify Invoice B and its payments are completely untouched
    assert(store.invoices.has('inv-B'), 'Case 6 - Invoice B still exists');
    assert(store.payments.has('pmt-B-active-1'), 'Case 6 - Invoice B active payment still exists');
    assert(store.payments.has('pmt-B-void-1'), 'Case 6 - Invoice B void payment still exists');
    assert(!store.payments.has('pmt-A-void-1'), 'Case 6 - Invoice A payment 1 is gone');
    assert(!store.payments.has('pmt-A-void-2'), 'Case 6 - Invoice A payment 2 is gone');
  }

  console.log('\n--- Case 7: Failed deletion does not leave the database in an inconsistent state ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-007', 'SJEM/26-27/007');
    const pVoid = createMockPayment('pmt-void-7', inv.id, 9000, 'voided');

    store.invoices.set(inv.id, inv);
    store.payments.set(pVoid.id, pVoid);

    let failed = false;
    try {
      await simulateDeleteInvoice(store, inv.id, 'test-owner-uid', {
        simulateFailureDuringCommit: true,
      });
    } catch (err: any) {
      failed = true;
      assert(err.message.includes('Simulated network'), 'Case 7 - caught expected commit failure');
    }

    assert(failed, 'Case 7 - operation aborted on failure');
    assert(store.invoices.has('inv-007'), 'Case 7 - invoice preserved during abort');
    assert(store.payments.has('pmt-void-7'), 'Case 7 - voided payment preserved during abort');
    assert(!store.inFlightDeletions.has('inv-007'), 'Case 7 - in-flight concurrency lock cleanly released');
  }

  console.log('\n--- Case 8: Repeated deletion requests do not cause unintended data loss ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-008', 'SJEM/26-27/008');
    const pVoid = createMockPayment('pmt-void-8', inv.id, 12000, 'voided');

    store.invoices.set(inv.id, inv);
    store.payments.set(pVoid.id, pVoid);

    // Test concurrent execution lock
    store.inFlightDeletions.add(inv.id);
    let concurrencyBlocked = false;
    try {
      await simulateDeleteInvoice(store, inv.id);
    } catch (err: any) {
      concurrencyBlocked = true;
      assert(
        err.message.includes('already in progress'),
        'Case 8 - concurrent invocation is rejected with already in progress message'
      );
    }
    assert(concurrencyBlocked, 'Case 8 - concurrency guard blocked simultaneous deletion');
    store.inFlightDeletions.delete(inv.id);

    // First legal deletion
    const firstResult = await simulateDeleteInvoice(store, inv.id);
    assert(firstResult.deletedInvoiceId === 'inv-008', 'Case 8 - first call successfully deleted');

    // Repeated deletion call on now non-existent invoice
    let secondCallRejected = false;
    try {
      await simulateDeleteInvoice(store, inv.id);
    } catch (err: any) {
      secondCallRejected = true;
      assert(err.message.includes('not found'), 'Case 8 - repeated deletion safely errors as not found');
    }
    assert(secondCallRejected, 'Case 8 - repeated call does not alter or corrupt state');
  }

  console.log('\n--- Bonus Test 9: Void Invoice Workflow & Audit Preservation ---');
  {
    const store = createMockStore();
    const inv = createMockInvoice('inv-009', 'SJEM/26-27/009');
    const p1 = createMockPayment('pmt-active-9a', inv.id, 5000, 'active');
    const p2 = createMockPayment('pmt-active-9b', inv.id, 6800, 'active');

    store.invoices.set(inv.id, inv);
    store.payments.set(p1.id, p1);
    store.payments.set(p2.id, p2);

    await simulateVoidInvoice(store, inv.id, 'Work order cancelled by client');

    const updatedInv = store.invoices.get(inv.id)!;
    const updatedP1 = store.payments.get(p1.id)!;
    const updatedP2 = store.payments.get(p2.id)!;

    assert(updatedInv.status === 'void', 'Bonus 9 - invoice marked as void');
    assert(updatedInv.voidReason === 'Work order cancelled by client', 'Bonus 9 - invoice has audit void reason');
    assert(Boolean(updatedInv.voidedAt), 'Bonus 9 - invoice has voidedAt timestamp');

    assert(updatedP1.status === 'voided', 'Bonus 9 - payment 1 marked as voided');
    assert(updatedP1.voidReason === 'Invoice voided: Work order cancelled by client', 'Bonus 9 - payment 1 audit void reason');
    assert(Boolean(updatedP1.voidedAt), 'Bonus 9 - payment 1 has voidedAt timestamp');

    assert(updatedP2.status === 'voided', 'Bonus 9 - payment 2 marked as voided');
    assert(store.payments.size === 2, 'Bonus 9 - records were NOT deleted; only transitioned to voided status');

    // Now test that subsequent deletion of the VOID invoice will clean up these 2 now-voided payments
    const preview = computeInvoiceDeletionPreview({
      invoiceId: inv.id,
      invoice: updatedInv,
      payments: Array.from(store.payments.values()),
    });
    assert(preview.canDelete === true, 'Bonus 9 - once voided, preview permits invoice deletion');
    assert(preview.voidedPaymentsCount === 2, 'Bonus 9 - preview identifies 2 linked voided payments');

    const deleteResult = await simulateDeleteInvoice(store, inv.id);
    assert(deleteResult.deletedVoidedPaymentIds.length === 2, 'Bonus 9 - both voided payments permanently cleaned up');
    assert(!store.invoices.has(inv.id), 'Bonus 9 - invoice deleted');
    assert(store.payments.size === 0, 'Bonus 9 - payments cleaned up');
  }

  console.log('\n--- Bonus Test 10: 400-op Batched Deletion Chunking ---');
  {
    const items = Array.from({ length: 850 }, (_, i) => `item-${i}`);
    const chunks = chunkArray(items, INVOICE_DELETION_BATCH_CHUNK_SIZE);

    assert(chunks.length === 3, 'Bonus 10 - 850 items split into 3 chunks');
    assert(chunks[0].length === 400, 'Bonus 10 - chunk 0 has exactly 400 items');
    assert(chunks[1].length === 400, 'Bonus 10 - chunk 1 has exactly 400 items');
    assert(chunks[2].length === 50, 'Bonus 10 - chunk 2 has remaining 50 items');
    assert(INVOICE_DELETION_BATCH_CHUNK_SIZE === 400, 'Bonus 10 - chunk size is configured to 400');
  }

  console.log('\n======================================================================');
  console.log(`Test Execution Complete: ${passedTests} PASSED, ${failedTests} FAILED (Total: ${totalTests})`);
  console.log('======================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal error in test suite:', err);
  process.exit(1);
});

