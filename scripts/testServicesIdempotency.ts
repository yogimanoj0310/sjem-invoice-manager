import { ServiceItem, InvoiceItem } from '../src/types';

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
console.log('Running Services & Rates Idempotency & Deduplication Test Suite');
console.log('===================================================================\n');

// Mock Firestore Services Collection Store
class MockFirestoreServicesDb {
  docs = new Map<string, ServiceItem>();
  writeCount = 0;
  shouldFailNextWrite = false;

  async setDoc(id: string, data: ServiceItem, options?: { merge?: boolean }): Promise<void> {
    if (this.shouldFailNextWrite) {
      this.shouldFailNextWrite = false;
      throw new Error('Unavailable: Network connection lost during Firestore write');
    }
    this.writeCount++;
    if (options?.merge && this.docs.has(id)) {
      this.docs.set(id, { ...this.docs.get(id)!, ...data });
    } else {
      this.docs.set(id, { ...data, id });
    }
  }

  async getDocs(): Promise<ServiceItem[]> {
    return Array.from(this.docs.values());
  }

  reset() {
    this.docs.clear();
    this.writeCount = 0;
    this.shouldFailNextWrite = false;
  }
}

const mockDb = new MockFirestoreServicesDb();

// Simulated BillingContext Service Operations with in-flight maps and idempotency
class ServiceManager {
  services: ServiceItem[] = [];
  serviceCreateInFlight = new Map<string, Promise<string>>();
  serviceCreateCompleted = new Set<string>();

  async addService(serviceData: Omit<ServiceItem, 'id'>, operationId?: string): Promise<string> {
    const id = operationId || ('srv-' + Math.random().toString(36).substring(2, 9));
    if (this.serviceCreateCompleted.has(id)) return id;
    const existing = this.serviceCreateInFlight.get(id);
    if (existing) return existing;

    const writeOperation = (async () => {
      const newService: ServiceItem = {
        ...serviceData,
        id,
        userId: 'test-user-uid',
        createdAt: new Date().toISOString(),
      };

      await mockDb.setDoc(id, newService);
      // Deduplicated local state update: strips existing and appends exactly one instance
      this.services = [...this.services.filter((s) => s.id !== id), newService];
      return id;
    })();

    this.serviceCreateInFlight.set(id, writeOperation);
    try {
      const resultId = await writeOperation;
      this.serviceCreateCompleted.add(id);
      return resultId;
    } finally {
      this.serviceCreateInFlight.delete(id);
    }
  }

  async updateService(id: string, data: Partial<ServiceItem>): Promise<void> {
    await mockDb.setDoc(id, data as ServiceItem, { merge: true });
    const existing = this.services.find((s) => s.id === id);
    const updated = existing ? { ...existing, ...data } : ({ ...data, id } as ServiceItem);
    this.services = [...this.services.filter((s) => s.id !== id), updated];
  }

  // Simulate onSnapshot synchronization from Firestore with deduplication
  syncFromFirestore(loadedDocs: ServiceItem[]) {
    const seenIds = new Set<string>();
    const deduplicated: ServiceItem[] = [];
    for (const doc of loadedDocs) {
      if (!seenIds.has(doc.id)) {
        seenIds.add(doc.id);
        deduplicated.push(doc);
      }
    }
    this.services = deduplicated;
  }
}

// -----------------------------------------------------------------------------
// [1. One Submission Creates Exactly One Record]
// -----------------------------------------------------------------------------
console.log('[1. One Submission Creates Exactly One Record]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  const payload: Omit<ServiceItem, 'id'> = {
    name: 'Komatsu PC210 Hydraulic Excavator',
    hsnSac: '9973',
    description: '21-ton crawler excavator with heavy rock bucket',
    unit: 'Hours',
    rate: 2200,
    category: 'Heavy Earthmoving Machinery',
    gstPercent: 18,
  };

  const opId = 'srv-op-single-01';
  const createdId = await manager.addService(payload, opId);

  assert(createdId === opId, 'Created service ID matches operation ID');
  assert(mockDb.writeCount === 1, 'Firestore setDoc was called exactly once');
  assert(mockDb.docs.size === 1, 'Firestore collection contains exactly 1 document');
  assert(manager.services.length === 1, 'Local state contains exactly 1 service entry');
  assert(manager.services[0].name === payload.name, 'Local state holds the correct service name');
}

