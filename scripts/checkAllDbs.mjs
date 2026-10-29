import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';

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

async function listDbs(token) {
  return await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases`, token);
}

async function main() {
  const token = await getAccessToken();
  const dbs = await listDbs(token);
  console.log('Databases in project:');
  for (const db of dbs.databases || []) {
    const dbId = db.name.split('/').pop();
    console.log(`\n=== Database: ${dbId} ===`);
    const invUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${dbId}/documents/invoices?pageSize=100`;
    const res = await fetchJson(invUrl, token);
    console.log(`Invoices count: ${res.documents?.length || 0}`);
    for (const doc of res.documents || []) {
      const invNum = doc.fields?.invoiceNumber?.stringValue;
      const comp = doc.fields?.companyId?.stringValue;
      console.log(` - ${invNum} (${comp}) [ID: ${doc.name.split('/').pop()}]`);
    }
  }
}

main().catch(console.error);
