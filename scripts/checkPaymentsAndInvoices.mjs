import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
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

async function main() {
  const token = await getAccessToken();
  const paymentsUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments`;
  const pList = await fetchJson(paymentsUrl, token);
  console.log('Payments in Firestore:', JSON.stringify(pList, null, 2));

  // Also query all invoices to see how many and what statuses
  const invUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices?pageSize=50`;
  const invList = await fetchJson(invUrl, token);
  console.log(`Invoices count: ${invList.documents?.length || 0}`);
  for (const doc of invList.documents || []) {
    const invNum = doc.fields?.invoiceNumber?.stringValue;
    const comp = doc.fields?.companyId?.stringValue;
    const status = doc.fields?.status?.stringValue;
    const totalPaid = doc.fields?.totalPaid?.numberValue || doc.fields?.totalPaid?.integerValue;
    const grandTotal = doc.fields?.grandTotal?.integerValue || doc.fields?.grandTotal?.doubleValue;
    console.log(`Invoice: ${invNum} | Company: ${comp} | Status: ${status} | TotalPaid: ${totalPaid} | GrandTotal: ${grandTotal} | ID: ${doc.name.split('/').pop()}`);
  }
}

main().catch(console.error);
