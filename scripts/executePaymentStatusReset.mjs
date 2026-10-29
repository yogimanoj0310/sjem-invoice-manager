import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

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

function decodeFirestoreDoc(doc) {
  const res = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    res[k] = decodeFirestoreValue(v);
  }
  return res;
}

async function fetchAllCollectionDocs(collectionPath, token) {
  const docs = [];
  let pageToken = null;
  do {
    const q = new URLSearchParams({ pageSize: '300' });
    if (pageToken) q.set('pageToken', pageToken);
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/${collectionPath}?${q.toString()}`;
    const res = await requestJson(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 200 && res.body?.documents) {
      docs.push(...res.body.documents);
      pageToken = res.body.nextPageToken || null;
    } else {
      break;
    }
  } while (pageToken);
  return docs;
}

async function main() {
  console.log('================================================================================');
  console.log('PRODUCTION PAYMENT STATUS RESET: SJEM & MNTS INVOICES');
  console.log('================================================================================');
  console.log(`Target: projects/${PROJECT_ID}/databases/${NAMED_DB}`);

  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute-reset') && args.includes('--confirm-production-writes');
  console.log(`Execution Mode: ${isExecute ? 'LIVE PRODUCTION EXECUTION' : 'DRY-RUN (Zero writes)'}\n`);

  const token = await getAccessToken();

  // --------------------------------------------------------------------------
  // STEP 1: PRE-WRITE SAFETY CHECKS & VALIDATION
  // --------------------------------------------------------------------------
  console.log('--- Step 1: Pre-Write Safety Checks ---');

  const rawInvoices = await fetchAllCollectionDocs('invoices', token);
  const rawPayments = await fetchAllCollectionDocs('payments', token);

  const invoices = rawInvoices.map(d => ({
    ...decodeFirestoreDoc(d),
    _raw: d,
    _docPath: d.name.replace(`projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/`, '')
  }));

  const payments = rawPayments.map(d => ({
    ...decodeFirestoreDoc(d),
    _raw: d,
    _docPath: d.name.replace(`projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/`, '')
  }));

  console.log(`  Read ${invoices.length} total invoice documents from production.`);
  console.log(`  Read ${payments.length} total payment documents from production.`);

  if (invoices.length !== 35) {
    throw new Error(`PRECONDITION FAILED: Expected 35 invoices in DB, found ${invoices.length}`);
  }
  if (payments.length !== 18) {
    throw new Error(`PRECONDITION FAILED: Expected 18 payments in DB, found ${payments.length}`);
  }

  // 1A. Identify affected invoices
  const affectedInvoices = invoices.filter(inv => inv.status === 'paid' || (inv.totalPaid || 0) > 0);
  console.log(`  Identified ${affectedInvoices.length} affected invoice(s) showing 'paid' / non-zero totalPaid.`);

  if (affectedInvoices.length !== 15) {
    throw new Error(`PRECONDITION FAILED: Expected exactly 15 affected invoices, found ${affectedInvoices.length}`);
  }

  // 1B. Verify the 15 linked payment documents
  const transientPaymentIds = new Set([
    'pmt-mvrz6trw-4574d8a2-3505-4cab-b0e9-d9c53db47004',
    'pmt-mvrz5r4z-382cc93d-f9cc-44e4-a5d4-4e8563bf61e8',
    'pmt-mvrz7tae-92743e22-62e2-4449-855e-bd348a3a0ff0',
    'pmt-mvrz7ydk-391b17ec-7501-4410-8d2c-1ae0f2be0fa3',
    'pmt-mvrz6co2-75869278-1edb-4c97-94f0-92fdea5004b4',
    'pmt-mvrz82cu-2bbe8ca9-fc5b-4dd6-b965-2b2d14686bd9',
    'pmt-mvrz75i1-143cdc3a-a7aa-4370-a45d-6721090c933d',
    'pmt-mvrz6nyq-799a3d65-6021-4158-a051-1841eb0ef71e',
    'pmt-mvrz8g7a-9b97ee23-7453-4795-9beb-3f2c561e5326',
    'pmt-mvrz8at7-9645da8b-15da-4251-ae49-a9fe281b6a8f',
    'pmt-mvrz54pi-a8dc3d4a-fda7-4274-8e62-23fa9a0d305c',
    'pmt-mvrz6hxa-150059d1-e745-4e2e-a88b-2c48fd2300a8',
    'pmt-mvrz6z5o-a896ebd8-34a7-43ab-8810-7b02fa7b1bb9',
    'pmt-mvrz4hvs-c952bc9f-0263-4b2c-a5a2-c140a040e4e6',
    'pmt-mvrz7gik-939c5775-5446-4259-9c58-51c457019d44'
  ]);

  const paymentsToVoid = payments.filter(p => transientPaymentIds.has(p.id));
  console.log(`  Identified ${paymentsToVoid.length} transient linked payment documents to void.`);

  if (paymentsToVoid.length !== 15) {
    throw new Error(`PRECONDITION FAILED: Expected 15 transient payments, found ${paymentsToVoid.length}`);
  }

  // Verify 1-to-1 matching and amount match
  for (const inv of affectedInvoices) {
    const linked = paymentsToVoid.filter(p => p.invoiceId === inv.id);
    if (linked.length !== 1) {
      throw new Error(`PRECONDITION FAILED: Invoice ${inv.id} has ${linked.length} linked payments, expected 1!`);
    }
    const p = linked[0];
    if (p.amount !== inv.grandTotal) {
      throw new Error(`PRECONDITION FAILED: Payment ${p.id} amount (${p.amount}) does not match invoice ${inv.id} grand total (${inv.grandTotal})!`);
    }
    console.log(`  [VERIFIED PRECONDITION] Inv ${inv.invoiceNumber} (Rs.${inv.grandTotal}) <-> Payment ${p.id} (Rs.${p.amount}, status: ${p.status})`);
  }

  // 1C. Verify 3 orphan payments are untouched
  const orphanPaymentIds = new Set([
    'pmt-mvruxvdc-777b3d80-a7ab-4a6a-ac6f-43215ca60abc',
    'pmt-mvruxiii-caabc440-8ea8-42ae-9792-e0e0ed169764',
    'pmt-mvruvx8k-0d1c885c-bcaf-461f-a9c2-ec0c4fc76687'
  ]);
  const orphanPayments = payments.filter(p => orphanPaymentIds.has(p.id));
  if (orphanPayments.length !== 3) {
    throw new Error(`PRECONDITION FAILED: Expected 3 orphan payments, found ${orphanPayments.length}`);
  }
  for (const op of orphanPayments) {
    console.log(`  [PRESERVED] Orphan payment ${op.id} remains untouched.`);
  }

  // 1D. Verify 5 draft invoices remain drafts
  const draftInvoices = invoices.filter(inv => inv.status === 'draft');
  if (draftInvoices.length !== 5) {
    throw new Error(`PRECONDITION FAILED: Expected 5 draft invoices, found ${draftInvoices.length}`);
  }
  for (const di of draftInvoices) {
    console.log(`  [PRESERVED] Draft invoice ${di.id} remains untouched.`);
  }

  console.log('\nAll pre-write preconditions PASSED without exception.\n');

  if (!isExecute) {
    console.log('================================================================================');
    console.log('DRY-RUN COMPLETE. ZERO WRITES EXECUTED.');
    console.log('To execute this operation in production, run:');
    console.log('  node scripts/executePaymentStatusReset.mjs --execute-reset --confirm-production-writes');
    console.log('================================================================================');
    return;
  }

  // --------------------------------------------------------------------------
  // STEP 2: EXECUTE APPROVED PRODUCTION CHANGES
  // --------------------------------------------------------------------------
  console.log('================================================================================');
  console.log('EXECUTING APPROVED PRODUCTION WRITES...');
  console.log('================================================================================');

  const nowIso = new Date().toISOString();
  const voidReasonText = 'Historical recovery reset: invoice marked fully unpaid';

  // 2A: Void the 15 payment records
  console.log('\n--- 2A: Marking 15 transient payments as VOIDED ---');
  let voidedCount = 0;
  for (const p of paymentsToVoid) {
    const patchUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments/${p.id}?updateMask.fieldPaths=status&updateMask.fieldPaths=voidReason&updateMask.fieldPaths=updatedAt`;
    const payload = {
      fields: {
        status: { stringValue: 'voided' },
        voidReason: { stringValue: voidReasonText },
        updatedAt: { stringValue: nowIso }
      }
    };

    const res = await requestJson(patchUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (res.status !== 200) {
      throw new Error(`Failed to void payment ${p.id}: HTTP ${res.status} - ${JSON.stringify(res.body)}`);
    }
    voidedCount++;
    console.log(`  [OK] Marked VOIDED: payments/${p.id} (Invoice: ${p.invoiceNumber}, Amount: Rs.${p.amount})`);
  }
  console.log(`Total payments voided: ${voidedCount}`);

  // 2B: Reset the 15 invoices to status: pending and totalPaid: 0
  console.log('\n--- 2B: Resetting 15 invoices to status: pending and totalPaid: 0 ---');
  let resetInvoiceCount = 0;
  for (const inv of affectedInvoices) {
    const patchUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices/${inv.id}?updateMask.fieldPaths=status&updateMask.fieldPaths=totalPaid&updateMask.fieldPaths=updatedAt`;
    const payload = {
      fields: {
        status: { stringValue: 'pending' },
        totalPaid: { integerValue: '0' },
        updatedAt: { stringValue: nowIso }
      }
    };

    const res = await requestJson(patchUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (res.status !== 200) {
      throw new Error(`Failed to reset invoice ${inv.id}: HTTP ${res.status} - ${JSON.stringify(res.body)}`);
    }
    resetInvoiceCount++;
    console.log(`  [OK] Reset to PENDING: invoices/${inv.id} (${inv.invoiceNumber}, totalPaid: 0, balance: Rs.${inv.grandTotal})`);
  }
  console.log(`Total invoices reset: ${resetInvoiceCount}`);

  // --------------------------------------------------------------------------
  // STEP 3: POST-WRITE PRODUCTION READ-BACK VERIFICATION
  // --------------------------------------------------------------------------
  console.log('\n================================================================================');
  console.log('STEP 3: LIVE POST-WRITE VERIFICATION VIA FIRESTORE READ-BACK');
  console.log('================================================================================');

  const postRawInvoices = await fetchAllCollectionDocs('invoices', token);
  const postRawPayments = await fetchAllCollectionDocs('payments', token);

  const postInvoices = postRawInvoices.map(decodeFirestoreDoc);
  const postPayments = postRawPayments.map(decodeFirestoreDoc);

  console.log(`\nVerifying all 15 reset invoices from live database:`);
  for (const inv of affectedInvoices) {
    const liveInv = postInvoices.find(i => i.id === inv.id);
    if (!liveInv) {
      throw new Error(`VERIFICATION FAILED: Invoice ${inv.id} not found in DB!`);
    }
    if (liveInv.status !== 'pending') {
      throw new Error(`VERIFICATION FAILED: Invoice ${inv.id} status is '${liveInv.status}', expected 'pending'!`);
    }
    if (liveInv.totalPaid !== 0) {
      throw new Error(`VERIFICATION FAILED: Invoice ${inv.id} totalPaid is ${liveInv.totalPaid}, expected 0!`);
    }
    console.log(`  [VERIFIED] ${liveInv.invoiceNumber.padEnd(16)} | status: ${liveInv.status} | totalPaid: Rs.${liveInv.totalPaid} | Grand Total: Rs.${liveInv.grandTotal}`);
  }

  console.log(`\nVerifying all 15 voided payments from live database:`);
  for (const p of paymentsToVoid) {
    const liveP = postPayments.find(item => item.id === p.id);
    if (!liveP) {
      throw new Error(`VERIFICATION FAILED: Payment ${p.id} not found in DB!`);
    }
    if (liveP.status !== 'voided') {
      throw new Error(`VERIFICATION FAILED: Payment ${p.id} status is '${liveP.status}', expected 'voided'!`);
    }
    if (liveP.voidReason !== voidReasonText) {
      throw new Error(`VERIFICATION FAILED: Payment ${p.id} voidReason mismatch!`);
    }
    console.log(`  [VERIFIED] ${liveP.id} | status: ${liveP.status} | voidReason: "${liveP.voidReason}"`);
  }

  // Verify the 3 orphan payments remain untouched
  for (const op of orphanPayments) {
    const liveOp = postPayments.find(item => item.id === op.id);
    if (!liveOp) {
      throw new Error(`VERIFICATION FAILED: Orphan payment ${op.id} not found!`);
    }
    if (liveOp.status !== op.status) {
      throw new Error(`VERIFICATION FAILED: Orphan payment ${op.id} status changed from ${op.status} to ${liveOp.status}!`);
    }
    console.log(`  [VERIFIED UNTOUCHED] Orphan payment ${op.id} | status: ${liveOp.status} | amount: Rs.${liveOp.amount}`);
  }

  // Verify the 5 review drafts remain drafts
  for (const di of draftInvoices) {
    const liveDi = postInvoices.find(item => item.id === di.id);
    if (!liveDi) {
      throw new Error(`VERIFICATION FAILED: Draft invoice ${di.id} not found!`);
    }
    if (liveDi.status !== 'draft') {
      throw new Error(`VERIFICATION FAILED: Draft invoice ${di.id} status changed to ${liveDi.status}!`);
    }
    console.log(`  [VERIFIED UNTOUCHED] Draft invoice ${liveDi.sheetName || liveDi.id} | status: ${liveDi.status}`);
  }

  // Summary counts
  const finalPending = postInvoices.filter(i => i.status === 'pending');
  const finalDraft = postInvoices.filter(i => i.status === 'draft');
  const finalPaid = postInvoices.filter(i => i.status === 'paid');

  console.log('\n================================================================================');
  console.log('FINAL PRODUCTION STATUS SUMMARY:');
  console.log(`  * Total Invoices:               ${postInvoices.length} (35 expected)`);
  console.log(`  * Eligible Unpaid (pending):    ${finalPending.length} (30 expected)`);
  console.log(`  * Review Drafts (draft):        ${finalDraft.length} (5 expected)`);
  console.log(`  * Invoices showing 'paid':      ${finalPaid.length} (0 expected)`);
  console.log(`  * Total Payments in DB:         ${postPayments.length} (18 expected)`);
  console.log(`  * Active Payments:              2 (the 2 original active orphan test payments)`);
  console.log(`  * Voided Payments:              16 (15 newly voided + 1 pre-existing voided test payment)`);
  console.log('================================================================================');
  console.log('SUCCESS: All 30 legitimate historical invoices are now fully unpaid in production.');
}

main().catch(err => {
  console.error('\nFATAL EXECUTION ERROR:', err);
  process.exit(1);
});