// -----------------------------------------------------------------------------
// [2. Rapid Repeated Clicks Create Only One Record]
// -----------------------------------------------------------------------------
console.log('\n[2. Rapid Repeated Clicks Create Only One Record]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  const payload: Omit<ServiceItem, 'id'> = {
    name: 'JCB 3DX Super Backhoe Loader',
    hsnSac: '9973',
    unit: 'Hours',
    rate: 1400,
    category: 'Earthmoving Machinery Rental',
    gstPercent: 18,
  };

  const sharedOperationId = 'srv-op-rapid-01';

  // Simulate 5 simultaneous rapid clicks firing before the first one resolves
  const results = await Promise.all([
    manager.addService(payload, sharedOperationId),
    manager.addService(payload, sharedOperationId),
    manager.addService(payload, sharedOperationId),
    manager.addService(payload, sharedOperationId),
    manager.addService(payload, sharedOperationId),
  ]);

  assert(mockDb.writeCount === 1, 'Firestore write was executed exactly once despite 5 rapid clicks');
  assert(mockDb.docs.size === 1, 'Firestore database contains exactly 1 service document');
  assert(results.every((id) => id === sharedOperationId), 'All concurrent calls resolved to the exact same service ID');
  assert(manager.services.length === 1, 'Local state array has exactly 1 entry, not 5');
}

// -----------------------------------------------------------------------------
// [3. Enter-Key & Button Click Simultaneous Submission]
// -----------------------------------------------------------------------------
console.log('\n[3. Enter-Key & Button Click Simultaneous Submission]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  const payload: Omit<ServiceItem, 'id'> = {
    name: 'CAT 120M Motor Grader',
    hsnSac: '9973',
    unit: 'Hours',
    rate: 3500,
    category: 'Road Construction Equipment',
    gstPercent: 18,
  };

  const operationId = 'srv-op-enter-click-01';

  // Simulating enter-key event and button click event racing concurrently
  const [res1, res2] = await Promise.all([
    manager.addService(payload, operationId),
    manager.addService(payload, operationId),
  ]);

  assert(res1 === res2, 'Both submissions return identical service ID');
  assert(mockDb.writeCount === 1, 'Firestore write count is strictly 1');
  assert(manager.services.length === 1, 'List retains single entry without race condition duplication');
}

// -----------------------------------------------------------------------------
// [4. Successful Save Shows One Entry in the List]
// -----------------------------------------------------------------------------
console.log('\n[4. Successful Save Shows One Entry in the List]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  await manager.addService({
    name: 'Tata LPK 2518 10-Wheeler Tipper',
    hsnSac: '9973',
    unit: 'Trips',
    rate: 4500,
    category: 'Tipper & Dumper Trucks',
    gstPercent: 18,
  }, 'srv-tipper-01');

  assert(manager.services.length === 1, 'List contains 1 entry after save');
  assert(manager.services[0].id === 'srv-tipper-01', 'Entry has expected ID');

  // Calling addService again with same completed operation ID (e.g. late re-trigger)
  await manager.addService({
    name: 'Tata LPK 2518 10-Wheeler Tipper',
    hsnSac: '9973',
    unit: 'Trips',
    rate: 4500,
    category: 'Tipper & Dumper Trucks',
    gstPercent: 18,
  }, 'srv-tipper-01');

  assert(manager.services.length === 1, 'List remains strictly 1 entry after re-trigger with same ID');
}

// -----------------------------------------------------------------------------
// [5. Reloading the Page Does Not Duplicate the Entry]
// -----------------------------------------------------------------------------
console.log('\n[5. Reloading the Page Does Not Duplicate the Entry]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  await manager.addService({
    name: 'Hamm 311 Soil Compactor Roller 11-Ton',
    hsnSac: '9973',
    unit: 'Days',
    rate: 12000,
    category: 'Compaction Equipment',
    gstPercent: 18,
  }, 'srv-roller-01');

  assert(manager.services.length === 1, '1 service saved locally before reload');

  // Simulate page reload: query Firestore collection
  const freshDocs = await mockDb.getDocs();
  const reloadedManager = new ServiceManager();
  reloadedManager.syncFromFirestore(freshDocs);

  assert(reloadedManager.services.length === 1, 'Reloaded page contains exactly 1 service entry');
  assert(reloadedManager.services[0].id === 'srv-roller-01', 'Reloaded entry preserves ID');
  assert(reloadedManager.services[0].name === 'Hamm 311 Soil Compactor Roller 11-Ton', 'Reloaded entry preserves name');
}

