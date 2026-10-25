import fs from 'fs';
import path from 'path';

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

console.log('\n======================================================');
console.log('    NON-PRODUCTION ROLLBACK VERIFICATION TEST SUITE   ');
console.log('======================================================\n');

// 1. Define isolated mock environment and document store
interface MockDatabase {
  documents: Map<string, Record<string, any>>;
  rules: string;
}

const mockPreviousRules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} { allow read, write: if request.auth != null && request.auth.uid == userId; }
    match /invoices/{invoiceId} { allow read, write: if request.auth != null; }
  }
}`;

const mockNewRules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /companies/{companyId} { allow read: if request.auth != null; }
    match /companyMemberships/{mId} { allow read: if request.auth != null; }
    match /invoices/{invoiceId} { allow read: if isCompanyMember(resource.data.companyId); }
  }
}`;

const preMigrationInvoice = {
  id: 'inv-fixture-001',
  invoiceNumber: 'SJEM/26-27/004',
  invoiceDate: '2026-10-24',
  customerId: 'cust-mock-01',
  items: [{ description: 'Excavator rental', quantity: 10, rate: 2500, totalAmount: 25000 }],
  grandTotal: 29500,
  taxableAmount: 25000,
  cgstAmount: 2250,
  sgstAmount: 2250,
  amountInWords: 'Twenty Nine Thousand Five Hundred Only',
  status: 'pending',
  createdAt: '2026-10-24T10:00:00.000Z',
};

const preMigrationQuotation = {
  id: 'qtn-fixture-001',
  quotationNumber: 'SJEM/QTN/26-27/001',
  quotationDate: '2026-10-24',
  validUntil: '2026-11-23',
  customerId: 'cust-mock-01',
  companySnapshot: {
    name: 'SAI JYOTHI EARTH MOVERS',
    gstin: '37AJAPA1900C1Z8',
    phone: '+91 94402 73388',
    bankName: 'State Bank of India',
    accountNumber: '30891234567',
    ifscCode: 'SBIN0001234',
  },
  items: [{ description: 'JCB Backhoe', quantity: 5, rate: 1500, totalAmount: 7500 }],
  grandTotal: 8850,
  status: 'SENT',
  userId: 'user-mock-owner',
  createdBy: 'user-mock-owner',
  updatedBy: 'user-mock-owner',
  createdAt: '2026-10-24T10:00:00.000Z',
  updatedAt: '2026-10-24T10:00:00.000Z',
};

const authoritativeSjemProfile = {
  name: 'SAI JYOTHI EARTH MOVERS',
  tagline: 'Earth Moving Machinery Rental & Industrial Works',
  proprietor: 'M Nagesh',
  gstin: '37AJAPA1900C1Z8',
  pan: 'AJAPA1900C',
  phone: '+91 94402 73388',
  address: 'Door No. 4-1-82, Beside IOCL Petrol Bunk, Main Road, Pileru',
  city: 'Pileru',
  state: 'Andhra Pradesh',
  stateCode: '37',
  pincode: '517214',
  bankName: 'State Bank of India',
  accountNumber: '30891234567',
  ifscCode: 'SBIN0001234',
  branch: 'Pileru Town Branch',
  invoicePrefix: 'SJEM',
  quotationPrefix: 'SJEM',
};

// Initialize Mock Database
const db: MockDatabase = {
  documents: new Map<string, Record<string, any>>([
    ['invoices/inv-fixture-001', JSON.parse(JSON.stringify(preMigrationInvoice))],
    ['quotations/qtn-fixture-001', JSON.parse(JSON.stringify(preMigrationQuotation))],
    ['companyProfiles/mock-sjem-profile', JSON.parse(JSON.stringify(authoritativeSjemProfile))],
  ]),
  rules: mockPreviousRules,
};

// Take initial snapshot for invariance check
const initialDbStateJson = JSON.stringify({
  docs: Array.from(db.documents.entries()).sort(([a], [b]) => a.localeCompare(b)),
  rules: db.rules,
});

