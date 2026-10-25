import os from 'os';
import path from 'path';
import fs from 'fs';
import { parseDocumentNumber } from '../src/utils/companyNumbering';

// Target Firebase Configuration
const PROJECT_ID = 'sjem-a7c5f';
const DATABASE_ID = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

export interface MigrationDryRunReport {
  timestamp: string;
  projectId: string;
  databaseId: string;
  mode: 'DRY_RUN_READ_ONLY';
  writesPerformed: 0;
  collectionsInspected: {
    companyProfiles: number;
    invoices: number;
    quotations: number;
    customers: number;
    services: number;
  };
  companies: {
    sjem: {
      id: string;
      name: string;
      shortName: string;
      invoicePrefix: string;
      quotationPrefix: string;
      gstin: string;
      status: string;
      sourceDocumentId?: string;
    };
    mnts: {
      id: string;
      name: string;
      shortName: string;
      invoicePrefix: string;
      quotationPrefix: string;
      gstin: string;
      status: string;
      notes: string;
    };
  };
  invoices: Array<{
    documentId: string;
    invoiceNumber: string;
    detectedPrefix: string | null;
    proposedCompanyId: string | null;
    resolutionStatus: 'RESOLVED' | 'UNRESOLVED';
    hasCompanySnapshot: boolean;
    proposedSnapshotAction: 'ATTACH_SJEM_SNAPSHOT' | 'KEEP_EXISTING' | 'MANUAL_REVIEW';
    customerId: string;
  }>;
  quotations: Array<{
    documentId: string;
    quotationNumber: string;
    detectedPrefix: string | null;
    proposedCompanyId: string | null;
    resolutionStatus: 'RESOLVED' | 'UNRESOLVED';
    hasCompanySnapshot: boolean;
    companySnapshotName?: string;
    customerId: string;
  }>;
  proposedCounters: Record<string, {
    invoiceSequence: number;
    quotationSequence: number;
    financialYear: string;
  }>;
  duplicates: {
    duplicateInvoiceIds: string[];
    duplicateInvoiceNumbers: string[];
    duplicateQuotationIds: string[];
    duplicateQuotationNumbers: string[];
  };
  unresolvedRecords: Array<{
    collection: string;
    documentId: string;
    reason: string;
  }>;
}

/**
 * Retrieves valid Google OAuth access token from firebase-tools CLI session
 */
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

  // Refresh token if needed
  if (tokens.expires_at && tokens.expires_at <= Date.now() + 60000 && tokens.refresh_token) {
    const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: tokenData.clientId || '563584335869-fgrhgmd47bqnekij5i8b5pr03ho85qd6.apps.googleusercontent.com',
        grant_type: 'refresh_token',
        refresh_token: tokens.refresh_token,
      }),
    });
    if (refreshRes.ok) {
      const refreshed = await refreshRes.json();
      tokens.access_token = refreshed.access_token;
      tokens.expires_at = Date.now() + (refreshed.expires_in * 1000);
      fs.writeFileSync(tokenPath, JSON.stringify(tokenData, null, 2), 'utf8');
      return refreshed.access_token;
    }
  }

  return tokens.access_token;
}

/**
 * Fetch collection documents from Firestore REST API (Read-Only)
 */
