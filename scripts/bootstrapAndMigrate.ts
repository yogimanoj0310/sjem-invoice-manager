import os from 'os';
import path from 'path';
import fs from 'fs';
import { parseDocumentNumber } from '../src/utils/companyNumbering';

// Target Firebase Configuration verified in Phase 3.5
export const PROJECT_ID = 'sjem-a7c5f';
export const DATABASE_ID = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';
export const VERIFIED_OWNER_UID = 'VyzyRUPhZBePLRbWDtXT8uc3vbi1';

export interface ProposedMigrationAction {
  targetPath: string;
  operation: 'CREATE' | 'UPDATE' | 'BACKFILL' | 'SKIP_ALREADY_MIGRATED';
  description: string;
  payload: Record<string, any>;
  existingDocFound: boolean;
}

export interface BootstrapMigrationResult {
  timestamp: string;
  mode: 'DRY_RUN' | 'EXECUTE';
  writesExecuted: number;
  backupFileCreated?: string;
  proposedActions: ProposedMigrationAction[];
  status: 'SUCCESS' | 'ABORTED' | 'REFUSED';
  message: string;
}

export async function getAccessToken(): Promise<string> {
  const tokenPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(tokenPath)) {
    throw new Error('Firebase credentials not found at ' + tokenPath);
  }
  const tokenData = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
  const tokens = tokenData?.tokens;
  if (!tokens || !tokens.access_token) {
    throw new Error('No access_token found in firebase-tools configuration store.');
  }

  if (tokens.expires_at && tokens.expires_at <= Date.now() + 60000 && tokens.refresh_token) {
    const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: tokens.client_id || '563584335869-fgrhgmd47bqnekij5i8b5pr03ho859e1.apps.googleusercontent.com',
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
      }),
    });
    if (refreshRes.ok) {
      const refreshed = await refreshRes.json();
      return refreshed.access_token;
    }
  }

  return tokens.access_token;
}

// Convert Firestore REST format to JS Object
export function firestoreValueToJs(val: any): any {
  if (!val || typeof val !== 'object') return val;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return parseInt(val.integerValue, 10);
  if ('doubleValue' in val) return parseFloat(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = firestoreValueToJs(v);
    }
    return out;
  }
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(firestoreValueToJs);
  }
  return val;
}

// Convert JS Object to Firestore REST format
export function jsToFirestoreValue(val: any): any {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(jsToFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = jsToFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export async function fetchDocument(token: string, docPath: string): Promise<Record<string, any> | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${docPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to fetch ${docPath}: ${res.status} ${errText}`);
  }
  const data = await res.json();
  const fields = data.fields || {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = firestoreValueToJs(v);
  }
  return out;
}

export function restDocToData(doc: any): Record<string, any> {
  const fields = doc.fields || {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = firestoreValueToJs(v);
  }
  return out;
}

export async function fetchCollectionDocs(token: string, collectionId: string): Promise<any[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${collectionId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 404) return [];
    throw new Error(`Failed to fetch ${collectionId}: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  return data.documents || [];
}

export async function writeDocument(token: string, docPath: string, payload: Record<string, any>): Promise<void> {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${docPath}`;
  const firestoreFields: Record<string, any> = {};
  for (const [k, v] of Object.entries(payload)) {
    firestoreFields[k] = jsToFirestoreValue(v);
  }

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields: firestoreFields }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Write failed for ${docPath}: ${res.status} ${errText}`);
  }
}

/**
 * Plans and optionally executes the multi-company bootstrap & legacy record migration.
 * By default runs in DRY_RUN mode. Writes are strictly refused unless execute=true AND
 * confirmedOwnerUid === VERIFIED_OWNER_UID.
 */
