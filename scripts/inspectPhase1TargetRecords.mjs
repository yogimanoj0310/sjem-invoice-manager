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

function fetchJson(url, token) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'Authorization': `Bearer ${token}` } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    }).on('error', reject);
  });
}

async function fetchAll(collectionName, token) {
  let docs = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/${collectionName}?pageSize=300${pageToken ? '&pageToken=' + pageToken : ''}`;
    const res = await fetchJson(url, token);
    if (res.documents) docs.push(...res.documents);
    pageToken = res.nextPageToken;
  } while (pageToken);
  return docs;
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
  const token = await getAccessToken();
  const rawPayments = await fetchAll('payments', token);
  const rawInvoices = await fetchAll('invoices', token);

  const payments = rawPayments.map(doc => {
    const id = doc.name.split('/').pop();
    const data = parseFirestoreFields(doc.fields);
    return { id, docName: doc.name, rawDoc: doc, ...data };
  });

  const invoices = rawInvoices.map(doc => {
    const id = doc.name.split('/').pop();
    const data = parseFirestoreFields(doc.fields);
    return { id, docName: doc.name, rawDoc: doc, ...data };
  });

  console.log(`=== LIVE PAYMENTS (${payments.length}) ===`);
  for (const p of payments) {
    console.log(JSON.stringify({
      id: p.id,
      amount: p.amount,
      status: p.status,
      paymentMethod: p.paymentMethod,
      paymentDate: p.paymentDate,
      referenceNumber: p.referenceNumber,
      receiptNumber: p.receiptNumber,
      companyId: p.companyId,
      customerId: p.customerId,
      customerName: p.customerName,
      invoiceId: p.invoiceId,
      invoiceNumber: p.invoiceNumber
    }, null, 2));
  }

  console.log(`\n=== INVOICE SEARCH FOR SJEM/26-27/008 ===`);
  const inv008Matches = invoices.filter(i => (i.invoiceNumber || '').trim() === 'SJEM/26-27/008');
  console.log(`Invoices matching number 'SJEM/26-27/008': ${inv008Matches.length}`);
  for (const inv of inv008Matches) {
    console.log(JSON.stringify({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      companyId: inv.companyId,
      status: inv.status,
      invoiceDate: inv.invoiceDate,
      grandTotal: inv.grandTotal,
      taxableAmount: inv.taxableAmount,
      totalGstAmount: inv.totalGstAmount,
      customer: inv.customer?.companyName || inv.customer?.name,
      customerId: inv.customerId,
      itemsCount: inv.items?.length
    }, null, 2));
  }

  // Also search for the invoiceId that the 2 active payments link to
  console.log(`\n=== INVOICE SEARCH FOR ACTIVE PAYMENTS INVOICE ID ===`);
  const paymentInvoiceIds = new Set(payments.map(p => p.invoiceId).filter(Boolean));
  for (const invId of paymentInvoiceIds) {
    const matched = invoices.find(i => i.id === invId);
    if (matched) {
      console.log(`Invoice with ID [${invId}] found:`);
      console.log(JSON.stringify({
        id: matched.id,
        invoiceNumber: matched.invoiceNumber,
        companyId: matched.companyId,
        status: matched.status,
        invoiceDate: matched.invoiceDate,
        grandTotal: matched.grandTotal,
        customer: matched.customer?.companyName || matched.customer?.name,
        customerId: matched.customerId,
      }, null, 2));
    } else {
      console.log(`Invoice with ID [${invId}] NOT FOUND in invoices collection!`);
    }
  }

  // Search if any invoice number contains 008 or 021 or similar
  console.log(`\n=== INVOICES WITH '008' OR '021' IN NUMBER ===`);
  for (const inv of invoices) {
    if ((inv.invoiceNumber || '').includes('008') || (inv.invoiceNumber || '').includes('021')) {
      console.log(` - ${inv.invoiceNumber} (ID: ${inv.id}, company: ${inv.companyId}, grandTotal: ₹${inv.grandTotal}, status: ${inv.status}, customer: ${inv.customer?.companyName || inv.customer?.name})`);
    }
  }

  // Create backup of both payments and any matching invoices
  const backupDir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `target_deletion_preview_${timestamp}.json`);
  const backupData = {
    generatedAt: new Date().toISOString(),
    projectId: PROJECT_ID,
    databaseId: NAMED_DB,
    targetInvoiceNumber: 'SJEM/26-27/008',
    activePayments: payments,
    matchingInvoicesByNumber: inv008Matches,
    invoicesLinkedToActivePayments: invoices.filter(i => paymentInvoiceIds.has(i.id)),
  };

  fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), 'utf8');
  console.log(`\nPreview backup written to: ${backupPath}`);
}

main().catch(console.error);

