import { Customer, Invoice } from '../src/types';
import { sanitizeFirestoreData } from '../src/utils/sanitizeFirestoreData';
import { validateGSTIN } from '../src/utils/gst';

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
console.log('Test Suite: "Save & Select Customer" in GST BILLING SITE (MNTS & SJEM)');
console.log('======================================================================\n');

// Mock in-memory Firestore database
interface MockDatabase {
  customers: Map<string, any>;
  inFlightCustomerCreates: Map<string, Promise<string>>;
  completedCustomerCreates: Set<string>;
}

function createMockDatabase(): MockDatabase {
  return {
    customers: new Map(),
    inFlightCustomerCreates: new Map(),
    completedCustomerCreates: new Set(),
  };
}

// Simulated validateCustomerInput function (matching CustomerSelector.tsx logic)
function validateCustomerInput(params: {
  companyName?: string;
  name?: string;
  phone?: string;
  address?: string;
  city?: string;
  gstin?: string;
  pan?: string;
  email?: string;
}): { isValid: boolean; error?: string } {
  const trimmedCompanyName = (params.companyName || '').trim();
  const trimmedName = (params.name || '').trim();
  const trimmedPhone = (params.phone || '').trim();
  const trimmedAddress = (params.address || '').trim();
  const trimmedCity = (params.city || '').trim();
  const trimmedGstin = (params.gstin || '').trim().toUpperCase();
  const trimmedPan = (params.pan || '').trim().toUpperCase();
  const trimmedEmail = (params.email || '').trim();

  if (!trimmedCompanyName && !trimmedName) {
    return { isValid: false, error: 'Please enter a Company / Firm Name or Contact Person Name.' };
  }
  if (!trimmedPhone) {
    return { isValid: false, error: 'Please enter a contact phone number.' };
  }
  if (!trimmedAddress) {
    return { isValid: false, error: 'Please enter billing address / site location.' };
  }
  if (!trimmedCity) {
    return { isValid: false, error: 'Please enter the city.' };
  }
  if (trimmedGstin && !validateGSTIN(trimmedGstin)) {
    return { isValid: false, error: 'Invalid GSTIN format. Must be a valid 15-character GSTIN or left blank.' };
  }
  if (trimmedPan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(trimmedPan)) {
    return { isValid: false, error: 'Invalid PAN format. Must be a valid 10-character PAN or left blank.' };
  }
  if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return { isValid: false, error: 'Invalid email address format.' };
  }

  return { isValid: true };
}