export async function runBootstrapAndMigration(options: {
  execute?: boolean;
  confirmedOwnerUid?: string;
  token?: string;
}): Promise<BootstrapMigrationResult> {
  const isExecute = options.execute === true;

  // Strict Safeguard: Refuse writes unless explicit confirmedOwnerUid matches verified owner
  if (isExecute && options.confirmedOwnerUid !== VERIFIED_OWNER_UID) {
    return {
      timestamp: new Date().toISOString(),
      mode: 'EXECUTE',
      writesExecuted: 0,
      proposedActions: [],
      status: 'REFUSED',
      message: `Execution REFUSED: confirmedOwnerUid "${options.confirmedOwnerUid}" does not match verified owner UID "${VERIFIED_OWNER_UID}".`,
    };
  }

  const token = options.token || (await getAccessToken());
  const proposedActions: ProposedMigrationAction[] = [];
  const backupDocuments: Record<string, any> = {};

  // 1. Inspect existing SJEM verified profile
  const sjemProfile = await fetchDocument(token, 'companyProfiles/IvkArUEWN8g334iwK7a7hRxLIBH2');
  if (sjemProfile) {
    backupDocuments['companyProfiles/IvkArUEWN8g334iwK7a7hRxLIBH2'] = sjemProfile;
  }

  // 2. Plan companies/sjem
  const existingSjemCompany = await fetchDocument(token, 'companies/sjem');
  if (existingSjemCompany) {
    backupDocuments['companies/sjem'] = existingSjemCompany;
    if (existingSjemCompany.id === 'sjem' && existingSjemCompany.ownerUid === VERIFIED_OWNER_UID) {
      proposedActions.push({
        targetPath: 'companies/sjem',
        operation: 'SKIP_ALREADY_MIGRATED',
        description: 'companies/sjem already provisioned with verified owner UID',
        payload: existingSjemCompany,
        existingDocFound: true,
      });
    } else {
      proposedActions.push({
        targetPath: 'companies/sjem',
        operation: 'UPDATE',
        description: 'Update companies/sjem to ensure ownerUid and ID are verified',
        payload: { ...existingSjemCompany, id: 'sjem', ownerUid: VERIFIED_OWNER_UID },
        existingDocFound: true,
      });
    }
  } else {
    proposedActions.push({
      targetPath: 'companies/sjem',
      operation: 'CREATE',
      description: 'Provision companies/sjem with verified SJEM legal details and ownerUid',
      payload: {
        id: 'sjem',
        shortName: 'SJEM',
        name: sjemProfile?.name || 'SAI JYOTHI EARTH MOVERS',
        tagline: sjemProfile?.tagline || 'Earth Moving Machinery Rental & Industrial Works',
        proprietor: sjemProfile?.proprietor || 'M Nagesh',
        gstin: sjemProfile?.gstin || '37AJAPA1900C1Z8',
        pan: sjemProfile?.pan || 'AJAPA1900C',
        phone: sjemProfile?.phone || '+91 94402 73388',
        address: sjemProfile?.address || 'Door No. 4-1-82, Beside IOCL Petrol Bunk, Main Road, Pileru',
        city: sjemProfile?.city || 'Pileru',
        state: sjemProfile?.state || 'Andhra Pradesh',
        stateCode: sjemProfile?.stateCode || '37',
        pincode: sjemProfile?.pincode || '517214',
        bankName: sjemProfile?.bankName || 'State Bank of India',
        accountNumber: sjemProfile?.accountNumber || '30891234567',
        ifscCode: sjemProfile?.ifscCode || 'SBIN0001234',
        branch: sjemProfile?.branch || 'Pileru Town Branch',
        invoicePrefix: 'SJEM',
        quotationPrefix: 'SJEM',
        defaultDueDays: 15,
        defaultGstRate: 18,
        defaultHsnSac: '9973',
        ownerUid: VERIFIED_OWNER_UID,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      existingDocFound: false,
    });
  }

  // 3. Plan companies/mnts (Incomplete setup, NO invented details)
  const existingMntsCompany = await fetchDocument(token, 'companies/mnts');
  if (existingMntsCompany) {
    backupDocuments['companies/mnts'] = existingMntsCompany;
    proposedActions.push({
      targetPath: 'companies/mnts',
      operation: 'SKIP_ALREADY_MIGRATED',
      description: 'companies/mnts already provisioned',
      payload: existingMntsCompany,
      existingDocFound: true,
    });
  } else {
    proposedActions.push({
      targetPath: 'companies/mnts',
      operation: 'CREATE',
      description: 'Provision companies/mnts with default incomplete legal details for owner configuration',
      payload: {
        id: 'mnts',
        shortName: 'MNTS',
        name: 'M N TRADING AND SERVICES',
        tagline: 'Trading, Heavy Equipment & Industrial Services',
        proprietor: '',
        gstin: '',
        pan: '',
        phone: '',
        address: '',
        city: '',
        state: '',
        stateCode: '',
        pincode: '',
        bankName: '',
        accountNumber: '',
        ifscCode: '',
        branch: '',
        invoicePrefix: 'MNTS',
        quotationPrefix: 'MNTS',
        defaultDueDays: 15,
        defaultGstRate: 18,
        defaultHsnSac: '9973',
        ownerUid: VERIFIED_OWNER_UID,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      existingDocFound: false,
    });
  }

  // 4. Plan companyMemberships for SJEM
  const sjemMembershipId = `sjem_${VERIFIED_OWNER_UID}`;
  const sjemMembership = await fetchDocument(token, `companyMemberships/${sjemMembershipId}`);
  if (sjemMembership) {
    backupDocuments[`companyMemberships/${sjemMembershipId}`] = sjemMembership;
    proposedActions.push({
      targetPath: `companyMemberships/${sjemMembershipId}`,
      operation: 'SKIP_ALREADY_MIGRATED',
      description: 'Owner membership for sjem already exists',
      payload: sjemMembership,
      existingDocFound: true,
    });
  } else {
    proposedActions.push({
      targetPath: `companyMemberships/${sjemMembershipId}`,
      operation: 'CREATE',
      description: 'Create owner membership for verified owner on sjem',
      payload: {
        id: sjemMembershipId,
        companyId: 'sjem',
        userId: VERIFIED_OWNER_UID,
        role: 'owner',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      existingDocFound: false,
    });
  }

  // 5. Plan companyMemberships for MNTS
  const mntsMembershipId = `mnts_${VERIFIED_OWNER_UID}`;
  const mntsMembership = await fetchDocument(token, `companyMemberships/${mntsMembershipId}`);
  if (mntsMembership) {
    backupDocuments[`companyMemberships/${mntsMembershipId}`] = mntsMembership;
    proposedActions.push({
      targetPath: `companyMemberships/${mntsMembershipId}`,
      operation: 'SKIP_ALREADY_MIGRATED',
      description: 'Owner membership for mnts already exists',
      payload: mntsMembership,
      existingDocFound: true,
    });
  } else {
    proposedActions.push({
      targetPath: `companyMemberships/${mntsMembershipId}`,
      operation: 'CREATE',
      description: 'Create owner membership for verified owner on mnts',
      payload: {
        id: mntsMembershipId,
        companyId: 'mnts',
        userId: VERIFIED_OWNER_UID,
        role: 'owner',
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      existingDocFound: false,
    });
  }

  // 6. Discover and Plan All Invoices Dynamically
  let maxSjemInvoiceSeq = 0;
  const rawInvoiceDocs = await fetchCollectionDocs(token, 'invoices');
  for (const rawDoc of rawInvoiceDocs) {
    const docPath = rawDoc.name.split('/documents/')[1];
    const docId = docPath.split('/')[1];
    const inv = restDocToData(rawDoc);

    // Parse sequence to ensure counters never collide
    if (inv.invoiceNumber) {
      const parsed = parseDocumentNumber(inv.invoiceNumber);
      if (parsed && parsed.prefix === 'SJEM') {
        maxSjemInvoiceSeq = Math.max(maxSjemInvoiceSeq, parsed.sequence);
      }
    }

    if (inv.companyId === 'sjem' && inv.companySnapshot) {
      proposedActions.push({
        targetPath: `invoices/${docId}`,
        operation: 'SKIP_ALREADY_MIGRATED',
        description: `Invoice ${inv.invoiceNumber || docId} already has companyId: sjem and companySnapshot`,
        payload: inv,
        existingDocFound: true,
      });
    } else {
      backupDocuments[`invoices/${docId}`] = inv;
      proposedActions.push({
        targetPath: `invoices/${docId}`,
        operation: 'BACKFILL',
        description: `Preserve ID ${docId}; backfill companyId: sjem and verified companySnapshot`,
        payload: {
          ...inv,
          companyId: 'sjem',
          companySnapshot: sjemProfile || {
            name: 'SAI JYOTHI EARTH MOVERS',
            gstin: '37AJAPA1900C1Z8',
            pan: 'AJAPA1900C',
            state: 'Andhra Pradesh',
            stateCode: '37',
            phone: '+91 94402 73388',
          },
        },
        existingDocFound: true,
      });
    }
  }

  // 7. Discover and Plan All Quotations Dynamically
  let maxSjemQuotationSeq = 0;
  const rawQuotationDocs = await fetchCollectionDocs(token, 'quotations');
  for (const rawDoc of rawQuotationDocs) {
    const docPath = rawDoc.name.split('/documents/')[1];
    const docId = docPath.split('/')[1];
    const qtn = restDocToData(rawDoc);

    if (qtn.quotationNumber) {
      const parsed = parseDocumentNumber(qtn.quotationNumber);
      if (parsed && parsed.prefix === 'SJEM') {
        maxSjemQuotationSeq = Math.max(maxSjemQuotationSeq, parsed.sequence);
      }
    }

    if (qtn.companyId === 'sjem') {
      proposedActions.push({
        targetPath: `quotations/${docId}`,
        operation: 'SKIP_ALREADY_MIGRATED',
        description: `Quotation ${qtn.quotationNumber || docId} already has companyId: sjem`,
        payload: qtn,
        existingDocFound: true,
      });
    } else {
      backupDocuments[`quotations/${docId}`] = qtn;
      proposedActions.push({
        targetPath: `quotations/${docId}`,
        operation: 'BACKFILL',
        description: `Preserve ID ${docId}; backfill companyId: sjem`,
        payload: {
          ...qtn,
          companyId: 'sjem',
        },
        existingDocFound: true,
      });
    }
  }

  // 8. Plan Counters Based on Verified Maximum Sequences (Collision-Free)
  const initialSjemInvoiceSeq = Math.max(5, maxSjemInvoiceSeq);
  const initialSjemQuotationSeq = Math.max(1, maxSjemQuotationSeq);

  const sjemCounter = await fetchDocument(token, 'companies/sjem/counters/26-27');
  if (sjemCounter) {
    backupDocuments['companies/sjem/counters/26-27'] = sjemCounter;
    proposedActions.push({
      targetPath: 'companies/sjem/counters/26-27',
      operation: 'SKIP_ALREADY_MIGRATED',
      description: 'SJEM 26-27 counter already provisioned',
      payload: sjemCounter,
      existingDocFound: true,
    });
  } else {
    proposedActions.push({
      targetPath: 'companies/sjem/counters/26-27',
      operation: 'CREATE',
      description: `Initialize SJEM counter: invoiceSequence: ${initialSjemInvoiceSeq}, quotationSequence: ${initialSjemQuotationSeq}`,
      payload: {
        id: 'sjem_26-27',
        companyId: 'sjem',
        financialYear: '26-27',
        invoiceSequence: initialSjemInvoiceSeq,
        quotationSequence: initialSjemQuotationSeq,
        updatedAt: new Date().toISOString(),
      },
      existingDocFound: false,
    });
  }

  const mntsCounter = await fetchDocument(token, 'companies/mnts/counters/26-27');
  if (mntsCounter) {
    backupDocuments['companies/mnts/counters/26-27'] = mntsCounter;
    proposedActions.push({
      targetPath: 'companies/mnts/counters/26-27',
      operation: 'SKIP_ALREADY_MIGRATED',
      description: 'MNTS 26-27 counter already provisioned',
      payload: mntsCounter,
      existingDocFound: true,
    });
  } else {
    proposedActions.push({
      targetPath: 'companies/mnts/counters/26-27',
      operation: 'CREATE',
      description: 'Initialize MNTS counter: invoiceSequence: 0, quotationSequence: 0',
      payload: {
        id: 'mnts_26-27',
        companyId: 'mnts',
        financialYear: '26-27',
        invoiceSequence: 0,
        quotationSequence: 0,
        updatedAt: new Date().toISOString(),
      },
      existingDocFound: false,
    });
  }

  // If DRY RUN: Stop immediately with 0 writes
  if (!isExecute) {
    return {
      timestamp: new Date().toISOString(),
      mode: 'DRY_RUN',
      writesExecuted: 0,
      proposedActions,
      status: 'SUCCESS',
      message: `Dry-run completed successfully. 0 writes performed. ${proposedActions.length} actions evaluated.`,
    };
  }

  // EXECUTE MODE (Only reached if confirmedOwnerUid matches VERIFIED_OWNER_UID)
  // Step A: Write Backup
  const backupDir = path.join(process.cwd(), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const backupPath = path.join(backupDir, `firestore_backup_${Date.now()}.json`);
  fs.writeFileSync(backupPath, JSON.stringify(backupDocuments, null, 2), 'utf8');

  // Verify backup file was written and can be parsed back with keys
  if (!fs.existsSync(backupPath)) {
    throw new Error(`CRITICAL: Backup file was not created at ${backupPath}. Aborting all writes.`);
  }
  const readBack = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const backupDocKeys = Object.keys(readBack);
  if (backupDocKeys.length === 0) {
    throw new Error(`CRITICAL: Backup file at ${backupPath} contains 0 documents. Aborting all writes.`);
  }
  console.log(`\n[BACKUP VERIFIED] Successfully created and verified backup with ${backupDocKeys.length} documents:`);
  for (const k of backupDocKeys) {
    console.log(`  - Backed up: ${k}`);
  }
  console.log(`  Backup Path: ${backupPath}\n`);

  // Step B: Execute Writes for non-skipped actions
  let writesExecuted = 0;
  for (const action of proposedActions) {
    if (action.operation === 'SKIP_ALREADY_MIGRATED') {
      console.log(`[SKIPPED] ${action.targetPath} (${action.description})`);
      continue;
    }
    console.log(`[EXECUTING] ${action.operation} -> ${action.targetPath}...`);
    await writeDocument(token, action.targetPath, action.payload);
    console.log(`[SUCCESS] Wrote ${action.targetPath}`);
    writesExecuted++;
  }

  return {
    timestamp: new Date().toISOString(),
    mode: 'EXECUTE',
    writesExecuted,
    backupFileCreated: backupPath,
    proposedActions,
    status: 'SUCCESS',
    message: `Migration executed successfully. ${writesExecuted} writes completed. Backup saved to ${backupPath}.`,
  };
}

// CLI runner
if (process.argv[1] && process.argv[1].endsWith('bootstrapAndMigrate.ts')) {
  const args = process.argv.slice(2);
  const isExecute = args.includes('--execute');

  function parseConfirmedOwnerUid(argv: string[]): string | undefined {
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === '--confirm-owner-uid' || a === '--confirm-owner') {
        return argv[i + 1];
      }
      if (a.startsWith('--confirm-owner-uid=')) {
        return a.slice('--confirm-owner-uid='.length);
      }
      if (a.startsWith('--confirm-owner=')) {
        return a.slice('--confirm-owner='.length);
      }
    }
    return undefined;
  }

  const confirmedOwnerUid = parseConfirmedOwnerUid(args);

  console.log('Running Multi-Company Bootstrap & Migration Planner...');
  console.log(`Target: Project "${PROJECT_ID}" | Database "${DATABASE_ID}"`);
  console.log(`Mode: ${isExecute ? 'EXECUTE' : 'DRY_RUN (Safe Read-Only)'}`);

  runBootstrapAndMigration({ execute: isExecute, confirmedOwnerUid })
    .then((res) => {
      console.log('\nMigration Result:');
      console.log(`Status: ${res.status}`);
      console.log(`Mode: ${res.mode}`);
      console.log(`Writes Executed: ${res.writesExecuted}`);
      console.log(`Message: ${res.message}`);
      console.log('\nProposed Actions:');
      for (const a of res.proposedActions) {
        console.log(`  [${a.operation}] ${a.targetPath} -> ${a.description}`);
      }
      if (res.status === 'REFUSED') {
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error('\nExecution Error:', err.message);
      process.exit(1);
    });
}
