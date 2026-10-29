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
  console.log('PRODUCTION FIRESTORE INVOICE PAYMENT STATUS AUDIT');
  console.log('================================================================================');
  console.log(`Database: projects/${PROJECT_ID}/databases/${NAMED_DB}\n`);

  const token = await getAccessToken();

  // 1. Fetch all invoices
  const rawInvoices = await fetchAllCollectionDocs('invoices', token);
  const invoices = rawInvoices.map(decodeFirestoreDoc);

  // 2. Fetch all payments
  const rawPayments = await fetchAllCollectionDocs('payments', token);
  const payments = rawPayments.map(decodeFirestoreDoc);

  console.log(`Total Invoices in DB: ${invoices.length}`);
  console.log(`Total Payments in DB: ${payments.length}`);

  console.log('\n--- Live Payment Documents in Firestore ---');
  for (const p of payments) {
    console.log(`  * ID: ${p.id}`);
    console.log(`    Company:        ${p.companyId}`);
    console.log(`    Amount:         Rs.${p.amount}`);
    console.log(`    Method:         ${p.paymentMethod}`);
    console.log(`    Status:         ${p.status}`);
    console.log(`    Invoice ID:     ${p.invoiceId}`);
    console.log(`    Invoice Number: ${p.invoiceNumber}`);
    console.log(`    Customer:       ${p.customerName}`);
    console.log('');
  }

  // 3. Inspect every invoice
  console.log('--- Inspecting Payment Status for all 35 Invoices ---');

  const sjemInvoices = invoices.filter(i => i.companyId === 'sjem');
  const mntsInvoices = invoices.filter(i => i.companyId === 'mnts');

  console.log(`SJEM Invoices: ${sjemInvoices.length}`);
  console.log(`MNTS Invoices: ${mntsInvoices.length}\n`);

  const affectedInvoices = [];

  for (const inv of invoices) {
    // Check payments linked by invoiceId
    const linkedById = payments.filter(p => p.invoiceId === inv.id);
    const activeLinkedById = linkedById.filter(p => p.status !== 'voided');

    // Check payments linked by invoiceNumber
    const linkedByNumber = payments.filter(p => p.invoiceNumber === inv.invoiceNumber && p.companyId === inv.companyId);
    const activeLinkedByNumber = linkedByNumber.filter(p => p.status !== 'voided');

    const rawTotalPaid = activeLinkedById.reduce((sum, p) => sum + (p.amount || 0), 0);
    const grandTotal = inv.grandTotal || 0;
    const balanceDue = Math.max(0, grandTotal - rawTotalPaid);

    // Document-level fields
    const docStatus = inv.status;
    const docTotalPaid = inv.totalPaid !== undefined ? inv.totalPaid : 0;

    // Check if Paid, Partially Paid, or non-zero totalPaid
    const isDocPaidOrPartial = docStatus === 'paid' || docStatus === 'partially_paid' || docTotalPaid > 0;
    const isComputedPaidOrPartial = rawTotalPaid > 0;
    const hasNumberMatch = activeLinkedByNumber.length > 0;

    if (isDocPaidOrPartial || isComputedPaidOrPartial || hasNumberMatch) {
      affectedInvoices.push({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        companyId: inv.companyId,
        docStatus,
        docTotalPaid,
        grandTotal,
        balanceDue,
        linkedById,
        linkedByNumber,
        isDraft: docStatus === 'draft'
      });
    }
  }

  console.log(`Found ${affectedInvoices.length} invoice(s) with potential payment associations or non-unpaid status.\n`);

  for (const aff of affectedInvoices) {
    console.log(`- Invoice ID:     ${aff.id}`);
    console.log(`  Invoice Number: ${aff.invoiceNumber || '(Unnumbered Draft)'}`);
    console.log(`  Company:        ${aff.companyId.toUpperCase()}`);
    console.log(`  Document Status: ${aff.docStatus}`);
    console.log(`  Doc totalPaid:  Rs.${aff.docTotalPaid}`);
    console.log(`  Grand Total:    Rs.${aff.grandTotal}`);
    console.log(`  Balance Due:    Rs.${aff.balanceDue}`);
    console.log(`  Is Draft:       ${aff.isDraft}`);
    console.log(`  Linked by invoiceId (${aff.linkedById.length}):`);
    for (const p of aff.linkedById) {
      console.log(`    -> ${p.id} (Rs.${p.amount}, ${p.status}, method: ${p.paymentMethod})`);
    }
    console.log(`  Linked by invoiceNumber match (${aff.linkedByNumber.length}):`);
    for (const p of aff.linkedByNumber) {
      console.log(`    -> ${p.id} (Rs.${p.amount}, ${p.status}, targetInvId: ${p.invoiceId})`);
    }
    console.log('');
  }

  // 4. Also print complete status breakdown across all 35 invoices
  console.log('='.repeat(90));
  console.log('COMPLETE STATUS INVENTORY ACROSS ALL 35 INVOICES');
  console.log('='.repeat(90));
  const statusCounts = {};
  for (const inv of invoices) {
    statusCounts[inv.status] = (statusCounts[inv.status] || 0) + 1;
  }
  console.log('Document status distribution in Firestore:');
  for (const [st, count] of Object.entries(statusCounts)) {
    console.log(`  - status '${st}': ${count} invoice(s)`);
  }

  const nonZeroTotalPaid = invoices.filter(i => (i.totalPaid || 0) > 0);
  console.log(`Invoices with totalPaid > 0 in document: ${nonZeroTotalPaid.length}`);

  return {
    invoices,
    payments,
    affectedInvoices
  };
}

main().catch(err => {
  console.error('Audit failed:', err);
  process.exit(1);
});
