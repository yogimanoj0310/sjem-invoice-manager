import { Invoice, Payment, CompanyRole } from '../src/types';
import { calculatePaymentSummary } from '../src/utils/paymentTracking';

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
console.log('Test Suite: Dedicated "Delete VOID Payment" in GST BILLING SITE');
console.log('======================================================================\n');

// Mock in-memory database store
interface MockStore {
  invoices: Map<string, Invoice>;
  payments: Map<string, Payment>;
  memberships: Map<string, { role: CompanyRole; status: 'active' | 'suspended' }>;
  inFlightDeletions: Set<string>;
}

function createMockStore(): MockStore {
  const store: MockStore = {
    invoices: new Map(),
    payments: new Map(),
    memberships: new Map(),
    inFlightDeletions: new Set(),
  };

  // Default test memberships
  store.memberships.set('sjem_owner_uid', { role: 'owner', status: 'active' });
  store.memberships.set('sjem_admin_uid', { role: 'admin', status: 'active' });
  store.memberships.set('sjem_staff_uid', { role: 'staff', status: 'active' });
  store.memberships.set('mnts_owner_uid', { role: 'owner', status: 'active' });
  store.memberships.set('mnts_admin_uid', { role: 'admin', status: 'active' });
  store.memberships.set('mnts_staff_uid', { role: 'staff', status: 'active' });

  return store;
}

// Simulated deleteVoidPayment engine matching BillingContext.tsx deleteVoidPayment logic exactly
async function simulateDeleteVoidPayment(
  store: MockStore,
  paymentId: string,
  user: { uid: string } | null,
  activeCompanyId: string,
  options: { simulatePermissionDenied?: boolean; artificialDelayMs?: number } = {}
): Promise<{ deletedPaymentId: string; invoiceId: string; receiptNumber: string }> {
  if (!user) throw new Error('Authentication required');
  if (store.inFlightDeletions.has(paymentId)) {
    throw new Error(`Payment deletion already in progress for payment "${paymentId}".`);
  }
  store.inFlightDeletions.add(paymentId);

  try {
    if (options.artificialDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.artificialDelayMs));
    }

    if (options.simulatePermissionDenied) {
      const pErr: any = new Error('permission-denied: Missing or insufficient permissions');
      pErr.code = 'permission-denied';
      throw pErr;
    }

    const targetPayment = store.payments.get(paymentId);
    if (!targetPayment) {
      throw new Error(`Payment document "${paymentId}" not found.`);
    }

    // 1. Strict status check: NEVER allow active payments or non-voided payments
    const isVoid =
      targetPayment.status === 'voided' ||
      (targetPayment.status as string) === 'void' ||
      Boolean(targetPayment.voidedAt);

    if (!isVoid || targetPayment.status === 'active') {
      throw new Error(
        `Cannot delete payment "${targetPayment.receiptNumber || paymentId}": Only permanently VOID payments can be deleted. Active payments cannot be deleted.`
      );
    }

    // Role check simulating Firestore rule: hasCompanyRole(companyId, ['owner', 'admin'])
    const companyId = targetPayment.companyId || 'sjem';
    const membershipKey = `${companyId}_${user.uid}`;
    const membership = store.memberships.get(membershipKey);

    if (!membership || membership.status !== 'active' || !['owner', 'admin'].includes(membership.role)) {
      const pErr: any = new Error('Missing or insufficient permissions: Firestore security rules rejected deleting this payment.');
      pErr.code = 'permission-denied';
      throw pErr;
    }

    // 2. Strict company isolation check against active session
    if (targetPayment.companyId && targetPayment.companyId !== activeCompanyId) {
      throw new Error(
        `Cannot delete payment belonging to company "${targetPayment.companyId}". Current active company is "${activeCompanyId}".`
      );
    }

    // 3. Delete only the exact payment record
    store.payments.delete(paymentId);

    return {
      deletedPaymentId: paymentId,
      invoiceId: targetPayment.invoiceId,
      receiptNumber: targetPayment.receiptNumber || paymentId,
    };
  } catch (err: any) {
    const isPermissionDenied =
      err?.code === 'permission-denied' ||
      String(err?.message || '').toLowerCase().includes('permission-denied') ||
      String(err?.message || '').toLowerCase().includes('missing or insufficient permissions');

    if (isPermissionDenied) {
      throw new Error(
        'Missing or insufficient permissions: Firestore security rules rejected deleting this payment. Only authorized company owners and administrators can permanently delete voided payment records.'
      );
    }
    throw err;
  } finally {
    store.inFlightDeletions.delete(paymentId);
  }
}