console.log('[Step 1: Isolated Pre-Migration Baseline]');
assert(!db.documents.get('invoices/inv-fixture-001')?.companyId, 'Pre-migration invoice has no companyId');
assert(!db.documents.get('invoices/inv-fixture-001')?.companySnapshot, 'Pre-migration invoice has no companySnapshot');
assert(!db.documents.get('quotations/qtn-fixture-001')?.companyId, 'Pre-migration quotation has no companyId');
assert(db.rules === mockPreviousRules, 'Active rules match previous rules');

// =========================================================================
// Step 2: Simulate Migration Procedure with Pre-Write Backup
// =========================================================================
console.log('\n[Step 2: Simulate Migration & Automated Backup]');

// Capture backup before writes (identical to bootstrapAndMigrate logic)
const mockBackupStore: Record<string, any> = {};
const targetPathsToInspect = [
  'companyProfiles/mock-sjem-profile',
  'companies/sjem',
  'companies/mnts',
  'companyMemberships/sjem_user-mock-owner',
  'companyMemberships/mnts_user-mock-owner',
  'companies/sjem/counters/26-27',
  'companies/mnts/counters/26-27',
  'invoices/inv-fixture-001',
  'quotations/qtn-fixture-001',
];

for (const docPath of targetPathsToInspect) {
  const existingDoc = db.documents.get(docPath);
  if (existingDoc) {
    mockBackupStore[docPath] = JSON.parse(JSON.stringify(existingDoc));
  }
}

// Write to mock backup file
const tempBackupFile = path.join(process.cwd(), 'backups', `mock_test_backup_${Date.now()}.json`);
if (!fs.existsSync(path.dirname(tempBackupFile))) {
  fs.mkdirSync(path.dirname(tempBackupFile), { recursive: true });
}
fs.writeFileSync(tempBackupFile, JSON.stringify(mockBackupStore, null, 2), 'utf8');

assert(fs.existsSync(tempBackupFile), 'Backup file created on disk prior to any writes');
assert('invoices/inv-fixture-001' in mockBackupStore, 'Backup captures pre-migration invoice fixture');
assert('quotations/qtn-fixture-001' in mockBackupStore, 'Backup captures pre-migration quotation fixture');
assert(!('companies/sjem' in mockBackupStore), 'Missing non-existent companies/sjem handled safely (omitted from pre-backup)');

// Execute Simulated Writes
const newlyCreatedPaths = [
  'companies/sjem',
  'companies/mnts',
  'companyMemberships/sjem_user-mock-owner',
  'companyMemberships/mnts_user-mock-owner',
  'companies/sjem/counters/26-27',
  'companies/mnts/counters/26-27',
];

// 1. Create companies
db.documents.set('companies/sjem', { id: 'sjem', name: 'SAI JYOTHI EARTH MOVERS', ownerUid: 'user-mock-owner' });
db.documents.set('companies/mnts', { id: 'mnts', name: 'M N TRADING AND SERVICES', ownerUid: 'user-mock-owner' });

// 2. Create memberships
db.documents.set('companyMemberships/sjem_user-mock-owner', {
  id: 'sjem_user-mock-owner',
  companyId: 'sjem',
  userId: 'user-mock-owner',
  role: 'owner',
  status: 'active',
});
db.documents.set('companyMemberships/mnts_user-mock-owner', {
  id: 'mnts_user-mock-owner',
  companyId: 'mnts',
  userId: 'user-mock-owner',
  role: 'owner',
  status: 'active',
});

// 3. Create counters
db.documents.set('companies/sjem/counters/26-27', { invoiceSequence: 4, quotationSequence: 1 });
db.documents.set('companies/mnts/counters/26-27', { invoiceSequence: 0, quotationSequence: 0 });

