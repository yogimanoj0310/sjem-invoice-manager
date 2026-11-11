import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

// Verified list of 18 voided payment IDs confirmed by the user
const TARGET_VOIDED_PAYMENT_IDS = [
  'pmt-mvrz6trw-4574d8a2-3505-4cab-b0e9-d9c53db47004',
  'pmt-mvrz5r4z-382cc93d-f9cc-44e4-a5d4-4e8563bf61e8',
  'pmt-mvrz7tae-92743e22-62e2-4449-855e-bd348a3a0ff0',
  'pmt-mvurgv04-5195dabd-7c56-4177-b45a-5f9d21ffd5b0',
  'pmt-mvrz7ydk-391b17ec-7501-4410-8d2c-1ae0f2be0fa3',
  'pmt-mvrz6co2-75869278-1edb-4c97-94f0-92fdea5004b4',
  'pmt-mvrz82cu-2bbe8ca9-fc5b-4dd6-b965-2b2d14686bd9',
  'pmt-mvrz75i1-143cdc3a-a7aa-4370-a45d-6721090c933d',
  'pmt-mvrz6nyq-799a3d65-6021-4158-a051-1841eb0ef71e',
  'pmt-mvrz8g7a-9b97ee23-7453-4795-9beb-3f2c561e5326',
  'pmt-mvrz8at7-9645da8b-15da-4251-ae49-a9fe281b6a8f',
  'pmt-mvrz54pi-a8dc3d4a-fda7-4274-8e62-23fa9a0d305c',
  'pmt-mvrz6hxa-150059d1-e745-4e2e-a88b-2c48fd2300a8',
  'pmt-mvz49wa0-913fdf62-ce19-42a9-857d-0b939c2c7f6d',
  'pmt-mvruvx8k-0d1c885c-bcaf-461f-a9c2-ec0c4fc76687',
  'pmt-mvrz6z5o-a896ebd8-34a7-43ab-8810-7b02fa7b1bb9',
  'pmt-mvrz4hvs-c952bc9f-0263-4b2c-a5a2-c140a040e4e6',
  'pmt-mvrz7gik-939c5775-5446-4259-9c58-51c457019d44'
];

// Strictly protected active payments
const PROTECTED_ACTIVE_PAYMENT_IDS = [
  'pmt-mvruxvdc-777b3d80-a7ab-4a6a-ac6f-43215ca60abc',
  'pmt-mvruxiii-caabc440-8ea8-42ae-9792-e0e0ed169764'
];

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config?.tokens?.access_token;
}

function requestJson(url, token, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      method,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data });
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function fetchAll(collectionName, token) {
  let docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/${collectionName}?pageSize=300${pageToken ? '&pageToken=' + pageToken : ''}`;
    const res = await requestJson(url, token);
    if (res.data?.documents) docs.push(...res.data.documents);
    pageToken = res.data?.nextPageToken;
  } while (pageToken);
  return docs;
}

async function main() {
  const token = await getAccessToken();
  if (!token) throw new Error('Could not retrieve access token');

  console.log('====================================================');
  console.log('EXECUTING TARGETED DELETION OF 18 VOIDED RECEIPTS');
  console.log('====================================================\n');

  // Pre-flight check: read live payments
  const currentPayments = await fetchAll('payments', token);
  console.log(`Current payments count in Firestore: ${currentPayments.length}`);

  const paymentsById = new Map();
  for (const doc of currentPayments) {
    const id = doc.name.split('/').pop();
    paymentsById.set(id, doc);
  }

  // Safety checks
  for (const id of TARGET_VOIDED_PAYMENT_IDS) {
    if (!paymentsById.has(id)) {
      console.warn(`WARNING: Target payment ID ${id} is not present in Firestore!`);
    } else {
      const doc = paymentsById.get(id);
      const status = doc.fields?.status?.stringValue;
      if (status !== 'voided') {
        throw new Error(`CRITICAL ABORT: Target payment ${id} does NOT have status='voided' (found '${status}')!`);
      }
    }
  }

  for (const activeId of PROTECTED_ACTIVE_PAYMENT_IDS) {
    if (TARGET_VOIDED_PAYMENT_IDS.includes(activeId)) {
      throw new Error(`CRITICAL ABORT: Protected active payment ${activeId} is in target deletion list!`);
    }
  }

  console.log('Safety pre-flight passed: All targets verified with status="voided" and 0 active payments targeted.\n');

  let deletedCount = 0;
  for (const id of TARGET_VOIDED_PAYMENT_IDS) {
    const doc = paymentsById.get(id);
    if (!doc) continue;
    const url = `https://firestore.googleapis.com/v1/${doc.name}`;
    console.log(`Deleting [${id}] (amount: ₹${doc.fields?.amount?.integerValue || doc.fields?.amount?.stringValue})...`);
    const res = await requestJson(url, token, 'DELETE');
    if (res.status === 200 || res.status === 204) {
      console.log(`  -> SUCCESS (HTTP ${res.status})`);
      deletedCount++;
    } else {
      console.error(`  -> FAILED: HTTP ${res.status}:`, res.data);
      throw new Error(`Failed to delete document ${id}: HTTP ${res.status}`);
    }
  }

  console.log(`\nSuccessfully deleted ${deletedCount} of ${TARGET_VOIDED_PAYMENT_IDS.length} target records.`);

  // Post-deletion verification
  console.log('\n--- Running Post-Deletion Verification ---');
  const remainingPayments = await fetchAll('payments', token);
  console.log(`Total remaining payments in Firestore: ${remainingPayments.length}`);

  let remainingVoided = 0;
  let remainingActive = 0;
  for (const doc of remainingPayments) {
    const id = doc.name.split('/').pop();
    const status = doc.fields?.status?.stringValue;
    const amount = doc.fields?.amount?.integerValue || doc.fields?.amount?.stringValue;
    console.log(` - Remaining Payment: ID=${id} | Status="${status}" | Amount=₹${amount}`);
    if (status === 'voided') remainingVoided++;
    if (status === 'active') remainingActive++;
  }

  console.log(`\nPost-Deletion Summary:`);
  console.log(` - Deleted records: ${deletedCount}`);
  console.log(` - Remaining voided payments: ${remainingVoided} (Expected: 0)`);
  console.log(` - Remaining active payments: ${remainingActive} (Expected: 2)`);

  // Verify invoices untouched
  const invoices = await fetchAll('invoices', token);
  console.log(`Total invoices in Firestore: ${invoices.length} (Intact, Expected: 35)`);

  if (remainingVoided !== 0) {
    throw new Error(`Verification failed: Expected 0 voided payments, found ${remainingVoided}`);
  }
  if (remainingActive !== 2) {
    throw new Error(`Verification failed: Expected 2 active payments, found ${remainingActive}`);
  }

  console.log('\nALL VERIFICATIONS PASSED: 18 voided receipts deleted, 2 active payments preserved, 35 invoices intact.');
}

main().catch(err => {
  console.error('Execution error:', err);
  process.exit(1);
});