// Sample mock invoice
function createSampleInvoice(id: string, invoiceNumber: string, companyId: string, grandTotal = 100000): Invoice {
  return {
    id,
    invoiceNumber,
    companyId,
    userId: 'user_test',
    customer: {
      id: 'cust_01',
      name: 'ABC Corp',
      companyName: 'ABC Infrastructure Ltd',
      phone: '9876543210',
      address: 'Industrial Area',
      city: 'Hyderabad',
      state: 'Telangana',
      stateCode: '36',
    },
    items: [
      {
        id: 'item_1',
        description: 'Excavation work',
        quantity: 10,
        rate: 10000,
        taxableAmount: 100000,
        cgstRate: 9,
        sgstRate: 9,
        igstRate: 0,
        cgstAmount: 9000,
        sgstAmount: 9000,
        igstAmount: 0,
        total: 118000,
      },
    ],
    totalTaxableAmount: 100000,
    totalCgstAmount: 9000,
    totalSgstAmount: 9000,
    totalIgstAmount: 0,
    totalGstAmount: 18000,
    grandTotal: 118000,
    totalPaid: 0,
    status: 'pending',
    invoiceDate: '2026-10-15',
    dueDate: '2026-11-15',
    createdAt: '2026-10-15T10:00:00.000Z',
    updatedAt: '2026-10-15T10:00:00.000Z',
  };
}

