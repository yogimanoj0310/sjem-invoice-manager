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
  if (!token) {
    throw new Error('Could not get access token from firebase-tools.json');
  }

  console.log(`Connecting to project ${PROJECT_ID}, database ${NAMED_DB}...`);

  const rawInvoices = await fetchAll('invoices', token);
  const rawPayments = await fetchAll('payments', token);
  const rawQuotations = await fetchAll('quotations', token);

  const invoices = rawInvoices.map(doc => {
    const id = doc.name.split('/').pop();
    const data = parseFirestoreFields(doc.fields);
    return { id, docName: doc.name, ...data };
  });

  const payments = rawPayments.map(doc => {
    const id = doc.name.split('/').pop();
    const data = parseFirestoreFields(doc.fields);
    return { id, docName: doc.name, rawDoc: doc, ...data };
  });

  const quotations = rawQuotations.map(doc => {
    const id = doc.name.split('/').pop();
    const data = parseFirestoreFields(doc.fields);
    return { id, docName: doc.name, ...data };
  });

  console.log(`\n=== FIRESTORE COLLECTION COUNTS ===`);
  console.log(`Total Invoices:   ${invoices.length}`);
  console.log(`Total Payments:   ${payments.length}`);
  console.log(`Total Quotations: ${quotations.length}`);

  // Tally invoice statuses
  const invoiceStatusMap = {};
  for (const inv of invoices) {
    const s = String(inv.status || 'undefined');
    invoiceStatusMap[s] = (invoiceStatusMap[s] || 0) + 1;
  }
  console.log(`\nInvoice Statuses:`, invoiceStatusMap);

  // Tally payment statuses
  const paymentStatusMap = {};
  for (const p of payments) {
    const s = String(p.status || 'undefined');
    paymentStatusMap[s] = (paymentStatusMap[s] || 0) + 1;
  }
  console.log(`Payment Statuses:`, paymentStatusMap);

  // 1. Identify invoices whose status is VOID (case-insensitive)
  const voidInvoices = invoices.filter(inv => {
    const s = String(inv.status || '').trim().toUpperCase();
    return s === 'VOID';
  });

  console.log(`\n=== VOID INVOICES ANALYSIS ===`);
  console.log(`Total matching VOID invoices: ${voidInvoices.length}`);
  for (const vi of voidInvoices) {
    console.log(` - ID: ${vi.id} | Number: ${vi.invoiceNumber} | Company: ${vi.companyId} | Status: "${vi.status}" | Customer: ${vi.customer?.name || vi.customer?.companyName || vi.customerId}`);
  }

  // Also check if any invoice has cancelled / void / etc.
  const nonStandardInvoices = invoices.filter(inv => {
    const s = String(inv.status || '').trim().toLowerCase();
    return !['paid', 'pending', 'overdue', 'draft'].includes(s);
  });
  if (nonStandardInvoices.length > 0) {
    console.log(`\nNon-standard invoice statuses (${nonStandardInvoices.length}):`);
    for (const nsi of nonStandardInvoices) {
      console.log(` - ID: ${nsi.id} | Number: ${nsi.invoiceNumber} | Status: "${nsi.status}"`);
    }
  }

  // Map of void invoice IDs and numbers
  const voidInvoiceIds = new Set(voidInvoices.map(i => i.id));
  const voidInvoiceNumbers = new Set(voidInvoices.map(i => i.invoiceNumber).filter(Boolean));

  // 2. Find payment records linked to those VOID invoices
  // Schema relationships:
  // Payment.invoiceId === Invoice.id (or Payment.invoiceNumber === Invoice.invoiceNumber)
  const linkedPayments = payments.filter(p => {
    const matchesId = p.invoiceId && voidInvoiceIds.has(p.invoiceId);
    const matchesNum = p.invoiceNumber && voidInvoiceNumbers.has(p.invoiceNumber);
    return matchesId || matchesNum;
  });

  console.log(`\n=== LINKED PAYMENTS TO VOID INVOICES ===`);
  console.log(`Total linked payment records to VOID invoices: ${linkedPayments.length}`);
  for (const lp of linkedPayments) {
    console.log(` - Payment ID: ${lp.id} | Amount: ₹${lp.amount} | Date: ${lp.paymentDate} | Method: ${lp.paymentMethod} | Status: ${lp.status} | Linked InvoiceId: ${lp.invoiceId} | Linked InvoiceNum: ${lp.invoiceNumber}`);
  }

  // Also check all payments and their linked invoice status!
  const invoiceById = new Map(invoices.map(i => [i.id, i]));
  const invoiceByNum = new Map(invoices.map(i => [i.invoiceNumber, i]));

  console.log(`\n=== ALL PAYMENTS AUDIT (${payments.length} payments) ===`);
  for (const p of payments) {
    const linkedInv = invoiceById.get(p.invoiceId) || invoiceByNum.get(p.invoiceNumber);
    const invStatus = linkedInv ? linkedInv.status : 'ORPHAN_INVOICE_NOT_FOUND';
    console.log(`Payment [${p.id}] status="${p.status}", amount=₹${p.amount}, date=${p.paymentDate} => Invoice [${p.invoiceId || p.invoiceNumber}] status="${invStatus}"`);
  }

  // Create backup / export of the matching payment records
  const backupDir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `void_invoice_payments_backup_${timestamp}.json`);
  const backupData = {
    generatedAt: new Date().toISOString(),
    projectId: PROJECT_ID,
    databaseId: NAMED_DB,
    voidInvoicesCount: voidInvoices.length,
    voidInvoices: voidInvoices,
    linkedPaymentsCount: linkedPayments.length,
    linkedPayments: linkedPayments.map(p => ({
      id: p.id,
      docName: p.docName,
      data: parseFirestoreFields(p.rawDoc?.fields),
      rawFields: p.rawDoc?.fields,
    })),
    allPaymentsSummary: payments.map(p => {
      const inv = invoiceById.get(p.invoiceId) || invoiceByNum.get(p.invoiceNumber);
      return {
        paymentId: p.id,
        amount: p.amount,
        paymentStatus: p.status,
        invoiceId: p.invoiceId,
        invoiceNumber: p.invoiceNumber,
        invoiceStatus: inv ? inv.status : 'NOT_FOUND',
      };
    }),
  };

  fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), 'utf8');
  console.log(`\nBackup written to: ${backupPath}`);
}

main().catch(err => {
  console.error('Error during analysis:', err);
  process.exit(1);
});

