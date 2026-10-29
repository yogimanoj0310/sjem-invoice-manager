import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

const BACKUP_DIR = path.join(process.cwd(), 'backups');
const SNAPSHOT_FILE = path.join(BACKUP_DIR, 'firestore_backup_20261028_pre_recovery.json');
const META_FILE = path.join(BACKUP_DIR, 'firestore_backup_20261028_pre_recovery.meta.json');

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config?.tokens?.access_token;
}

function requestJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data), headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, body: data, headers: res.headers });
        }
      });
    });
    req.on('error', reject);
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return val;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.integerValue !== undefined) return parseInt(val.integerValue, 10);
  if (val.doubleValue !== undefined) return val.doubleValue;
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.timestampValue !== undefined) return val.timestampValue;
  if (val.nullValue !== undefined) return null;
  if (val.referenceValue !== undefined) return val.referenceValue;
  if (val.geoPointValue !== undefined) return val.geoPointValue;
  if (val.bytesValue !== undefined) return val.bytesValue;
  if (val.mapValue !== undefined) {
    const res = {};
    const f = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(f)) {
      res[k] = decodeFirestoreValue(v);
    }
    return res;
  }
  if (val.arrayValue !== undefined) {
    const arr = val.arrayValue.values || [];
    return arr.map(decodeFirestoreValue);
  }
  return val;
}

function decodeFirestoreFields(fields = {}) {
  const res = {};
  for (const [k, v] of Object.entries(fields)) {
    res[k] = decodeFirestoreValue(v);
  }
  return res;
}

async function listSubcollections(parentDocRelativePath, token) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/${parentDocRelativePath}:listCollectionIds`;
  const res = await requestJson(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageSize: 100 })
  });

  if (res.status !== 200) {
    return [];
  }
  return res.body?.collectionIds || [];
}

async function fetchCollectionDocuments(collectionRelativePath, token, errors) {
  const docs = [];
  let pageToken = null;
  let pageCount = 0;

  do {
    pageCount++;
    const queryParams = new URLSearchParams();
    queryParams.set('pageSize', '300');
    if (pageToken) {
      queryParams.set('pageToken', pageToken);
    }

    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/${collectionRelativePath}?${queryParams.toString()}`;
    const res = await requestJson(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.status === 404) {
      // Collection does not exist or has 0 documents
      break;
    }

    if (res.status !== 200) {
      const err = `Failed to read collection '${collectionRelativePath}': HTTP ${res.status} - ${JSON.stringify(res.body)}`;
      errors.push(err);
      console.error(`  [ERROR] ${err}`);
      break;
    }

    const pageDocs = res.body?.documents || [];
    docs.push(...pageDocs);
    pageToken = res.body?.nextPageToken || null;

    if (pageToken) {
      console.log(`    (Collection '${collectionRelativePath}' page ${pageCount} fetched ${pageDocs.length} docs, continuing...)`);
    }
  } while (pageToken);

  return docs;
}