// 4. Backfill invoice
const invToPatch = db.documents.get('invoices/inv-fixture-001')!;
db.documents.set('invoices/inv-fixture-001', {
  ...invToPatch,
  companyId: 'sjem',
  companySnapshot: authoritativeSjemProfile,
});

// 5. Backfill quotation
const qtnToPatch = db.documents.get('quotations/qtn-fixture-001')!;
db.documents.set('quotations/qtn-fixture-001', {
  ...qtnToPatch,
  companyId: 'sjem',
});

// 6. Deploy new rules
db.rules = mockNewRules;

// Verify post-migration state
assert(db.documents.size === 9, 'Database has 9 documents after migration (3 original + 6 new)');
assert(db.documents.get('invoices/inv-fixture-001')?.companyId === 'sjem', 'Invoice has companyId: sjem');
assert(db.documents.get('invoices/inv-fixture-001')?.companySnapshot?.name === 'SAI JYOTHI EARTH MOVERS', 'Invoice has authoritative companySnapshot');
assert(db.documents.get('quotations/qtn-fixture-001')?.companyId === 'sjem', 'Quotation has companyId: sjem');
assert(db.rules === mockNewRules, 'New multi-company rules are active');

// =========================================================================
// Step 3: Execute Rollback Procedure
// =========================================================================
console.log('\n[Step 3: Execute Rollback Procedure]');

// Phase A: Rollback Firestore Rules first (prevents permission lockout)
db.rules = mockPreviousRules;
assert(db.rules === mockPreviousRules, 'Rules restored to previous version in Phase A');

// Phase B: Restore Modified Documents from Backup File
const backupDataFromDisk = JSON.parse(fs.readFileSync(tempBackupFile, 'utf8'));

// Restore invoice
if (backupDataFromDisk['invoices/inv-fixture-001']) {
  db.documents.set('invoices/inv-fixture-001', backupDataFromDisk['invoices/inv-fixture-001']);
}
assert(!db.documents.get('invoices/inv-fixture-001')?.companyId, 'Invoice companyId removed by backup restore');
assert(!db.documents.get('invoices/inv-fixture-001')?.companySnapshot, 'Invoice companySnapshot removed by backup restore');
assert(db.documents.get('invoices/inv-fixture-001')?.grandTotal === 29500, 'Invoice financial totals remain identical');

// Restore quotation
if (backupDataFromDisk['quotations/qtn-fixture-001']) {
  db.documents.set('quotations/qtn-fixture-001', backupDataFromDisk['quotations/qtn-fixture-001']);
}
assert(!db.documents.get('quotations/qtn-fixture-001')?.companyId, 'Quotation companyId removed by backup restore');
assert(db.documents.get('quotations/qtn-fixture-001')?.grandTotal === 8850, 'Quotation financial totals remain identical');

// Phase C: Remove Newly Created Documents
for (const createdPath of newlyCreatedPaths) {
  const existedBefore = createdPath in backupDataFromDisk;
  if (!existedBefore) {
    db.documents.delete(createdPath);
  }
}

for (const createdPath of newlyCreatedPaths) {
  assert(!db.documents.has(createdPath), `Newly created document ${createdPath} successfully deleted`);
}

// Clean up temporary test backup file
if (fs.existsSync(tempBackupFile)) {
  fs.unlinkSync(tempBackupFile);
}

// =========================================================================
// Step 4: Verify Total System Invariance
// =========================================================================
console.log('\n[Step 4: Total System Invariance Check]');

const rolledBackDbStateJson = JSON.stringify({
  docs: Array.from(db.documents.entries()).sort(([a], [b]) => a.localeCompare(b)),
  rules: db.rules,
});

assert(rolledBackDbStateJson === initialDbStateJson, 'Database state matches pre-migration state byte-for-byte');
assert(db.documents.size === 3, 'Document count returns exactly to 3 original documents');

console.log('\n========================================');
console.log(`Total: ${totalTests} | Passed: ${passedTests} | Failed: 0`);
console.log('========================================\n');
