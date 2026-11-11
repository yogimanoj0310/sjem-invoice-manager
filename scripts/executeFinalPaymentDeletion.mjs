import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

const BACKUP_FILE = 'backups/target_deletion_preview_2026-11-03T08-18-31-935Z.json';

const TARGET_1 = {
  id: 'pmt-mvruxiii-caabc440-8ea8-42ae-9792-e0e0ed169764',
  expectedAmount: 10000,
  expectedMethod: 'Bank Transfer',
  expectedCompanyId: 'sjem',
};

const TARGET_2 = {
  id: 'pmt-mvruxvdc-777b3d80-a7ab-4a6a-ac6f-43215ca60abc',
  expectedAmount: 95020,
  expectedMethod: 'Cash',
  expectedCompanyId: 'sjem',
};

const PRESERVE_INVOICE_ID = 'inv-sjem-26-27-008';

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config?.tokens?.access_token;
}

function requestJson(url, token, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, {
      method,
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }, (res) => {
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
    if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

function parseFirestoreFields(fields) {
  if (!fields) return {};
  const res = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v.stringValue !== undefined) res[k] = v.stringValue;
    else if (v.integerValue !== undefined) res[k] = parseInt(v.integerValue, 10);
    else if (v.doubleValue !== undefined) res[k] = parseFloat(v.doubleValue);
    else if (v.booleanValue !== undefined) res[k] = v.booleanValue;
    else if (v.timestampValue !== undefined) res[k] = v.timestampValue;
    else if (v.nullValue !== undefined) res[k] = null;
    else if (v.mapValue !== undefined) res[k] = parseFirestoreFields(v.mapValue.fields);
    else if (v.arrayValue !== undefined) res[k] = (v.arrayValue.values || []).map(val => parseFirestoreFields({ x: val }).x);
    else res[k] = v;
  }
  return res;
}

