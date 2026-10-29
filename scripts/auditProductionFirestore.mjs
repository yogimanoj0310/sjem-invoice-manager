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
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    }).on('error', reject);
  });
}

async function main() {
  const token = await getAccessToken();

  console.log('=== 1. AUDITING FIRESTORE DATABASE METADATA & PITR ===');
  const dbUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}`;
  const dbInfo = await fetchJson(dbUrl, token);
  console.log('Database Info:', JSON.stringify(dbInfo.body, null, 2));

  console.log('\n=== 2. AUDITING BACKUP SCHEDULES ===');
  const schedulesUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/backupSchedules`;
  const schedulesInfo = await fetchJson(schedulesUrl, token);
  console.log('Backup Schedules:', JSON.stringify(schedulesInfo.body, null, 2));

  console.log('\n=== 3. AUDITING (default) DATABASE METADATA ===');
  const defaultDbUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)`;
  const defaultDbInfo = await fetchJson(defaultDbUrl, token);
  console.log('Default Database Info:', JSON.stringify(defaultDbInfo.body, null, 2));

  console.log('\n=== 4. AUDITING CLOUD STORAGE BUCKETS (FOR EXPORTS/BACKUPS) ===');
  const bucketsUrl = `https://storage.googleapis.com/storage/v1/b?project=${PROJECT_ID}`;
  const bucketsInfo = await fetchJson(bucketsUrl, token);
  console.log('GCS Buckets:', JSON.stringify(bucketsInfo.body, null, 2));

  console.log('\n=== 5. AUDITING FIRESTORE COLLECTIONS & DOCUMENT COUNTS ===');
  const collections = [
    'invoices',
    'payments',
    'customers',
    'services',
    'quotations',
    'companies',
    'companyMemberships',
    'counters'
  ];

  for (const coll of collections) {
    const collUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/${coll}?pageSize=100`;
    const collRes = await fetchJson(collUrl, token);
    const docs = collRes.body?.documents || [];
    console.log(`Collection [${coll}]: ${docs.length} documents found`);
    if (docs.length > 0 && docs.length <= 5) {
      for (const d of docs) {
        console.log(`  - Doc: ${d.name.split('/').pop()}`);
      }
    } else if (docs.length > 5) {
      console.log(`  - Showing first 3:`);
      for (const d of docs.slice(0, 3)) {
        console.log(`    * ${d.name.split('/').pop()}`);
      }
    }
  }

  // Also check subcollections for companies
  const companyIds = ['sjem', 'mnts'];
  for (const cid of companyIds) {
    const subUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/${cid}/counters`;
    const subRes = await fetchJson(subUrl, token);
    const subDocs = subRes.body?.documents || [];
    console.log(`Collection [companies/${cid}/counters]: ${subDocs.length} documents found`);
    for (const d of subDocs) {
      console.log(`  - Doc: ${d.name.split('/').pop()}`);
      console.log('    Fields:', JSON.stringify(d.fields, null, 2));
    }
  }
}

main().catch(err => {
  console.error('Fatal audit error:', err);
  process.exit(1);
});