// Sample mock payment
function createSamplePayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: overrides.id || `pmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceId: overrides.invoiceId || 'inv-sjem-001',
    invoiceNumber: overrides.invoiceNumber || 'SJEM/26-27/001',
    receiptNumber: overrides.receiptNumber || 'RCT-SJEM-26-27-001-T001',
    amount: overrides.amount !== undefined ? overrides.amount : 25000,
    paymentDate: overrides.paymentDate || '2026-10-20',
    paymentMethod: overrides.paymentMethod || 'Bank Transfer',
    status: overrides.status || 'voided',
    companyId: overrides.companyId || 'sjem',
    customerName: overrides.customerName || 'ABC Infrastructure Ltd',
    customerId: overrides.customerId || 'cust_01',
    voidedAt: overrides.status === 'voided' ? (overrides.voidedAt || '2026-10-22T10:00:00.000Z') : undefined,
    voidReason: overrides.status === 'voided' ? (overrides.voidReason || 'Duplicate entry') : undefined,
    createdBy: overrides.createdBy || 'sjem_owner_uid',
    createdAt: '2026-10-20T10:00:00.000Z',
    updatedAt: '2026-10-22T10:00:00.000Z',
    ...overrides,
  };
}

async function runTestSuite() {
  console.log('--- Test Group 1: Role-Based Authorization for VOID Payment Deletion ---');
  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-001', 'SJEM/26-27/001', 'sjem');
    const pmt = createSamplePayment({ id: 'pmt-void-01', invoiceId: inv.id, companyId: 'sjem', status: 'voided' });
    store.invoices.set(inv.id, inv);
    store.payments.set(pmt.id, pmt);

    // 1. Owner can delete VOID payment
    const res = await simulateDeleteVoidPayment(store, 'pmt-void-01', { uid: 'owner_uid' }, 'sjem');
    assert(res.deletedPaymentId === 'pmt-void-01', '1. Owner CAN delete VOID payment');
    assert(!store.payments.has('pmt-void-01'), '1. Payment removed from store');
  }

  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-001', 'SJEM/26-27/001', 'sjem');
    const pmt = createSamplePayment({ id: 'pmt-void-02', invoiceId: inv.id, companyId: 'sjem', status: 'voided' });
    store.invoices.set(inv.id, inv);
    store.payments.set(pmt.id, pmt);

    // 2. Admin can delete VOID payment
    const res = await simulateDeleteVoidPayment(store, 'pmt-void-02', { uid: 'admin_uid' }, 'sjem');
    assert(res.deletedPaymentId === 'pmt-void-02', '2. Admin CAN delete VOID payment');
    assert(!store.payments.has('pmt-void-02'), '2. Payment removed from store by Admin');
  }

  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-001', 'SJEM/26-27/001', 'sjem');
    const pmt = createSamplePayment({ id: 'pmt-void-03', invoiceId: inv.id, companyId: 'sjem', status: 'voided' });
    store.invoices.set(inv.id, inv);
    store.payments.set(pmt.id, pmt);

    // 3. Staff cannot delete VOID payment
    let threw = false;
    try {
      await simulateDeleteVoidPayment(store, 'pmt-void-03', { uid: 'staff_uid' }, 'sjem');
    } catch (e: any) {
      threw = true;
      assert(e.message.includes('Missing or insufficient permissions'), '3. Staff deletion rejected with permission error');
    }
    assert(threw, '3. Staff CANNOT delete VOID payment');
    assert(store.payments.has('pmt-void-03'), '3. Payment preserved in store when staff attempts deletion');
  }

  console.log('\n--- Test Group 2: ACTIVE Payment Deletion Protection ---');
  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-001', 'SJEM/26-27/001', 'sjem');
    const activePmt = createSamplePayment({ id: 'pmt-active-01', invoiceId: inv.id, companyId: 'sjem', status: 'active', voidedAt: undefined });
    store.invoices.set(inv.id, inv);
    store.payments.set(activePmt.id, activePmt);

    // 4. ACTIVE payment deletion is rejected even for owner
    let threw = false;
    try {
      await simulateDeleteVoidPayment(store, 'pmt-active-01', { uid: 'owner_uid' }, 'sjem');
    } catch (e: any) {
      threw = true;
      assert(e.message.includes('Only permanently VOID payments can be deleted'), '4. Active payment error message is explicit');
    }
    assert(threw, '4. ACTIVE payment deletion is rejected strictly');
    assert(store.payments.has('pmt-active-01'), '4. Active payment preserved in store');
  }

  console.log('\n--- Test Group 3: Cross-Company Isolation (SJEM vs MNTS) ---');
  {
    const store = createMockStore();
    const invMnts = createSampleInvoice('inv-mnts-001', 'MNTS/26-27/001', 'mnts');
    const pmtMnts = createSamplePayment({ id: 'pmt-mnts-void-01', invoiceId: invMnts.id, companyId: 'mnts', status: 'voided' });
    store.invoices.set(invMnts.id, invMnts);
    store.payments.set(pmtMnts.id, pmtMnts);

    // 5. SJEM cannot delete MNTS payment
    let threw = false;
    try {
      await simulateDeleteVoidPayment(store, 'pmt-mnts-void-01', { uid: 'owner_uid' }, 'sjem'); // user active in SJEM session
    } catch (e: any) {
      threw = true;
      assert(e.message.includes('Current active company is "sjem"'), '5. Cross-company block message verified');
    }
    assert(threw, '5. SJEM CANNOT delete MNTS payments');
    assert(store.payments.has('pmt-mnts-void-01'), '5. MNTS payment preserved');
  }

  {
    const store = createMockStore();
    const invSjem = createSampleInvoice('inv-sjem-002', 'SJEM/26-27/002', 'sjem');
    const pmtSjem = createSamplePayment({ id: 'pmt-sjem-void-02', invoiceId: invSjem.id, companyId: 'sjem', status: 'voided' });
    store.invoices.set(invSjem.id, invSjem);
    store.payments.set(pmtSjem.id, pmtSjem);

    // 6. MNTS cannot delete SJEM payment
    let threw = false;
    try {
      await simulateDeleteVoidPayment(store, 'pmt-sjem-void-02', { uid: 'owner_uid' }, 'mnts'); // user active in MNTS session
    } catch (e: any) {
      threw = true;
      assert(e.message.includes('Current active company is "mnts"'), '6. Cross-company block message verified');
    }
    assert(threw, '6. MNTS CANNOT delete SJEM payments');
    assert(store.payments.has('pmt-sjem-void-02'), '6. SJEM payment preserved');
  }

  console.log('\n--- Test Group 4: Invoice & Customer Data Preservation ---');
  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-005', 'SJEM/26-27/005', 'sjem', 118000);
    const voidPmt = createSamplePayment({ id: 'pmt-void-05', invoiceId: inv.id, companyId: 'sjem', status: 'voided', amount: 50000 });
    const activePmt = createSamplePayment({ id: 'pmt-active-05', invoiceId: inv.id, companyId: 'sjem', status: 'active', amount: 30000 });
    store.invoices.set(inv.id, inv);
    store.payments.set(voidPmt.id, voidPmt);
    store.payments.set(activePmt.id, activePmt);

    // 7. Deleting VOID payment does NOT delete its invoice
    await simulateDeleteVoidPayment(store, 'pmt-void-05', { uid: 'owner_uid' }, 'sjem');

    assert(store.invoices.has('inv-sjem-005'), '7. Linked invoice is NOT deleted');
    assert(store.payments.has('pmt-active-05'), '7. Active payment for same invoice is NOT deleted');
    assert(!store.payments.has('pmt-void-05'), '7. Voided payment was deleted');

    const invoiceAfter = store.invoices.get('inv-sjem-005')!;
    assert(invoiceAfter.grandTotal === 118000, '7. Invoice grand total remains ₹1,18,000');
    assert(invoiceAfter.totalGstAmount === 18000, '7. Invoice GST calculation remains unchanged');
    assert(invoiceAfter.customer?.companyName === 'ABC Infrastructure Ltd', '7. Customer information preserved intact');
  }

  console.log('\n--- Test Group 5: Dashboard and Reports Ledger Consistency ---');
  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-010', 'SJEM/26-27/010', 'sjem', 118000);
    const pmt1 = createSamplePayment({ id: 'pmt-act-1', invoiceId: inv.id, companyId: 'sjem', status: 'active', amount: 40000 });
    const pmt2 = createSamplePayment({ id: 'pmt-act-2', invoiceId: inv.id, companyId: 'sjem', status: 'active', amount: 20000 });
    const pmtVoid1 = createSamplePayment({ id: 'pmt-vd-1', invoiceId: inv.id, companyId: 'sjem', status: 'voided', amount: 15000 });
    const pmtVoid2 = createSamplePayment({ id: 'pmt-vd-2', invoiceId: inv.id, companyId: 'sjem', status: 'voided', amount: 10000 });

    store.invoices.set(inv.id, inv);
    store.payments.set(pmt1.id, pmt1);
    store.payments.set(pmt2.id, pmt2);
    store.payments.set(pmtVoid1.id, pmtVoid1);
    store.payments.set(pmtVoid2.id, pmtVoid2);

    const paymentsBefore = Array.from(store.payments.values());
    const summaryBefore = calculatePaymentSummary(inv, paymentsBefore);

    const activeCollectedBefore = paymentsBefore
      .filter((p) => p.status === 'active')
      .reduce((sum, p) => sum + p.amount, 0);

    const voidedCountBefore = paymentsBefore.filter((p) => p.status === 'voided').length;
    const voidedAmountBefore = paymentsBefore
      .filter((p) => p.status === 'voided')
      .reduce((sum, p) => sum + p.amount, 0);

    assert(activeCollectedBefore === 60000, '8. Active collected amount before deletion is ₹60,000');
    assert(voidedCountBefore === 2, '8. Voided count before deletion is 2');
    assert(voidedAmountBefore === 25000, '8. Voided amount before deletion is ₹25,000');
    assert(summaryBefore.totalPaid === 60000, '8. Invoice totalPaid before deletion is ₹60,000');
    assert(summaryBefore.outstandingBalance === 58000, '8. Outstanding balance before deletion is ₹58,000');

    // Delete one voided payment: pmt-vd-1 (₹15,000)
    await simulateDeleteVoidPayment(store, 'pmt-vd-1', { uid: 'owner_uid' }, 'sjem');

    const paymentsAfter = Array.from(store.payments.values());
    const summaryAfter = calculatePaymentSummary(inv, paymentsAfter);

    const activeCollectedAfter = paymentsAfter
      .filter((p) => p.status === 'active')
      .reduce((sum, p) => sum + p.amount, 0);

    const voidedCountAfter = paymentsAfter.filter((p) => p.status === 'voided').length;
    const voidedAmountAfter = paymentsAfter
      .filter((p) => p.status === 'voided')
      .reduce((sum, p) => sum + p.amount, 0);

    // 8. Ledger consistency asserts
    assert(activeCollectedAfter === 60000, '8. Active collected amount unchanged (₹60,000)');
    assert(voidedCountAfter === 1, '8. Voided count decremented to 1');
    assert(voidedAmountAfter === 10000, '8. Voided amount reduced to ₹10,000');
    assert(summaryAfter.totalPaid === 60000, '8. Invoice totalPaid strictly unchanged at ₹60,000');
    assert(summaryAfter.outstandingBalance === 58000, '8. Outstanding balance strictly unchanged at ₹58,000');
    assert(summaryAfter.paymentStatus === 'partially_paid', '8. Invoice status remains partially_paid');
  }

  console.log('\n--- Test Group 6: Concurrency / In-Flight Deduplication ---');
  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-020', 'SJEM/26-27/020', 'sjem');
    const pmt = createSamplePayment({ id: 'pmt-rapid-click', invoiceId: inv.id, companyId: 'sjem', status: 'voided' });
    store.invoices.set(inv.id, inv);
    store.payments.set(pmt.id, pmt);

    // 9. Launch first call with delay, then immediate second call
    const firstCall = simulateDeleteVoidPayment(store, 'pmt-rapid-click', { uid: 'owner_uid' }, 'sjem', { artificialDelayMs: 30 });

    let secondCallThrew = false;
    try {
      await simulateDeleteVoidPayment(store, 'pmt-rapid-click', { uid: 'owner_uid' }, 'sjem');
    } catch (e: any) {
      secondCallThrew = true;
      assert(e.message.includes('Payment deletion already in progress'), '9. Concurrency error message is explicit');
    }

    await firstCall;
    assert(secondCallThrew, '9. Rapid concurrent clicks are rejected without duplicating requests');
    assert(!store.payments.has('pmt-rapid-click'), '9. Exactly one deletion succeeded');
  }

  console.log('\n--- Test Group 7: Firestore Permission-Denied Error Handling ---');
  {
    const store = createMockStore();
    const inv = createSampleInvoice('inv-sjem-030', 'SJEM/26-27/030', 'sjem');
    const pmt = createSamplePayment({ id: 'pmt-perm-err', invoiceId: inv.id, companyId: 'sjem', status: 'voided' });
    store.invoices.set(inv.id, inv);
    store.payments.set(pmt.id, pmt);

    // 10. Firestore permission-denied error handling
    let caughtMessage = '';
    try {
      await simulateDeleteVoidPayment(store, 'pmt-perm-err', { uid: 'owner_uid' }, 'sjem', { simulatePermissionDenied: true });
    } catch (e: any) {
      caughtMessage = e.message;
    }

    assert(
      caughtMessage.includes('Missing or insufficient permissions: Firestore security rules rejected deleting this payment.'),
      '10. Firestore permission error clearly explained to user with actionable message'
    );
    assert(
      caughtMessage.includes('Only authorized company owners and administrators can permanently delete voided payment records.'),
      '10. Permission error clarifies owner/admin authorization requirement'
    );
  }

  console.log('\n======================================================================');
  console.log(`Test Execution Complete: ${passedTests} PASSED, ${failedTests} FAILED (Total: ${totalTests})`);
  console.log('======================================================================\n');
}

runTestSuite().catch((err) => {
  console.error('Fatal error running test suite:', err);
  process.exit(1);
});