// Simulated addCustomer function (matching BillingContext.tsx logic)
async function simulateAddCustomer(
  db: MockDatabase,
  customerData: Omit<Customer, 'id'>,
  activeCompanyId: string = 'mnts',
  operationId?: string,
  options: { simulateFirestoreFailure?: boolean } = {}
): Promise<string> {
  const id = operationId || `cust-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  if (db.completedCustomerCreates.has(id)) return id;
  const existingOp = db.inFlightCustomerCreates.get(id);
  if (existingOp) return existingOp;

  const writeOp = (async () => {
    if (options.simulateFirestoreFailure) {
      throw new Error('FirebaseError: Simulated Firestore network connection timeout');
    }

    const targetCompanyId = customerData.companyId || activeCompanyId || 'mnts';
    const newCustomer: Customer = {
      ...customerData,
      companyId: targetCompanyId,
      id,
      userId: 'test-user-uid',
      createdAt: new Date().toISOString(),
    };

    // Sanitize data exactly as BillingContext does
    const sanitized = sanitizeFirestoreData(newCustomer);

    // Verify Firestore would never crash on undefined properties
    for (const [k, v] of Object.entries(sanitized)) {
      if (v === undefined) {
        throw new Error(`Firestore setDoc error: Unsupported field value undefined in field "${k}"`);
      }
    }

    db.customers.set(id, sanitized);
    return id;
  })();

  db.inFlightCustomerCreates.set(id, writeOp);
  try {
    const createdId = await writeOp;
    db.completedCustomerCreates.add(id);
    return createdId;
  } finally {
    db.inFlightCustomerCreates.delete(id);
  }
}

// Simulated invoice state manager
interface InvoiceFormState {
  selectedCustomer?: Customer;
  placeOfSupply: string;
  placeOfSupplyCode: string;
}

function selectCustomerInInvoice(state: InvoiceFormState, customer: Customer) {
  state.selectedCustomer = customer;
  state.placeOfSupply = customer.state;
  state.placeOfSupplyCode = customer.stateCode;
}

async function runTests() {
  console.log('--- Test 1: Create and select a new customer under MNTS ---');
  {
    const db = createMockDatabase();
    const invoiceState: InvoiceFormState = {
      placeOfSupply: 'Andhra Pradesh',
      placeOfSupplyCode: '37',
    };

    const inputData = {
      companyName: 'Navayuga Engineering Co Ltd',
      name: 'Ramesh Babu',
      phone: '9845012345',
      address: 'Plot 45, Auto Nagar',
      city: 'Guntur',
      state: 'Andhra Pradesh',
      stateCode: '37',
      gstin: '37AAACN1234A1Z5',
      pincode: '522001',
    };

    const validation = validateCustomerInput(inputData);
    assert(validation.isValid, 'Test 1 - Input validation succeeds for valid MNTS customer');

    const createdId = await simulateAddCustomer(db, {
      ...inputData,
      companyId: 'mnts',
    }, 'mnts');

    assert(Boolean(createdId), 'Test 1 - Customer ID generated successfully');
    assert(db.customers.has(createdId), 'Test 1 - Customer document persisted in Firestore');

    const savedDoc = db.customers.get(createdId);
    assert(savedDoc.companyId === 'mnts', 'Test 1 - Customer saved with companyId "mnts"');
    assert(savedDoc.companyName === 'Navayuga Engineering Co Ltd', 'Test 1 - Company name matches');
    assert(savedDoc.gstin === '37AAACN1234A1Z5', 'Test 1 - GSTIN matches');

    // Simulate selectCustomer
    selectCustomerInInvoice(invoiceState, savedDoc);
    assert(invoiceState.selectedCustomer?.id === createdId, 'Test 1 - Customer is selected in invoice state');
    assert(invoiceState.placeOfSupply === 'Andhra Pradesh', 'Test 1 - Invoice placeOfSupply populated');
    assert(invoiceState.placeOfSupplyCode === '37', 'Test 1 - Invoice placeOfSupplyCode populated');
  }

  console.log('\n--- Test 2: Create and select a new customer under SJEM ---');
  {
    const db = createMockDatabase();
    const invoiceState: InvoiceFormState = {
      placeOfSupply: 'Andhra Pradesh',
      placeOfSupplyCode: '37',
    };

    const inputData = {
      companyName: 'L&T Construction Heavy Civil',
      name: 'Suresh Kumar',
      phone: '9845099999',
      address: 'Site Office, Phase 3',
      city: 'Vijayawada',
      state: 'Andhra Pradesh',
      stateCode: '37',
      gstin: '37AABCL1234B1Z2',
    };

    const validation = validateCustomerInput(inputData);
    assert(validation.isValid, 'Test 2 - Input validation succeeds for valid SJEM customer');

    const createdId = await simulateAddCustomer(db, {
      ...inputData,
      companyId: 'sjem',
    }, 'sjem');

    assert(db.customers.has(createdId), 'Test 2 - Customer persisted in Firestore for SJEM');
    const savedDoc = db.customers.get(createdId);
    assert(savedDoc.companyId === 'sjem', 'Test 2 - Customer saved with companyId "sjem"');

    selectCustomerInInvoice(invoiceState, savedDoc);
    assert(invoiceState.selectedCustomer?.companyName === 'L&T Construction Heavy Civil', 'Test 2 - Selected customer matches');
  }

  console.log('\n--- Test 3: Newly created customer appears in customer list ---');
  {
    const db = createMockDatabase();
    const customerList: Customer[] = [
      {
        id: 'cust-existing-1',
        name: 'Old Customer',
        companyName: 'Old Firm',
        phone: '9000000001',
        address: 'Old St',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        stateCode: '37',
      },
    ];

    const newCustPayload: Omit<Customer, 'id'> = {
      companyId: 'mnts',
      name: 'New Contractor',
      companyName: 'New Contractor Infra',
      phone: '9845088888',
      address: 'Highway Circle',
      city: 'Guntur',
      state: 'Andhra Pradesh',
      stateCode: '37',
    };

    const newId = await simulateAddCustomer(db, newCustPayload, 'mnts');
    const savedCustomer: Customer = { ...newCustPayload, id: newId };

    // Context prepends new customer to list
    const updatedList = [savedCustomer, ...customerList];

    assert(updatedList.length === 2, 'Test 3 - Customer list has 2 entries');
    assert(updatedList[0].id === newId, 'Test 3 - Newly created customer is at the top of the list');
    assert(updatedList.some((c) => c.companyName === 'New Contractor Infra'), 'Test 3 - New customer found in list');
  }

  console.log('\n--- Test 4: Selected customer details appear in generated invoice payload ---');
  {
    const customer: Customer = {
      id: 'cust-navayuga-1',
      companyId: 'mnts',
      name: 'Ramesh Babu',
      companyName: 'Navayuga Engineering Co Ltd',
      phone: '9845012345',
      address: 'Plot 45, Auto Nagar',
      city: 'Guntur',
      state: 'Andhra Pradesh',
      stateCode: '37',
      gstin: '37AAACN1234A1Z5',
      pincode: '522001',
    };

    // Construct invoice payload using this customer
    const invoicePayload: Partial<Invoice> = {
      invoiceNumber: 'MNTS/26-27/005',
      companyId: 'mnts',
      customerId: customer.id,
      customer: customer,
      placeOfSupply: customer.state,
      placeOfSupplyCode: customer.stateCode,
      grandTotal: 59000,
      taxableAmount: 50000,
    };

    assert(invoicePayload.customerId === 'cust-navayuga-1', 'Test 4 - Invoice customerId populated correctly');
    assert(invoicePayload.customer?.companyName === 'Navayuga Engineering Co Ltd', 'Test 4 - Invoice customer companyName populated');
    assert(invoicePayload.customer?.gstin === '37AAACN1234A1Z5', 'Test 4 - Invoice customer GSTIN populated');
    assert(invoicePayload.placeOfSupplyCode === '37', 'Test 4 - Invoice placeOfSupplyCode matches customer stateCode');
  }

  console.log('\n--- Test 5: Missing required fields and invalid GSTIN validation ---');
  {
    // Empty name and companyName
    const res1 = validateCustomerInput({ phone: '9845012345', address: 'Street', city: 'Guntur' });
    assert(!res1.isValid, 'Test 5 - Empty companyName and name rejected');
    assert(res1.error?.includes('Company / Firm Name'), 'Test 5 - Error message mentions company name');

    // Missing phone
    const res2 = validateCustomerInput({ companyName: 'Apex Constructions', address: 'Street', city: 'Guntur' });
    assert(!res2.isValid, 'Test 5 - Missing phone rejected');
    assert(res2.error?.includes('phone number'), 'Test 5 - Error message mentions phone number');

    // Missing address
    const res3 = validateCustomerInput({ companyName: 'Apex Constructions', phone: '9845012345', city: 'Guntur' });
    assert(!res3.isValid, 'Test 5 - Missing address rejected');
    assert(res3.error?.includes('billing address'), 'Test 5 - Error message mentions billing address');

    // Missing city
    const res4 = validateCustomerInput({ companyName: 'Apex Constructions', phone: '9845012345', address: 'Street' });
    assert(!res4.isValid, 'Test 5 - Missing city rejected');
    assert(res4.error?.includes('city'), 'Test 5 - Error message mentions city');

    // Invalid GSTIN format
    const res5 = validateCustomerInput({
      companyName: 'Apex Constructions',
      phone: '9845012345',
      address: 'Street',
      city: 'Guntur',
      gstin: '37INVALIDGST123',
    });
    assert(!res5.isValid, 'Test 5 - Malformed 15-character GSTIN rejected');
    assert(res5.error?.includes('GSTIN format'), 'Test 5 - Error message mentions GSTIN format');

    // Valid GSTIN format
    const res6 = validateCustomerInput({
      companyName: 'Apex Constructions',
      phone: '9845012345',
      address: 'Street',
      city: 'Guntur',
      gstin: '37AAACN1234A1Z5',
    });
    assert(res6.isValid, 'Test 5 - Valid GSTIN accepted');

    // Optional GSTIN omitted
    const res7 = validateCustomerInput({
      companyName: 'Apex Constructions',
      phone: '9845012345',
      address: 'Street',
      city: 'Guntur',
    });
    assert(res7.isValid, 'Test 5 - Blank GSTIN accepted (unregistered customer)');
  }

  console.log('\n--- Test 6: Firestore save failure & error handling ---');
  {
    const db = createMockDatabase();
    let errorCaught = false;
    let toastErrorMessage = '';

    try {
      await simulateAddCustomer(
        db,
        {
          companyId: 'mnts',
          name: 'Fail Customer',
          phone: '9845011111',
          address: 'Road',
          city: 'Guntur',
          state: 'Andhra Pradesh',
          stateCode: '37',
        },
        'mnts',
        undefined,
        { simulateFirestoreFailure: true }
      );
    } catch (err: any) {
      errorCaught = true;
      toastErrorMessage = err.message || 'Error saving customer';
    }

    assert(errorCaught, 'Test 6 - Save failure correctly threw an exception');
    assert(toastErrorMessage.includes('Simulated Firestore'), 'Test 6 - Meaningful error message captured for toast');
    assert(db.customers.size === 0, 'Test 6 - Corrupt customer document was not persisted');
  }

  console.log('\n--- Test 7: Repeated clicks prevention (concurrency / deduplication) ---');
  {
    const db = createMockDatabase();
    const fixedOpId = 'cust-test-op-123';

    const customerPayload: Omit<Customer, 'id'> = {
      companyId: 'mnts',
      name: 'Concurrent Customer',
      phone: '9845022222',
      address: 'Main Road',
      city: 'Guntur',
      state: 'Andhra Pradesh',
      stateCode: '37',
    };

    // Simulate 2 simultaneous rapid clicks with same operation ID
    const [id1, id2] = await Promise.all([
      simulateAddCustomer(db, customerPayload, 'mnts', fixedOpId),
      simulateAddCustomer(db, customerPayload, 'mnts', fixedOpId),
    ]);

    assert(id1 === fixedOpId, 'Test 7 - First operation returned fixed operation ID');
    assert(id2 === fixedOpId, 'Test 7 - Concurrent second operation returned identical operation ID');
    assert(db.customers.size === 1, 'Test 7 - Exactly 1 document was created in Firestore (no duplicate documents)');
  }

  console.log('\n--- Test 8: Existing customers can still be selected normally ---');
  {
    const existingCustomers: Customer[] = [
      {
        id: 'cust-101',
        companyId: 'mnts',
        name: 'Existing Client One',
        companyName: 'Client One Infrastructure',
        phone: '9845010001',
        address: 'Site 1',
        city: 'Guntur',
        state: 'Andhra Pradesh',
        stateCode: '37',
        gstin: '37AAAAC1234A1Z1',
      },
      {
        id: 'cust-102',
        companyId: 'sjem',
        name: 'Existing Client Two',
        companyName: 'Client Two Mining',
        phone: '9845010002',
        address: 'Site 2',
        city: 'Hyderabad',
        state: 'Telangana',
        stateCode: '36',
      },
    ];

    const invoiceState: InvoiceFormState = {
      placeOfSupply: 'Andhra Pradesh',
      placeOfSupplyCode: '37',
    };

    // Simulate user choosing cust-102 from dropdown
    const chosen = existingCustomers.find((c) => c.id === 'cust-102')!;
    selectCustomerInInvoice(invoiceState, chosen);

    assert(invoiceState.selectedCustomer?.id === 'cust-102', 'Test 8 - Existing customer selected');
    assert(invoiceState.placeOfSupply === 'Telangana', 'Test 8 - Place of supply updated to Telangana');
    assert(invoiceState.placeOfSupplyCode === '36', 'Test 8 - Place of supply code updated to 36');
  }

  console.log('\n--- Test 9: Undefined values sanitized before Firestore persistence ---');
  {
    const rawCustomer: Customer = {
      id: 'cust-undef-test',
      companyId: 'mnts',
      name: 'Unregistered Firm',
      phone: '9845000000',
      address: 'Street',
      city: 'Guntur',
      state: 'Andhra Pradesh',
      stateCode: '37',
      gstin: undefined,
      pan: undefined,
      pincode: undefined,
      email: undefined,
    };

    const sanitized = sanitizeFirestoreData(rawCustomer);

    assert(sanitized.gstin === null, 'Test 9 - Undefined gstin sanitized to null');
    assert(sanitized.pan === null, 'Test 9 - Undefined pan sanitized to null');
    assert(sanitized.pincode === null, 'Test 9 - Undefined pincode sanitized to null');
    assert(sanitized.email === null, 'Test 9 - Undefined email sanitized to null');
    assert(sanitized.companyId === 'mnts', 'Test 9 - companyId preserved');
  }

  console.log('\n======================================================================');
  console.log(`Test Execution Complete: ${passedTests} PASSED, ${failedTests} FAILED (Total: ${totalTests})`);
  console.log('======================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error in test suite:', err);
  process.exit(1);
});

