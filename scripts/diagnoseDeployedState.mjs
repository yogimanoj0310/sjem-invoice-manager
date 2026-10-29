import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const token = config?.tokens?.access_token;
  return token;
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
  console.log('Fetching Firebase Rules Releases...');
  const releases = await fetchJson(`https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}/releases`, token);
  console.log('Releases:', JSON.stringify(releases, null, 2));

  for (const rel of releases.releases || []) {
    console.log(`\n=== Release: ${rel.name} ===`);
    console.log(`Ruleset: ${rel.rulesetName}, updated: ${rel.updateTime}`);
    const ruleset = await fetchJson(`https://firebaserules.googleapis.com/v1/${rel.rulesetName}`, token);
    const rulesContent = ruleset?.source?.files?.[0]?.content || '';
    console.log('Has /payments rule?', rulesContent.includes('/payments/'));
    console.log('Has match /invoices?', rulesContent.includes('/invoices/'));
    console.log('Has match /quotations?', rulesContent.includes('/quotations/'));
  }

  // Also query firestore for SJEM/26-27/008 and MNTS/26-27/002
  console.log('\nQuerying Firestore documents...');
  const invBase = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices`;
  const invList = await fetchJson(invBase, token);
  const docs = invList.documents || [];
  console.log(`Found ${docs.length} invoices.`);
  for (const doc of docs) {
    const fields = doc.fields || {};
    const invNum = fields.invoiceNumber?.stringValue;
    if (invNum === 'SJEM/26-27/008' || invNum === 'MNTS/26-27/002' || invNum?.includes('008') || invNum?.includes('002')) {
      console.log(`\n--- Invoice ${invNum} (${doc.name}) ---`);
      console.log('Fields:', JSON.stringify(fields, null, 2));
    }
  }
}

main().catch(console.error);