async function main() {
  console.log('====================================================');
  console.log('EXECUTING APPROVED FINAL DELETION OF 2 PAYMENTS');
  console.log('====================================================\n');

  // Step 1: Read the existing Phase 1 backup
  const backupFullPath = path.resolve(process.cwd(), BACKUP_FILE);
  if (!fs.existsSync(backupFullPath)) {
    throw new Error(`CRITICAL: Backup file ${BACKUP_FILE} not found!`);
  }
  const backupContent = JSON.parse(fs.readFileSync(backupFullPath, 'utf8'));
  console.log(`[Step 1] Verified existing Phase 1 backup: ${BACKUP_FILE}`);
  console.log(`         Backup generated at: ${backupContent.generatedAt}`);

  // Step 2: Connect with project token
  const token = await getAccessToken();
  if (!token) throw new Error('Could not get token');
  console.log(`[Step 2] Authenticated with Firebase project: ${PROJECT_ID}`);

  // Step 3: Fetch both exact document IDs immediately before deletion
  console.log('\n[Step 3] Fetching and verifying both exact target documents immediately before deletion...');
  
  const doc1Url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments/${TARGET_1.id}`;
  const doc2Url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments/${TARGET_2.id}`;

  const res1 = await requestJson(doc1Url, token, 'GET');
  const res2 = await requestJson(doc2Url, token, 'GET');

  if (res1.status !== 200) {
    throw new Error(`CRITICAL ABORT: Document ${TARGET_1.id} returned HTTP ${res1.status}! Aborting deletion.`);
  }
  if (res2.status !== 200) {
    throw new Error(`CRITICAL ABORT: Document ${TARGET_2.id} returned HTTP ${res2.status}! Aborting deletion.`);
  }

  const p1 = parseFirestoreFields(res1.data.fields);
  const p2 = parseFirestoreFields(res2.data.fields);

  // Validate Target 1
  if (p1.companyId !== TARGET_1.expectedCompanyId) {
    throw new Error(`CRITICAL ABORT: Doc 1 companyId '${p1.companyId}' != '${TARGET_1.expectedCompanyId}'`);
  }
  if (p1.amount !== TARGET_1.expectedAmount) {
    throw new Error(`CRITICAL ABORT: Doc 1 amount '${p1.amount}' != '${TARGET_1.expectedAmount}'`);
  }
  if (p1.paymentMethod !== TARGET_1.expectedMethod) {
    throw new Error(`CRITICAL ABORT: Doc 1 method '${p1.paymentMethod}' != '${TARGET_1.expectedMethod}'`);
  }

  // Validate Target 2
  if (p2.companyId !== TARGET_2.expectedCompanyId) {
    throw new Error(`CRITICAL ABORT: Doc 2 companyId '${p2.companyId}' != '${TARGET_2.expectedCompanyId}'`);
  }
  if (p2.amount !== TARGET_2.expectedAmount) {
    throw new Error(`CRITICAL ABORT: Doc 2 amount '${p2.amount}' != '${TARGET_2.expectedAmount}'`);
  }
  if (p2.paymentMethod !== TARGET_2.expectedMethod) {
    throw new Error(`CRITICAL ABORT: Doc 2 method '${p2.paymentMethod}' != '${TARGET_2.expectedMethod}'`);
  }

  console.log('         Target 1 verified: ID=' + TARGET_1.id + ', Amount=₹' + p1.amount + ', Method=' + p1.paymentMethod + ', Company=' + p1.companyId);
  console.log('         Target 2 verified: ID=' + TARGET_2.id + ', Amount=₹' + p2.amount + ', Method=' + p2.paymentMethod + ', Company=' + p2.companyId);

  // Also pre-check the preserved invoice inv-sjem-26-27-008
  const invPreserveUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices/${PRESERVE_INVOICE_ID}`;
  const preInvRes = await requestJson(invPreserveUrl, token, 'GET');
  if (preInvRes.status !== 200) {
    throw new Error(`CRITICAL ABORT: Preserved invoice ${PRESERVE_INVOICE_ID} could not be fetched (HTTP ${preInvRes.status})`);
  }
  const preInvData = parseFirestoreFields(preInvRes.data.fields);
  console.log(`         Preserved Invoice verified: ID=${PRESERVE_INVOICE_ID}, Number=${preInvData.invoiceNumber}, Customer=${preInvData.customer?.companyName || preInvData.customer?.name}, Total=₹${preInvData.grandTotal}`);

  // Step 4: Execute targeted deletions
  console.log('\n[Step 4] Executing targeted DELETE operations...');
  
  const delRes1 = await requestJson(doc1Url, token, 'DELETE');
  if (delRes1.status !== 200 && delRes1.status !== 204) {
    throw new Error(`Failed to delete Target 1: HTTP ${delRes1.status}`);
  }
  console.log(`         Deleted Target 1 [${TARGET_1.id}] -> HTTP ${delRes1.status} SUCCESS`);

  const delRes2 = await requestJson(doc2Url, token, 'DELETE');
  if (delRes2.status !== 200 && delRes2.status !== 204) {
    throw new Error(`Failed to delete Target 2: HTTP ${delRes2.status}`);
  }
  console.log(`         Deleted Target 2 [${TARGET_2.id}] -> HTTP ${delRes2.status} SUCCESS`);

  // Step 5: Verify both document IDs no longer exist (HTTP 404)
  console.log('\n[Step 5] Verifying deleted documents are completely removed...');
  const postCheck1 = await requestJson(doc1Url, token, 'GET');
  const postCheck2 = await requestJson(doc2Url, token, 'GET');

  if (postCheck1.status !== 404) {
    throw new Error(`Verification failure: Document ${TARGET_1.id} still returned HTTP ${postCheck1.status}`);
  }
  if (postCheck2.status !== 404) {
    throw new Error(`Verification failure: Document ${TARGET_2.id} still returned HTTP ${postCheck2.status}`);
  }
  console.log(`         Document ${TARGET_1.id} -> HTTP 404 NOT FOUND (Confirmed deleted)`);
  console.log(`         Document ${TARGET_2.id} -> HTTP 404 NOT FOUND (Confirmed deleted)`);

  // Step 6: Verify invoice inv-sjem-26-27-008 still exists and is unchanged
  console.log('\n[Step 6] Verifying invoice inv-sjem-26-27-008 is preserved intact...');
  const postInvRes = await requestJson(invPreserveUrl, token, 'GET');
  if (postInvRes.status !== 200) {
    throw new Error(`CRITICAL: Invoice ${PRESERVE_INVOICE_ID} was unexpectedly altered or missing! HTTP ${postInvRes.status}`);
  }
  const postInvData = parseFirestoreFields(postInvRes.data.fields);
  if (postInvData.grandTotal !== preInvData.grandTotal) {
    throw new Error(`Invoice grandTotal changed from ${preInvData.grandTotal} to ${postInvData.grandTotal}`);
  }
  if (postInvData.invoiceNumber !== preInvData.invoiceNumber) {
    throw new Error(`Invoice number changed!`);
  }
  console.log(`         Invoice ${PRESERVE_INVOICE_ID} verified intact: Number=${postInvData.invoiceNumber}, Grand Total=₹${postInvData.grandTotal}, Status=${postInvData.status}`);

  // Step 7: Verify payments collection state
  console.log('\n[Step 7] Auditing full payments collection in Firestore...');
  const allPaymentsUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments?pageSize=300`;
  const allPaymentsRes = await requestJson(allPaymentsUrl, token, 'GET');
  const remainingPayments = allPaymentsRes.data?.documents || [];
  console.log(`         Total payments remaining in Firestore: ${remainingPayments.length}`);

  // Step 8: Verify invoices collection count
  const allInvoicesUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices?pageSize=300`;
  const allInvoicesRes = await requestJson(allInvoicesUrl, token, 'GET');
  const allInvoices = allInvoicesRes.data?.documents || [];
  console.log(`         Total invoices remaining in Firestore: ${allInvoices.length} (Expected: 35)`);

  console.log('\n====================================================');
  console.log('DELETION AND VERIFICATION COMPLETED WITH 100% SUCCESS');
  console.log('====================================================');
}

main().catch(err => {
  console.error('\nEXECUTION FAILED:', err);
  process.exit(1);
});

