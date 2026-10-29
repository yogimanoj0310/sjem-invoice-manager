import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';
const MANIFEST_PATH = path.join(process.cwd(), 'scripts', 'import_manifest_2026_2027.json');

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config?.tokens?.access_token;
}

function requestJson(url, token) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { Authorization: `Bearer ${token}` } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    }).on('error', reject);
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
    const res = await requestJson(url, token);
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
  console.log('POST-RECOVERY PRODUCTION READ-BACK & COMPREHENSIVE VERIFICATION');
  console.log('================================================================================');
  console.log(`Target: projects/${PROJECT_ID}/databases/${NAMED_DB}\n`);

  const token = await getAccessToken();
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const allManifestInvoices = [...manifest.invoices.sjem, ...manifest.invoices.mnts];
  const manifestInvoicesById = new Map(allManifestInvoices.map(i => [i.id, i]));

  // 1. Read all invoices
  console.log('Step 1: Reading all invoices from production Firestore...');
  const rawInvoices = await fetchAllCollectionDocs('invoices', token);
  console.log(`  Fetched ${rawInvoices.length} total invoice documents from production.`);

  if (rawInvoices.length !== 35) {
    throw new Error(`CRITICAL VERIFICATION ERROR: Expected exactly 35 invoices in production, found ${rawInvoices.length}!`);
  }

  // 2. Read all customers
  console.log('\nStep 2: Reading all customers from production Firestore...');
  const rawCustomers = await fetchAllCollectionDocs('customers', token);
  console.log(`  Fetched ${rawCustomers.length} total customer documents from production.`);

  const customerIdsInDb = new Set(rawCustomers.map(c => c.name.split('/').pop()));
  if (rawCustomers.length !== 13) {
    throw new Error(`CRITICAL VERIFICATION ERROR: Expected exactly 13 customers in production, found ${rawCustomers.length}!`);
  }

  // 3. Read all payments
  console.log('\nStep 3: Reading all payments from production Firestore...');
  const rawPayments = await fetchAllCollectionDocs('payments', token);
  console.log(`  Fetched ${rawPayments.length} total payment documents from production.`);

  // 4. Read counters
  console.log('\nStep 4: Reading company counters from production Firestore...');
  const sjemCounterRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`,
    token
  );
  const mntsCounterRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/mnts/counters/26-27`,
    token
  );

  const sjemCounter = decodeFirestoreDoc(sjemCounterRes.body);
  const mntsCounter = decodeFirestoreDoc(mntsCounterRes.body);

  console.log(`  SJEM 26-27 Counter: invoiceSequence = ${sjemCounter.invoiceSequence}, quotationSequence = ${sjemCounter.quotationSequence}`);
  console.log(`  MNTS 26-27 Counter: invoiceSequence = ${mntsCounter.invoiceSequence}, quotationSequence = ${mntsCounter.quotationSequence}`);

  if (sjemCounter.invoiceSequence !== 24 || sjemCounter.quotationSequence !== 2) {
    throw new Error(`SJEM counter mismatch! Expected inv: 24, qtn: 2, got inv: ${sjemCounter.invoiceSequence}, qtn: ${sjemCounter.quotationSequence}`);
  }
  if (mntsCounter.invoiceSequence !== 9 || mntsCounter.quotationSequence !== 1) {
    throw new Error(`MNTS counter mismatch! Expected inv: 9, qtn: 1, got inv: ${mntsCounter.invoiceSequence}, qtn: ${mntsCounter.quotationSequence}`);
  }

  // 5. Compare each invoice document against manifest & workbook
  console.log('\nStep 5: Verifying each recovered invoice against manifest and workbook...');
  console.log('='.repeat(115));
  console.log(
    'Idx'.padEnd(4) + ' ' +
    'Co'.padEnd(5) + ' ' +
    'Invoice Number'.padEnd(18) + ' ' +
    'Date'.padEnd(11) + ' ' +
    'Status'.padEnd(8) + ' ' +
    'Subtotal'.padStart(11) + '  ' +
    'Tax'.padStart(11) + '  ' +
    'Total'.padStart(11) + '  ' +
    'Customer ID'.padEnd(22) + ' ' +
    'Match'
  );
  console.log('='.repeat(115));

  let eligibleCount = 0;
  let draftCount = 0;
  let eligibleTurnover = 0;
  let draftTurnover = 0;
  const discrepancies = [];

  for (let i = 0; i < rawInvoices.length; i++) {
    const rawDoc = rawInvoices[i];
    const docId = rawDoc.name.split('/').pop();
    const liveInv = decodeFirestoreDoc(rawDoc);
    const manInv = manifestInvoicesById.get(docId);

    if (!manInv) {
      discrepancies.push(`Unknown invoice ${docId} found in production that is not in manifest!`);
      continue;
    }

    const rowErrors = [];

    // Verify companyId
    if (liveInv.companyId !== manInv.companyId) {
      rowErrors.push(`Company mismatch: DB=${liveInv.companyId} vs MAN=${manInv.companyId}`);
    }

    // Verify customer linkage
    if (!customerIdsInDb.has(liveInv.customerId)) {
      rowErrors.push(`Referenced customer ${liveInv.customerId} does not exist in customers collection!`);
    }

    // Verify status
    if (liveInv.status !== manInv.status) {
      rowErrors.push(`Status mismatch: DB=${liveInv.status} vs MAN=${manInv.status}`);
    }

    // Verify totalPaid is strictly 0
    if (liveInv.totalPaid !== 0) {
      rowErrors.push(`totalPaid must be 0, got ${liveInv.totalPaid}`);
    }

    // Verify amounts
    if (Math.abs(liveInv.taxableAmount - manInv.taxableAmount) > 0.01) {
      rowErrors.push(`Taxable mismatch: DB=${liveInv.taxableAmount} vs MAN=${manInv.taxableAmount}`);
    }
    if (Math.abs(liveInv.totalGstAmount - manInv.totalGstAmount) > 0.01) {
      rowErrors.push(`GST mismatch: DB=${liveInv.totalGstAmount} vs MAN=${manInv.totalGstAmount}`);
    }
    if (Math.abs(liveInv.grandTotal - manInv.grandTotal) > 0.01) {
      rowErrors.push(`Total mismatch: DB=${liveInv.grandTotal} vs MAN=${manInv.grandTotal}`);
    }

    if (liveInv.status === 'pending') {
      eligibleCount++;
      eligibleTurnover += liveInv.grandTotal;
    } else if (liveInv.status === 'draft') {
      draftCount++;
      draftTurnover += liveInv.grandTotal;
    }

    const statusMark = rowErrors.length === 0 ? '[VERIFIED]' : '[FAIL]';
    if (rowErrors.length > 0) {
      for (const err of rowErrors) {
        discrepancies.push(`[${liveInv.invoiceNumber || docId}] ${err}`);
      }
    }

    const numDisp = liveInv.invoiceNumber || '(Draft)';
    const dateDisp = liveInv.invoiceDate || '(No Date)';
    console.log(
      String(i + 1).padStart(2) + '   ' +
      liveInv.companyId.toUpperCase().padEnd(5) + ' ' +
      numDisp.padEnd(18) + ' ' +
      dateDisp.padEnd(11) + ' ' +
      liveInv.status.padEnd(8) + ' ' +
      ('Rs.' + liveInv.taxableAmount.toFixed(2)).padStart(11) + '  ' +
      ('Rs.' + liveInv.totalGstAmount.toFixed(2)).padStart(11) + '  ' +
      ('Rs.' + liveInv.grandTotal.toFixed(2)).padStart(11) + '  ' +
      liveInv.customerId.padEnd(22) + ' ' +
      statusMark
    );
  }
  console.log('='.repeat(115));

  // 6. Verify Payment Isolation & Status
  console.log('\nStep 6: Verifying payment records, isolation, and UI payment summaries...');
  const activePayments = rawPayments.map(decodeFirestoreDoc).filter(p => p.status !== 'voided');
  const voidedPayments = rawPayments.map(decodeFirestoreDoc).filter(p => p.status === 'voided');
  const allLivePayments = rawPayments.map(decodeFirestoreDoc);

  console.log(`  Total payments in DB: ${rawPayments.length} (Active: ${activePayments.length}, Voided: ${voidedPayments.length})`);

  if (rawPayments.length !== 18) {
    discrepancies.push(`Expected 18 total payment records in DB, found ${rawPayments.length}`);
  }
  if (activePayments.length !== 2) {
    discrepancies.push(`Expected 2 active payment records in DB, found ${activePayments.length}`);
  }
  if (voidedPayments.length !== 16) {
    discrepancies.push(`Expected 16 voided payment records in DB, found ${voidedPayments.length}`);
  }

  // 6A: Verify no active payment links to any recovered invoice
  const invoiceIdsInDb = new Set(rawInvoices.map(i => i.name.split('/').pop()));
  for (const ap of activePayments) {
    if (invoiceIdsInDb.has(ap.invoiceId)) {
      discrepancies.push(`CRITICAL: Active payment ${ap.id} links to recovered invoice ${ap.invoiceId}!`);
    } else {
      console.log(`  [OK] Active payment ${ap.id} (Rs.${ap.amount}) correctly references deleted invoice ${ap.invoiceId}`);
    }
  }

  // 6B: Verify the 15 reset payments are voided with expected voidReason
  const expectedVoidReason = 'Historical recovery reset: invoice marked fully unpaid';
  const resetPaymentIds = [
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
  ];

  for (const pid of resetPaymentIds) {
    const vp = voidedPayments.find(p => p.id === pid);
    if (!vp) {
      discrepancies.push(`Transient payment ${pid} is not marked voided in DB!`);
    } else if (vp.voidReason !== expectedVoidReason) {
      discrepancies.push(`Transient payment ${pid} voidReason mismatch: "${vp.voidReason}"`);
    } else {
      console.log(`  [OK] Voided transient payment ${pid} (Rs.${vp.amount}) confirmed with reason: "${vp.voidReason}"`);
    }
  }

  // 6C: Verify UI payment summary logic on all 35 invoices
  console.log('\nStep 6C: Evaluating frontend calculatePaymentSummary() on all 35 invoices...');
  for (const rawDoc of rawInvoices) {
    const liveInv = decodeFirestoreDoc(rawDoc);
    const invPayments = allLivePayments.filter(p => p.invoiceId === liveInv.id && p.status !== 'voided');
    const computedTotalPaid = invPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const computedBalance = liveInv.grandTotal - computedTotalPaid;

    if (computedTotalPaid !== 0) {
      discrepancies.push(`Invoice ${liveInv.invoiceNumber || liveInv.id} has non-zero computed totalPaid: ${computedTotalPaid}`);
    }
    if (Math.abs(computedBalance - liveInv.grandTotal) > 0.01) {
      discrepancies.push(`Invoice ${liveInv.invoiceNumber || liveInv.id} computed balance (${computedBalance}) != grandTotal (${liveInv.grandTotal})`);
    }
  }
  console.log('  [OK] UI payment summary logic confirms 100% outstanding balance and Rs.0 paid across all 35 invoices.');

  // 7. Summary
  console.log('\n' + '='.repeat(80));
  console.log('POST-RECOVERY PRODUCTION VERIFICATION SUMMARY');
  console.log('='.repeat(80));
  console.log(`Total Invoices in Firestore:      ${rawInvoices.length} (Expected: 35)`);
  console.log(`- Eligible Invoices ('pending'):  ${eligibleCount} (Turnover: Rs.${eligibleTurnover.toFixed(2)})`);
  console.log(`- Draft Invoices ('draft'):       ${draftCount} (Turnover: Rs.${draftTurnover.toFixed(2)})`);
  console.log(`- Combined Turnover:              Rs.${(eligibleTurnover + draftTurnover).toFixed(2)}`);
  console.log(`Total Customers in Firestore:     ${rawCustomers.length} (Expected: 13)`);
  console.log(`Total Payments in Firestore:      ${rawPayments.length} (2 active orphan + 1 voided orphan + 15 voided transient)`);
  console.log(`SJEM Next Auto-Invoice:           SJEM/26-27/025`);
  console.log(`MNTS Next Auto-Invoice:           MNTS/26-27/010`);
  console.log(`Discrepancies / Errors:           ${discrepancies.length}`);

  if (discrepancies.length > 0) {
    console.error('\nDISCREPANCIES DETECTED:');
    discrepancies.forEach(d => console.error('  - ' + d));
    process.exit(1);
  }

  console.log('\nALL 35 INVOICES, 13 CUSTOMERS, 18 PAYMENTS, AND 2 COUNTERS VERIFIED 100% IN PRODUCTION.');
}

main().catch(err => {
  console.error('\nFATAL VERIFICATION ERROR:', err);
  process.exit(1);
});