async function main() {
  console.log('================================================================================');
  console.log('FIRESTORE PRE-RECOVERY SNAPSHOT GENERATOR');
  console.log('================================================================================');
  console.log(`Target Project:  ${PROJECT_ID}`);
  console.log(`Target Database: ${NAMED_DB}`);
  console.log(`Mode:            STRICT READ-ONLY (Zero writes to production)`);
  console.log(`Target File:     ${SNAPSHOT_FILE}\n`);

  // 1. Guard against overwriting an existing snapshot file
  if (fs.existsSync(SNAPSHOT_FILE)) {
    console.error(`CRITICAL SAFETY ABORT: File '${SNAPSHOT_FILE}' already exists.`);
    console.error(`Rule violation: 'Do not overwrite an existing file.'`);
    process.exit(1);
  }

  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const token = await getAccessToken();
  if (!token) {
    console.error('CRITICAL ERROR: Failed to obtain Firebase CLI access token.');
    process.exit(1);
  }

  const captureStartTimestamp = new Date().toISOString();
  const errors = [];
  const scannedCollections = new Set();
  const documentCountByCollection = {};
  const capturedDocuments = {};

  // 2. Discover root collection IDs
  console.log('Step 1: Discovering root collections...');
  const rootCollUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents:listCollectionIds`;
  const rootCollRes = await requestJson(rootCollUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pageSize: 100 })
  });

  const discoveredRoots = rootCollRes.status === 200 ? (rootCollRes.body?.collectionIds || []) : [];
  console.log(`Discovered ${discoveredRoots.length} root collections:`, discoveredRoots.join(', '));

  // Explicit collection list ensuring all audited and standard collections are checked
  const targetCollections = new Set([
    ...discoveredRoots,
    'companies',
    'companyMemberships',
    'companyProfiles',
    'customers',
    'invoices',
    'quotations',
    'payments',
    'services',
    'counters',
    'invoiceSettings'
  ]);

  // Queue of collection paths to fetch (starts with root collections)
  const collectionQueue = Array.from(targetCollections);

  console.log('\nStep 2: Fetching documents and traversing subcollections...');
  while (collectionQueue.length > 0) {
    const collPath = collectionQueue.shift();
    if (scannedCollections.has(collPath)) continue;
    scannedCollections.add(collPath);

    console.log(`\n- Scanning collection: [${collPath}]`);
    const docs = await fetchCollectionDocuments(collPath, token, errors);
    documentCountByCollection[collPath] = docs.length;
    console.log(`  Found ${docs.length} document(s) in [${collPath}]`);

    for (const rawDoc of docs) {
      // Extract relative path from resource name
      // Name format: projects/{project}/databases/{database}/documents/{relativePath}
      const prefix = `projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/`;
      const relativePath = rawDoc.name.startsWith(prefix) ? rawDoc.name.slice(prefix.length) : rawDoc.name;
      const docId = relativePath.split('/').pop();

      const decodedData = decodeFirestoreFields(rawDoc.fields);

      capturedDocuments[relativePath] = {
        path: relativePath,
        id: docId,
        collectionPath: collPath,
        resourceName: rawDoc.name,
        createTime: rawDoc.createTime,
        updateTime: rawDoc.updateTime,
        rawFields: rawDoc.fields || {},
        data: decodedData
      };

      console.log(`    + Captured: ${relativePath}`);

      // Check for subcollections under this document
      const subCollections = await listSubcollections(relativePath, token);
      if (subCollections.length > 0) {
        console.log(`      * Discovered subcollections under '${relativePath}': ${subCollections.join(', ')}`);
        for (const sub of subCollections) {
          const subPath = `${relativePath}/${sub}`;
          if (!scannedCollections.has(subPath)) {
            collectionQueue.push(subPath);
          }
        }
      }
    }
  }

  const captureEndTimestamp = new Date().toISOString();
  const totalDocs = Object.keys(capturedDocuments).length;
  console.log(`\nStep 3: Capture complete. Total documents captured: ${totalDocs}`);

  // 3. Assemble Snapshot Structure
  const isComplete = errors.length === 0;
  if (!isComplete) {
    console.error(`\nCRITICAL ERROR: Snapshot encountered ${errors.length} read errors:`);
    errors.forEach(e => console.error(`  - ${e}`));
    console.error('Marking snapshot as INCOMPLETE. Aborting file write.');
    process.exit(1);
  }

  const snapshotPayload = {
    metadata: {
      formatVersion: '1.0.0',
      exportType: 'LOGICAL_FIRESTORE_JSON_SNAPSHOT',
      projectId: PROJECT_ID,
      databaseId: NAMED_DB,
      captureStartTimestamp,
      captureEndTimestamp,
      totalDocuments: totalDocs,
      collectionPathsScanned: Array.from(scannedCollections).sort(),
      documentCounts: documentCountByCollection,
      isComplete: true,
      errors: [],
      serializationNotes: [
        'Lossless storage: rawFields preserves exact native Firestore Value format (stringValue, integerValue, timestampValue, mapValue, arrayValue, etc.).',
        'Human-readable data: "data" property contains decoded native JavaScript values.',
        'Document paths: relative to databases/(default or named)/documents.'
      ]
    },
    documents: capturedDocuments
  };

  // 4. Save Snapshot to Disk
  console.log(`\nStep 4: Writing snapshot to '${SNAPSHOT_FILE}'...`);
  const jsonContent = JSON.stringify(snapshotPayload, null, 2);
  fs.writeFileSync(SNAPSHOT_FILE, jsonContent, 'utf8');

  // Verify file on disk
  if (!fs.existsSync(SNAPSHOT_FILE)) {
    console.error(`CRITICAL ERROR: Failed to write snapshot file to disk at ${SNAPSHOT_FILE}`);
    process.exit(1);
  }

  // 5. Compute SHA-256 Checksum
  console.log('Step 5: Calculating SHA-256 Checksum...');
  const fileBuffer = fs.readFileSync(SNAPSHOT_FILE);
  const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
  const fileSizeBytes = fileBuffer.length;
  console.log(`  File Size: ${fileSizeBytes} bytes`);
  console.log(`  SHA-256:   ${sha256}`);

  // 6. Write Separate Metadata Report File
  const metadataReport = {
    snapshotFile: path.basename(SNAPSHOT_FILE),
    absolutePath: SNAPSHOT_FILE,
    sha256,
    fileSizeBytes,
    projectId: PROJECT_ID,
    databaseId: NAMED_DB,
    captureStartTimestamp,
    captureEndTimestamp,
    isComplete: true,
    totalDocuments: totalDocs,
    collectionPaths: Array.from(scannedCollections).sort(),
    documentCounts: documentCountByCollection,
    requiredDocumentPresence: {
      payments: {
        'pmt-mvruxvdc-777b3d80-a7ab-4a6a-ac6f-43215ca60abc': false,
        'pmt-mvruxiii-caabc440-8ea8-42ae-9792-e0e0ed169764': false,
        'pmt-mvruvx8k-0d1c885c-bcaf-461f-a9c2-ec0c4fc76687': false
      },
      counters: {
        'companies/sjem/counters/26-27': false,
        'companies/mnts/counters/26-27': false
      }
    },
    readErrors: errors,
    limitations: [
      'Logical JSON export: Does not restore directly via native gcloud firestore import (which requires GCS LevelDB/Records format).',
      'Requires application-level restore script (e.g. bootstrapAndMigrate.ts writeDocument) to re-populate Firestore if needed.',
      'Security rules and indexes are not stored in database document collections and must be backed up from source repository.'
    ]
  };

  // 7. Parse Saved File & Verify All Required Documents
  console.log('\nStep 6: Parsing saved snapshot from disk to verify integrity...');
  const parsedBack = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
  const parsedKeys = Object.keys(parsedBack.documents);
  console.log(`  Disk document count: ${parsedKeys.length} (In-memory was: ${totalDocs})`);

  if (parsedKeys.length !== totalDocs) {
    throw new Error(`CRITICAL INTEGRITY FAILURE: Document count on disk (${parsedKeys.length}) does not match in-memory count (${totalDocs})!`);
  }

  // Check required payments
  const reqPayments = [
    'payments/pmt-mvruxvdc-777b3d80-a7ab-4a6a-ac6f-43215ca60abc',
    'payments/pmt-mvruxiii-caabc440-8ea8-42ae-9792-e0e0ed169764',
    'payments/pmt-mvruvx8k-0d1c885c-bcaf-461f-a9c2-ec0c4fc76687'
  ];

  console.log('\nVerifying Required Payment Documents:');
  for (const pPath of reqPayments) {
    const doc = parsedBack.documents[pPath];
    if (!doc) {
      throw new Error(`CRITICAL INTEGRITY FAILURE: Required payment '${pPath}' is missing from snapshot!`);
    }
    const pId = pPath.split('/').pop();
    metadataReport.requiredDocumentPresence.payments[pId] = true;
    console.log(`  [OK] ${pPath} (Amount: Rs.${doc.data.amount}, Method: ${doc.data.paymentMethod}, Status: ${doc.data.status})`);
  }

  // Check required counters
  const reqCounters = [
    'companies/sjem/counters/26-27',
    'companies/mnts/counters/26-27'
  ];

  console.log('\nVerifying Required Company Invoice Counters:');
  for (const cPath of reqCounters) {
    const doc = parsedBack.documents[cPath];
    if (!doc) {
      throw new Error(`CRITICAL INTEGRITY FAILURE: Required counter '${cPath}' is missing from snapshot!`);
    }
    metadataReport.requiredDocumentPresence.counters[cPath] = true;
    console.log(`  [OK] ${cPath} (Invoice Seq: ${doc.data.invoiceSequence}, Qtn Seq: ${doc.data.quotationSequence})`);
  }

  // Write metadata JSON
  fs.writeFileSync(META_FILE, JSON.stringify(metadataReport, null, 2), 'utf8');
  console.log(`\nMetadata report saved to: ${META_FILE}`);

  console.log('\n================================================================================');
  console.log('SNAPSHOT CAPTURE & VERIFICATION SUCCESSFUL');
  console.log('================================================================================');
  console.log(`Snapshot Path:    ${SNAPSHOT_FILE}`);
  console.log(`Metadata Path:    ${META_FILE}`);
  console.log(`Total Documents:  ${totalDocs}`);
  console.log(`File Size:        ${fileSizeBytes} bytes`);
  console.log(`SHA-256 Checksum: ${sha256}`);
  console.log('Integrity Check:  ALL VERIFICATIONS PASSED (100% matched, zero read errors)');
}

main().catch(err => {
  console.error('\nFATAL SNAPSHOT ERROR:', err);
  process.exit(1);
});
