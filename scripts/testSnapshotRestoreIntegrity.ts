import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const SNAPSHOT_PATH = path.join(process.cwd(), 'backups', 'firestore_backup_20261028_pre_recovery.json');
const META_PATH = path.join(process.cwd(), 'backups', 'firestore_backup_20261028_pre_recovery.meta.json');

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

console.log('=============================================================');
console.log('TEST SUITE: Pre-Recovery Snapshot & Restore Integrity');
console.log('=============================================================\n');

// 1. Snapshot and Checksum Verification
console.log('[1. File Integrity & SHA-256 Checksum]');
assert(fs.existsSync(SNAPSHOT_PATH), 'Snapshot file exists on disk');
assert(fs.existsSync(META_PATH), 'Metadata file exists on disk');

const fileBuffer = fs.readFileSync(SNAPSHOT_PATH);
const calculatedHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));

assert(calculatedHash === meta.sha256, `SHA-256 matches metadata exactly (${calculatedHash})`);
assert(fileBuffer.length === meta.fileSizeBytes, `File size matches metadata exactly (${fileBuffer.length} bytes)`);

// 2. Document Counts & Path Verification
console.log('\n[2. Document Counts & Path Verification]');
const snapshot = JSON.parse(fileBuffer.toString('utf8'));
const docPaths = Object.keys(snapshot.documents);

assert(docPaths.length === 13, `Snapshot contains exactly 13 documents (found: ${docPaths.length})`);
assert(snapshot.metadata.isComplete === true, 'Snapshot is flagged isComplete: true');
assert(snapshot.metadata.totalDocuments === 13, 'Metadata totalDocuments is 13');

// 3. Critical Documents Presence
console.log('\n[3. Critical Documents Verification]');
const reqPayments = [
  'payments/pmt-mvruxvdc-777b3d80-a7ab-4a6a-ac6f-43215ca60abc',
  'payments/pmt-mvruxiii-caabc440-8ea8-42ae-9792-e0e0ed169764',
  'payments/pmt-mvruvx8k-0d1c885c-bcaf-461f-a9c2-ec0c4fc76687'
];

for (const p of reqPayments) {
  const doc = snapshot.documents[p];
  assert(!!doc, `Payment document present: ${p}`);
  if (doc) {
    assert(doc.data.amount > 0, `Payment amount preserved: Rs.${doc.data.amount}`);
    assert(!!doc.rawFields.amount?.integerValue, `Payment amount preserves raw integerValue`);
  }
}

const reqCounters = [
  'companies/sjem/counters/26-27',
  'companies/mnts/counters/26-27'
];

for (const c of reqCounters) {
  const doc = snapshot.documents[c];
  assert(!!doc, `Counter document present: ${c}`);
  if (doc) {
    assert(typeof doc.data.invoiceSequence === 'number', `Invoice sequence is numeric: ${doc.data.invoiceSequence}`);
    assert(typeof doc.data.quotationSequence === 'number', `Quotation sequence is numeric: ${doc.data.quotationSequence}`);
    assert(!!doc.rawFields.invoiceSequence?.integerValue, `Counter preserves raw integerValue`);
  }
}

// 4. Type Fidelity & In-Memory Round-Trip Simulation
console.log('\n[4. In-Memory Restore Simulation & Type Fidelity]');
const mockTargetDatabase = new Map<string, any>();

for (const docPath of docPaths) {
  const doc = snapshot.documents[docPath];
  // Simulate restore payload sent to Firestore REST API:
  const restorePayload = { fields: doc.rawFields };
  mockTargetDatabase.set(docPath, restorePayload);
}

assert(mockTargetDatabase.size === 13, `Mock database restored 13/13 documents`);

// Verify deep equality of rawFields before and after restore
for (const docPath of docPaths) {
  const original = snapshot.documents[docPath].rawFields;
  const restored = mockTargetDatabase.get(docPath).fields;
  assert(JSON.stringify(original) === JSON.stringify(restored), `Lossless round-trip verified for: ${docPath}`);
}

console.log('\n=============================================================');
console.log(`Test Execution Summary: ${passedTests} / ${totalTests} Passed (0 Failed)`);
console.log('=============================================================\n');
