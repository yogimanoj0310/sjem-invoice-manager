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
    https.get(url, { headers: { Authorization: 'Bearer ' + token } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

function decodeFirestoreDoc(doc) {
  const res = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    if (v.stringValue !== undefined) res[k] = v.stringValue;
    else if (v.integerValue !== undefined) res[k] = parseInt(v.integerValue, 10);
    else if (v.doubleValue !== undefined) res[k] = v.doubleValue;
    else if (v.booleanValue !== undefined) res[k] = v.booleanValue;
  }
  return res;
}

async function main() {
  const token = await getAccessToken();
  const invRes = await requestJson(
    'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/' + NAMED_DB + '/documents/invoices?pageSize=100',
    token
  );
  const pmtRes = await requestJson(
    'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/' + NAMED_DB + '/documents/payments?pageSize=100',
    token
  );

  const invoices = invRes.documents.map(decodeFirestoreDoc);
  const payments = pmtRes.documents.map(decodeFirestoreDoc);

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

  const results = [];
  for (const pid of resetPaymentIds) {
    const p = payments.find(x => x.id === pid);
    const inv = invoices.find(x => x.id === p.invoiceId);
    results.push({
      invoiceNumber: inv.invoiceNumber,
      invoiceId: inv.id,
      customerName: inv.customerName,
      grandTotal: inv.grandTotal,
      beforeStatus: 'paid',
      afterStatus: inv.status,
      beforeTotalPaid: inv.grandTotal,
      afterTotalPaid: inv.totalPaid,
      outstandingBalance: inv.grandTotal - inv.totalPaid,
      paymentId: p.id,
      paymentAmount: p.amount,
      beforePaymentStatus: 'active',
      afterPaymentStatus: p.status,
      voidReason: p.voidReason
    });
  }

  console.log(JSON.stringify(results, null, 2));
}

main().catch(console.error);