async function fetchCollectionDocs(token: string, collectionId: string): Promise<any[]> {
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

/**
 * Analyzes records and produces a dry-run migration report with ZERO writes
 */
export async function runDryRunMigration(): Promise<MigrationDryRunReport> {
  const token = await getAccessToken();

  console.log(`[DRY-RUN] Reading collections from database ${DATABASE_ID}...`);
  const [profileDocs, invoiceDocs, quotationDocs, customerDocs, serviceDocs] = await Promise.all([
    fetchCollectionDocs(token, 'companyProfiles'),
    fetchCollectionDocs(token, 'invoices'),
    fetchCollectionDocs(token, 'quotations'),
    fetchCollectionDocs(token, 'customers'),
    fetchCollectionDocs(token, 'services'),
  ]);

  console.log(`[DRY-RUN] Profiles: ${profileDocs.length}, Invoices: ${invoiceDocs.length}, Quotations: ${quotationDocs.length}, Customers: ${customerDocs.length}, Services: ${serviceDocs.length}`);

  // 1. Process Authoritative Company Profile (SJEM)
  let sjemGstin = '37AJAPA1900C1Z8';
  let sjemProfileDocId: string | undefined;
  if (profileDocs.length > 0) {
    const sjemDoc = profileDocs[0];
    sjemProfileDocId = sjemDoc.name.split('/').pop();
    sjemGstin = sjemDoc.fields?.gstin?.stringValue || sjemGstin;
  }

  const report: MigrationDryRunReport = {
    timestamp: new Date().toISOString(),
    projectId: PROJECT_ID,
    databaseId: DATABASE_ID,
    mode: 'DRY_RUN_READ_ONLY',
    writesPerformed: 0,
    collectionsInspected: {
      companyProfiles: profileDocs.length,
      invoices: invoiceDocs.length,
      quotations: quotationDocs.length,
      customers: customerDocs.length,
      services: serviceDocs.length,
    },
    companies: {
      sjem: {
        id: 'sjem',
        name: 'SAI JYOTHI EARTH MOVERS',
        shortName: 'SJEM',
        invoicePrefix: 'SJEM',
        quotationPrefix: 'SJEM/QTN',
        gstin: sjemGstin,
        status: 'VERIFIED_FROM_CURRENT_PROFILE',
        sourceDocumentId: sjemProfileDocId,
      },
      mnts: {
        id: 'mnts',
        name: 'M N TRADING AND SERVICES',
        shortName: 'MNTS',
        invoicePrefix: 'MNTS',
        quotationPrefix: 'MNTS/QTN',
        gstin: '', // STRICT RULE: Do not invent missing GSTIN
        status: 'PENDING_USER_LEGAL_CONFIG',
        notes: 'Legal GSTIN, PAN, registered address, and bank details must be configured by authorized user in Settings.',
      },
    },
    invoices: [],
    quotations: [],
    proposedCounters: {},
    duplicates: {
      duplicateInvoiceIds: [],
      duplicateInvoiceNumbers: [],
      duplicateQuotationIds: [],
      duplicateQuotationNumbers: [],
    },
    unresolvedRecords: [],
  };

  // 2. Process Invoices
  const seenInvoiceIds = new Set<string>();
  const seenInvoiceNumbers = new Set<string>();
  let maxSjemInvoiceSeq = 0;
  let sjemInvoiceFy = '26-27';

  for (const doc of invoiceDocs) {
    const docId = doc.name.split('/').pop();
    const invoiceNumber = doc.fields?.invoiceNumber?.stringValue || '';
    const hasCompanySnapshot = Boolean(doc.fields?.companySnapshot?.mapValue?.fields);
    const customerId = doc.fields?.customerId?.stringValue || '';

    // Check duplicate IDs
    if (seenInvoiceIds.has(docId)) {
      report.duplicates.duplicateInvoiceIds.push(docId);
    }
    seenInvoiceIds.add(docId);

    // Check duplicate numbers
    if (invoiceNumber) {
      if (seenInvoiceNumbers.has(invoiceNumber)) {
        report.duplicates.duplicateInvoiceNumbers.push(invoiceNumber);
      }
      seenInvoiceNumbers.add(invoiceNumber);
    }

    // Determine prefix and company mapping
    const parsed = parseDocumentNumber(invoiceNumber);
    let proposedCompanyId: string | null = null;
    let resolutionStatus: 'RESOLVED' | 'UNRESOLVED' = 'UNRESOLVED';

    if (parsed) {
      if (parsed.prefix === 'SJEM') {
        proposedCompanyId = 'sjem';
        resolutionStatus = 'RESOLVED';
        sjemInvoiceFy = parsed.financialYear;
        maxSjemInvoiceSeq = Math.max(maxSjemInvoiceSeq, parsed.sequence);
      } else if (parsed.prefix === 'MNTS') {
        proposedCompanyId = 'mnts';
        resolutionStatus = 'RESOLVED';
      }
    } else if (invoiceNumber.startsWith('SJEM/')) {
      proposedCompanyId = 'sjem';
      resolutionStatus = 'RESOLVED';
    }

    if (resolutionStatus === 'UNRESOLVED') {
      report.unresolvedRecords.push({
        collection: 'invoices',
        documentId: docId,
        reason: `Could not reliably determine company from invoiceNumber: "${invoiceNumber}"`,
      });
    }

    report.invoices.push({
      documentId: docId,
      invoiceNumber,
      detectedPrefix: parsed?.prefix || null,
      proposedCompanyId,
      resolutionStatus,
      hasCompanySnapshot,
      proposedSnapshotAction: hasCompanySnapshot ? 'KEEP_EXISTING' : (proposedCompanyId === 'sjem' ? 'ATTACH_SJEM_SNAPSHOT' : 'MANUAL_REVIEW'),
      customerId,
    });
  }

  // 3. Process Quotations
  const seenQuotationIds = new Set<string>();
  const seenQuotationNumbers = new Set<string>();
  let maxSjemQuotationSeq = 0;
  let sjemQuotationFy = '26-27';

  for (const doc of quotationDocs) {
    const docId = doc.name.split('/').pop();
    const quotationNumber = doc.fields?.quotationNumber?.stringValue || '';
    const hasCompanySnapshot = Boolean(doc.fields?.companySnapshot?.mapValue?.fields);
    const companySnapshotName = doc.fields?.companySnapshot?.mapValue?.fields?.name?.stringValue;
    const customerId = doc.fields?.customerId?.stringValue || '';

    // Check duplicate IDs
    if (seenQuotationIds.has(docId)) {
      report.duplicates.duplicateQuotationIds.push(docId);
    }
    seenQuotationIds.add(docId);

    // Check duplicate numbers
    if (quotationNumber) {
      if (seenQuotationNumbers.has(quotationNumber)) {
        report.duplicates.duplicateQuotationNumbers.push(quotationNumber);
      }
      seenQuotationNumbers.add(quotationNumber);
    }

    // Determine prefix and company mapping
    const parsed = parseDocumentNumber(quotationNumber);
    let proposedCompanyId: string | null = null;
    let resolutionStatus: 'RESOLVED' | 'UNRESOLVED' = 'UNRESOLVED';

    if (parsed) {
      if (parsed.prefix === 'SJEM') {
        proposedCompanyId = 'sjem';
        resolutionStatus = 'RESOLVED';
        sjemQuotationFy = parsed.financialYear;
        maxSjemQuotationSeq = Math.max(maxSjemQuotationSeq, parsed.sequence);
      } else if (parsed.prefix === 'MNTS') {
        proposedCompanyId = 'mnts';
        resolutionStatus = 'RESOLVED';
      }
    } else if (quotationNumber.startsWith('SJEM/')) {
      proposedCompanyId = 'sjem';
      resolutionStatus = 'RESOLVED';
    }

    if (resolutionStatus === 'UNRESOLVED') {
      report.unresolvedRecords.push({
        collection: 'quotations',
        documentId: docId,
        reason: `Could not reliably determine company from quotationNumber: "${quotationNumber}"`,
      });
    }

    report.quotations.push({
      documentId: docId,
      quotationNumber,
      detectedPrefix: parsed?.prefix || null,
      proposedCompanyId,
      resolutionStatus,
      hasCompanySnapshot,
      companySnapshotName,
      customerId,
    });
  }

  // 4. Proposed Initial Counters
  report.proposedCounters = {
    [`companies/sjem/counters/${sjemInvoiceFy}`]: {
      financialYear: sjemInvoiceFy,
      invoiceSequence: maxSjemInvoiceSeq,
      quotationSequence: maxSjemQuotationSeq,
    },
    [`companies/mnts/counters/${sjemInvoiceFy}`]: {
      financialYear: sjemInvoiceFy,
      invoiceSequence: 0,
      quotationSequence: 0,
    },
  };

  return report;
}

// Direct execution CLI entrypoint
if (process.argv[1]?.endsWith('dryRunMigration.ts') || process.argv[1]?.endsWith('dryRunMigration.js')) {
  runDryRunMigration()
    .then((report) => {
      console.log('\n======================================================');
      console.log('       MULTI-COMPANY MIGRATION DRY-RUN REPORT         ');
      console.log('======================================================');
      console.log(`Database: ${report.databaseId}`);
      console.log(`Mode: ${report.mode} | Writes Performed: ${report.writesPerformed}`);
      console.log(`Inspected: ${report.collectionsInspected.invoices} invoices, ${report.collectionsInspected.quotations} quotations, ${report.collectionsInspected.companyProfiles} company profiles\n`);

      console.log('PROPOSED COMPANIES:');
      console.log(`  - [sjem] ${report.companies.sjem.name} (Prefix: ${report.companies.sjem.invoicePrefix}, GSTIN: ${report.companies.sjem.gstin})`);
      console.log(`  - [mnts] ${report.companies.mnts.name} (Prefix: ${report.companies.mnts.invoicePrefix}, Status: ${report.companies.mnts.status})`);
      console.log(`    Note: ${report.companies.mnts.notes}\n`);

      console.log('PROPOSED INVOICE MAPPINGS:');
      report.invoices.forEach((inv) => {
        console.log(`  - Doc: ${inv.documentId}`);
        console.log(`    Invoice #: ${inv.invoiceNumber} -> Company: ${inv.proposedCompanyId} (${inv.resolutionStatus})`);
        console.log(`    Has Snapshot: ${inv.hasCompanySnapshot} -> Action: ${inv.proposedSnapshotAction}`);
      });

      console.log('\nPROPOSED QUOTATION MAPPINGS:');
      report.quotations.forEach((qtn) => {
        console.log(`  - Doc: ${qtn.documentId}`);
        console.log(`    Quotation #: ${qtn.quotationNumber} -> Company: ${qtn.proposedCompanyId} (${qtn.resolutionStatus})`);
        console.log(`    Has Snapshot: ${qtn.hasCompanySnapshot} (${qtn.companySnapshotName || 'Embedded'})`);
      });

      console.log('\nPROPOSED INITIAL COUNTERS:');
      for (const [pathKey, counter] of Object.entries(report.proposedCounters)) {
        console.log(`  - ${pathKey}: Invoices=${counter.invoiceSequence}, Quotations=${counter.quotationSequence}`);
      }

      console.log('\nANOMALY CHECKS:');
      console.log(`  - Duplicate Invoice IDs: ${report.duplicates.duplicateInvoiceIds.length}`);
      console.log(`  - Duplicate Invoice Numbers: ${report.duplicates.duplicateInvoiceNumbers.length}`);
      console.log(`  - Duplicate Quotation IDs: ${report.duplicates.duplicateQuotationIds.length}`);
      console.log(`  - Duplicate Quotation Numbers: ${report.duplicates.duplicateQuotationNumbers.length}`);
      console.log(`  - Unresolved Records: ${report.unresolvedRecords.length}`);

      console.log('======================================================\n');
    })
    .catch((err) => {
      console.error('[DRY-RUN ERROR]', err);
      process.exit(1);
    });
}