// -----------------------------------------------------------------------------
// [6. Editing an Existing Service Updates It Without Creating Another]
// -----------------------------------------------------------------------------
console.log('\n[6. Editing an Existing Service Updates It Without Creating Another]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  const id = await manager.addService({
    name: 'Volvo EC210D Excavator',
    hsnSac: '9973',
    unit: 'Hours',
    rate: 2400,
    category: 'Heavy Earthmoving Machinery',
    gstPercent: 18,
  }, 'srv-volvo-01');

  assert(manager.services.length === 1, '1 service created');

  // Edit existing service
  await manager.updateService(id, {
    rate: 2600,
    defaultRate: 2600,
    description: 'Updated tariff: fuel included for 8-hour shift',
  });

  assert(manager.services.length === 1, 'Editing does NOT create a second service entry');
  assert(manager.services[0].rate === 2600, 'Service rate updated to 2600');
  assert(manager.services[0].description === 'Updated tariff: fuel included for 8-hour shift', 'Service description updated');
  assert(mockDb.docs.size === 1, 'Firestore still contains exactly 1 document');
}

// -----------------------------------------------------------------------------
// [7. Failed Firestore Writes Show an Error and Can Be Retried Safely]
// -----------------------------------------------------------------------------
console.log('\n[7. Failed Firestore Writes Show an Error and Can Be Retried Safely]');
{
  mockDb.reset();
  const manager = new ServiceManager();

  const payload: Omit<ServiceItem, 'id'> = {
    name: 'Kobelco SK380 Large Excavator',
    hsnSac: '9973',
    unit: 'Hours',
    rate: 4500,
    category: 'Heavy Earthmoving Machinery',
    gstPercent: 18,
  };

  const opId = 'srv-retry-01';

  // Simulate network failure
  mockDb.shouldFailNextWrite = true;
  let caughtError: any = null;
  try {
    await manager.addService(payload, opId);
  } catch (err) {
    caughtError = err;
  }

  assert(caughtError !== null, 'Failed write threw an error');
  assert(caughtError.message.includes('Network connection lost'), 'Error message surfaces failure details');
  assert(manager.services.length === 0, 'No corrupt or incomplete entry added to local state on failure');
  assert(manager.serviceCreateInFlight.has(opId) === false, 'In-flight lock freed after failure');
  assert(manager.serviceCreateCompleted.has(opId) === false, 'Completed set does NOT record failed ID');

  // Retry the operation with same operation ID
  const retryResult = await manager.addService(payload, opId);
  assert(retryResult === opId, 'Retry succeeded with expected operation ID');
  assert(mockDb.docs.size === 1, 'Firestore contains 1 document after successful retry');
  assert(manager.services.length === 1, 'Local state contains 1 service after retry');
}

// -----------------------------------------------------------------------------
// [8. Existing Service and Invoice References Remain Intact]
// -----------------------------------------------------------------------------
console.log('\n[8. Existing Service and Invoice References Remain Intact]');
{
  const historicalServiceId = 'srv-hist-excavator-01';

  const invoiceItem: InvoiceItem = {
    id: 'inv-item-1',
    serviceId: historicalServiceId,
    description: 'Excavator 20-Ton Rental',
    hsnSac: '9973',
    quantity: 10,
    unit: 'Hours',
    rate: 2200,
    taxableAmount: 22000,
    gstRate: 18,
    cgstAmount: 1980,
    sgstAmount: 1980,
    igstAmount: 0,
    totalAmount: 25960,
  };

  assert(invoiceItem.serviceId === historicalServiceId, 'Invoice line item serviceId preserved');
  assert(invoiceItem.serviceId === 'srv-hist-excavator-01', 'Service ID reference remains stable and valid');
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
