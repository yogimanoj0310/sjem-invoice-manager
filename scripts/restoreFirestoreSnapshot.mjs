import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const PROD_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';
const DEFAULT_SNAPSHOT_PATH = path.join(process.cwd(), 'backups', 'firestore_backup_20261028_pre_recovery.json');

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
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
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

export async function runRestorePlan({
  snapshotPath = DEFAULT_SNAPSHOT_PATH,
  targetDatabase = null,
  isDryRun = true,
  allowProductionRestore = false
} = {}) {
  console.log('================================================================================');
  console.log('FIRESTORE SNAPSHOT RESTORE PLAN & VERIFICATION');
  console.log('================================================================================');

  if (!fs.existsSync(snapshotPath)) {
    throw new Error(`Snapshot file not found at: ${snapshotPath}`);
  }

  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
  const docs = snapshot.documents || {};
  const docPaths = Object.keys(docs);

  console.log(`Snapshot Metadata:`);
  console.log(`  Source Project:  ${snapshot.metadata?.projectId}`);
  console.log(`  Source Database: ${snapshot.metadata?.databaseId}`);
  console.log(`  Capture Time:    ${snapshot.metadata?.captureStartTimestamp}`);
  console.log(`  Total Documents: ${docPaths.length}`);
  console.log(`  Is Complete:     ${snapshot.metadata?.isComplete}`);

  console.log(`\nRestore Target Configuration:`);
  console.log(`  Target Project:  ${PROJECT_ID}`);
  console.log(`  Target Database: ${targetDatabase || '(NONE SPECIFIED - DRY-RUN ONLY)'}`);
  console.log(`  Execution Mode:  ${isDryRun ? 'DRY-RUN (Zero writes)' : 'LIVE EXECUTION'}`);

  if (!isDryRun && targetDatabase === PROD_DB && !allowProductionRestore) {
    throw new Error(`SAFETY BLOCK: Restoring directly to production database '${PROD_DB}' is blocked. Pass --allow-production-restore to override.`);
  }

  console.log('\n--- Planned Document Restorations ---');
  let restoredCount = 0;
  for (const docPath of docPaths) {
    const item = docs[docPath];
    const fieldCount = Object.keys(item.rawFields || {}).length;
    console.log(`  [RESTORE] Path: ${docPath.padEnd(60)} | Fields: ${String(fieldCount).padStart(2)} | Type: ${item.collectionPath}`);
  }

  if (isDryRun) {
    console.log('\n================================================================================');
    console.log('DRY-RUN RESTORE PLAN COMPLETE (ZERO WRITES EXECUTED)');
    console.log(`Evaluated ${docPaths.length} documents. Ready to restore losslessly using rawFields.`);
    console.log('================================================================================\n');
    return {
      success: true,
      mode: 'DRY_RUN',
      totalDocuments: docPaths.length,
      docPaths
    };
  }

  // Live execution against an authorized target database
  const token = await getAccessToken();
  for (const docPath of docPaths) {
    const item = docs[docPath];
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${targetDatabase}/documents/${docPath}`;
    const res = await requestJson(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ fields: item.rawFields })
    });

    if (res.status !== 200) {
      throw new Error(`Failed to restore document '${docPath}' to database '${targetDatabase}': HTTP ${res.status} - ${JSON.stringify(res.body)}`);
    }
    restoredCount++;
    console.log(`  [SUCCESS] Restored '${docPath}'`);
  }

  return {
    success: true,
    mode: 'LIVE',
    restoredCount
  };
}

// CLI Entrypoint
const args = process.argv.slice(2);
const isExecute = args.includes('--confirm-restore');
const allowProd = args.includes('--allow-production-restore');
const targetDbIdx = args.indexOf('--target-database');
const targetDb = targetDbIdx !== -1 ? args[targetDbIdx + 1] : null;

runRestorePlan({
  isDryRun: !isExecute,
  targetDatabase: targetDb,
  allowProductionRestore: allowProd
}).catch(err => {
  console.error('\nRESTORE SCRIPT ERROR:', err.message);
  process.exit(1);
});
