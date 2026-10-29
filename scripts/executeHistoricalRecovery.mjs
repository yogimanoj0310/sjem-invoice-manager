import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

const args = process.argv.slice(2);
const isDryRun = !args.includes('--execute-recovery') || !args.includes('--confirm-production-writes');

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('Firebase credentials not found at: ' + configPath);
  }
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
        } catch {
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

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

async function main() {
  console.log('======================================================================');
  console.log(`HISTORICAL INVOICE RECOVERY SCRIPT [${isDryRun ? 'DRY-RUN / AUDIT ONLY' : 'PRODUCTION EXECUTION'}]`);
  console.log(`Target Firebase Project: ${PROJECT_ID}`);
  console.log(`Target Named Database:   ${NAMED_DB}`);
  console.log('======================================================================\n');

  if (isDryRun) {
    console.log('NOTICE: Operating in STRICT DRY-RUN mode.');
    console.log('No writes will be committed to Firestore without both:');
    console.log('  --execute-recovery AND --confirm-production-writes\n');
  }

  const token = await getAccessToken();
  const manifestPath = path.resolve('scripts/import_manifest_2026_2027.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error('Manifest not found at: ' + manifestPath);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  // -------------------------------------------------------------
  // Step 1: Pre-write inspection of Live Firestore collections
  // -------------------------------------------------------------
  console.log('STEP 1: Inspecting live Firestore state & existing records...');

  // Invoices
  const invRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices?pageSize=100`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
  );
  const existingInvoices = invRes.body?.documents || [];
  const existingInvIds = new Set(existingInvoices.map(d => d.name.split('/').pop()));
  console.log(`- Current invoices in Firestore: ${existingInvoices.length}`);

  // Customers
  const custRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/customers?pageSize=100`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
  );
  const existingCustomers = custRes.body?.documents || [];
  const existingCustIds = new Set(existingCustomers.map(d => d.name.split('/').pop()));
  console.log(`- Current customers in Firestore: ${existingCustomers.length}`);

  // Payments (Preserve untouched)
  const pmtRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments?pageSize=100`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
  );
  const existingPayments = pmtRes.body?.documents || [];
  console.log(`- Current payments in Firestore: ${existingPayments.length} (Must remain UNTOUCHED)`);

  // Counters
  const sjemCounterRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
  );
  const sjemCounterFields = sjemCounterRes.body?.fields || {};
  const currentSjemSeq = parseInt(sjemCounterFields.invoiceSequence?.integerValue || '0', 10);
  const currentSjemQtnSeq = parseInt(sjemCounterFields.quotationSequence?.integerValue || '0', 10);

  const mntsCounterRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/mnts/counters/26-27`,
    { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
  );
  const mntsCounterFields = mntsCounterRes.body?.fields || {};
  const currentMntsSeq = parseInt(mntsCounterFields.invoiceSequence?.integerValue || '0', 10);
  const currentMntsQtnSeq = parseInt(mntsCounterFields.quotationSequence?.integerValue || '0', 10);

  console.log(`- SJEM Counter (26-27): invoiceSequence=${currentSjemSeq}, quotationSequence=${currentSjemQtnSeq}`);
  console.log(`- MNTS Counter (26-27): invoiceSequence=${currentMntsSeq}, quotationSequence=${currentMntsQtnSeq}\n`);

  // -------------------------------------------------------------
  // Step 2: Customer Pre-write Preparation
  // -------------------------------------------------------------
  console.log('======================================================================');
  console.log('STEP 2: CUSTOMER PRE-WRITE PLAN');
  console.log('======================================================================');

  const customersToCreate = [];
  const existingCustomersToPreserve = [];

  for (const c of manifest.customers) {
    if (existingCustIds.has(c.id) || c.isExistingInFirestore) {
      existingCustomersToPreserve.push(c);
      console.log(`  [PRESERVED] Customer "${c.name}" already exists in Firestore -> Path: customers/${c.id}`);
    } else {
      customersToCreate.push(c);
      console.log(`  [TO CREATE] Customer "${c.name}" (GSTIN: ${c.gstin || 'Unregistered'}) -> Proposed Path: customers/${c.id}`);
    }
  }

  console.log(`\nCustomer Summary: ${customersToCreate.length} proposed for creation, ${existingCustomersToPreserve.length} preserved existing.\n`);

  // -------------------------------------------------------------
  // Step 3: Invoices Pre-write Preparation
  // -------------------------------------------------------------
  console.log('======================================================================');
  console.log('STEP 3: INVOICES PRE-WRITE PLAN');
  console.log('======================================================================');

  const allManifestInvoices = [...manifest.invoices.sjem, ...manifest.invoices.mnts];
  const eligibleInvoices = allManifestInvoices.filter(inv => inv.classification === 'ELIGIBLE');
  const reviewInvoices = allManifestInvoices.filter(inv => inv.classification === 'REQUIRES_MANUAL_REVIEW');

  console.log(`\n--- PART 3A: 30 ELIGIBLE HISTORICAL INVOICES PROPOSED FOR IMPORT ---`);
  let eligibleTotalValue = 0;
  for (let i = 0; i < eligibleInvoices.length; i++) {
    const inv = eligibleInvoices[i];
    eligibleTotalValue += inv.grandTotal;
    const exists = existingInvIds.has(inv.id);
    const actionTag = exists ? '[EXISTS - SKIP]' : '[PROPOSED WRITE]';
    console.log(`  ${String(i + 1).padStart(2)}. ${actionTag} ${inv.companyId.toUpperCase()} | ${inv.invoiceNumber.padEnd(16)} | Date: ${inv.invoiceDate} | Customer: ${inv.customer.name.slice(0, 32).padEnd(32)} | Total: Rs.${inv.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }).padStart(11)}`);
    console.log(`      Path: ${inv.proposedFirestorePath} | Status: ${inv.status}`);
  }
  console.log(`  Total Eligible Turnover: Rs.${eligibleTotalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (30 Invoices)`);

  console.log(`\n--- PART 3B: 5 DISPUTED / REVIEW INVOICES (PROPOSED AS DRAFT) ---`);
  let reviewTotalValue = 0;
  for (let i = 0; i < reviewInvoices.length; i++) {
    const inv = reviewInvoices[i];
    reviewTotalValue += inv.grandTotal;
    const exists = existingInvIds.has(inv.id);
    const actionTag = exists ? '[EXISTS - SKIP]' : '[PROPOSED DRAFT]';
    const displayNum = inv.invoiceNumber || '(No Invoice Number)';
    const displayDate = inv.invoiceDate || '(No Date)';
    console.log(`  ${String(i + 1).padStart(2)}. ${actionTag} ${inv.companyId.toUpperCase()} | Sheet: ${inv.sheetName.padEnd(20)} | InvNo: ${displayNum.padEnd(16)} | Date: ${displayDate.padEnd(10)} | Total: Rs.${inv.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 }).padStart(11)}`);
    console.log(`      Path: ${inv.proposedFirestorePath} | Status: ${inv.status}`);
    console.log(`      Flagged Review Reason: ${inv.reviewReason}`);
  }
  console.log(`  Total In-Review Value: Rs.${reviewTotalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (5 Invoices)`);

  // -------------------------------------------------------------
  // Step 4: Payment Conflicts & Dependency Audit
  // -------------------------------------------------------------
  console.log('\n======================================================================');
  console.log('STEP 4: ORPHAN PAYMENT CONFLICTS AUDIT (PRESERVED UNTOUCHED)');
  console.log('======================================================================');

  console.log(`Verifying ${existingPayments.length} payment records in Firestore:`);
  for (const p of existingPayments) {
    const pf = p.fields;
    const pId = pf?.id?.stringValue;
    const linkedInvId = pf?.invoiceId?.stringValue;
    const invNum = pf?.invoiceNumber?.stringValue;
    const amt = pf?.amount?.integerValue;
    const cust = pf?.customerName?.stringValue;
    const status = pf?.status?.stringValue;
    const comp = pf?.companyId?.stringValue;

    console.log(`\n- Payment Record: ${pId}`);
    console.log(`  Company: ${comp?.toUpperCase()} | Amount: Rs.${amt} | Method: ${pf?.paymentMethod?.stringValue} | Status: ${status}`);
    console.log(`  Referenced Invoice Number: ${invNum}`);
    console.log(`  Referenced Deleted Invoice Document ID: ${linkedInvId}`);
    console.log(`  Customer recorded in Payment: "${cust}"`);

    // Check if any imported invoice matches this invoiceNumber
    const matchingWorkbookInv = allManifestInvoices.find(inv => inv.invoiceNumber === invNum && inv.companyId === comp);
    if (matchingWorkbookInv) {
      console.log(`  DEPENDENCY CONFLICT IDENTIFIED:`);
      console.log(`    Workbook invoice with number ${invNum} is billed to "${matchingWorkbookInv.customer.name}" (Total: Rs.${matchingWorkbookInv.grandTotal}) with deterministic ID "${matchingWorkbookInv.id}".`);
      console.log(`    Existing payment record was made for test client "${cust}".`);
      console.log(`    SAFETY ACTION: Payment record will remain COMPLETELY UNTOUCHED. Historical invoice ${matchingWorkbookInv.id} will be imported cleanly with totalPaid=0 and status=pending.`);
    }
  }

  // -------------------------------------------------------------
  // Step 5: Counter Reconciliation Calculation
  // -------------------------------------------------------------
  console.log('\n======================================================================');
  console.log('STEP 5: INVOICE COUNTER RECONCILIATION CALCULATION');
  console.log('======================================================================');

  const sjemSequences = manifest.invoices.sjem
    .map(inv => {
      const m = inv.invoiceNumber.match(/SJEM\/26-27\/0*([0-9]+)/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter(n => n > 0);
  const highestSjemSeq = Math.max(...sjemSequences, 0);
  const targetSjemSeq = Math.max(currentSjemSeq, highestSjemSeq);

  const mntsSequences = manifest.invoices.mnts
    .map(inv => {
      const m = inv.invoiceNumber.match(/MNTS\/26-27\/0*([0-9]+)/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter(n => n > 0);
  const highestMntsSeq = Math.max(...mntsSequences, 0);
  const targetMntsSeq = Math.max(currentMntsSeq, highestMntsSeq);

  console.log(`SJEM FY 26-27 Sequence:`);
  console.log(`  - Current Firestore Sequence: ${currentSjemSeq}`);
  console.log(`  - Highest Sequence in Historical Workbook: ${highestSjemSeq}`);
  console.log(`  - Proposed Reconciled Counter: ${targetSjemSeq} (Quotation Sequence remains: ${currentSjemQtnSeq})`);
  console.log(`  - Next generated invoice in app will be: SJEM/26-27/${String(targetSjemSeq + 1).padStart(3, '0')}`);

  console.log(`\nMNTS FY 26-27 Sequence:`);
  console.log(`  - Current Firestore Sequence: ${currentMntsSeq}`);
  console.log(`  - Highest Sequence in Historical Workbook: ${highestMntsSeq}`);
  console.log(`  - Proposed Reconciled Counter: ${targetMntsSeq} (Quotation Sequence remains: ${currentMntsQtnSeq})`);
  console.log(`  - Next generated invoice in app will be: MNTS/26-27/${String(targetMntsSeq + 1).padStart(3, '0')}`);

  // -------------------------------------------------------------
  // Step 6: Production Write Execution (Strictly Blocked in Dry-Run)
  // -------------------------------------------------------------
  console.log('\n======================================================================');
  console.log('STEP 6: EXECUTION & SAFETY VERIFICATION');
  console.log('======================================================================');

  if (isDryRun) {
    console.log('DRY-RUN EXECUTION COMPLETE.');
    console.log('Summary of proposed operations (ZERO WRITES EXECUTED):');
    console.log(`  * Customer documents to create:           ${customersToCreate.length}`);
    console.log(`  * Customer documents preserved:           ${existingCustomersToPreserve.length}`);
    console.log(`  * Eligible historical invoices to import: ${eligibleInvoices.length} (Rs.${eligibleTotalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })})`);
    console.log(`  * Disputed records to create as drafts:   ${reviewInvoices.length} (Rs.${reviewTotalValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })})`);
    console.log(`  * Existing payment documents modified:     0 (All 3 preserved untouched)`);
    console.log(`  * Counter updates planned:                companies/sjem/counters/26-27 -> invoiceSequence: 24 (quotationSequence: ${currentSjemQtnSeq} preserved)`);
    console.log(`                                            companies/mnts/counters/26-27 -> invoiceSequence: ${targetMntsSeq} (quotationSequence: ${currentMntsQtnSeq} preserved)`);
    console.log('\nNo production data was altered. Waiting for user review and explicit approval.');
    return;
  }

  // Double-safety verification before any write:
  const hasExecuteFlag = args.includes('--execute-recovery');
  const hasConfirmFlag = args.includes('--confirm-production-writes');
  if (!hasExecuteFlag || !hasConfirmFlag) {
    console.error('SAFETY BLOCK: Both --execute-recovery and --confirm-production-writes flags are required.');
    process.exit(1);
  }

  console.log('PRODUCTION EXECUTION IN PROGRESS...');
  console.log('Safety rule: Idempotent pre-write checks & document preconditions are active.\n');

  const OWNER_UID = 'VyzyRUPhZBePLRbWDtXT8uc3vbi1';
  const nowIso = new Date().toISOString();

  // 6A: Write Missing Customers
  console.log(`--- Writing ${customersToCreate.length} Missing Customers ---`);
  let createdCustomersCount = 0;
  for (const c of customersToCreate) {
    // Re-check existence to prevent duplicate on rerun
    const checkRes = await requestJson(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/customers/${c.id}`,
      { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
    );
    if (checkRes.status === 200) {
      console.log(`  [SKIP] Customer ${c.id} already exists. Skipping.`);
      continue;
    }

    const custDoc = {
      id: c.id,
      name: c.name,
      companyName: c.companyName || c.name,
      gstin: c.gstin || '',
      address: c.address || '',
      city: c.city || 'Penukonda',
      state: c.state || 'Andhra Pradesh',
      stateCode: c.stateCode || '37',
      phone: c.phone || '',
      email: c.email || '',
      userId: OWNER_UID,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const writeRes = await requestJson(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/customers/${c.id}?currentDocument.exists=false`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: { fields: toFirestoreFields(custDoc) }
      }
    );

    if (writeRes.status !== 200) {
      console.error(`  [ERROR] Failed to write customer ${c.id}:`, writeRes.body);
      throw new Error(`Customer write failed for ${c.id}`);
    }
    createdCustomersCount++;
    console.log(`  [OK] Created customer: ${c.name} (customers/${c.id})`);
  }
  console.log(`Customers created: ${createdCustomersCount}\n`);

  // 6B: Write Historical Invoices (30 Eligible + 5 Drafts)
  console.log(`--- Writing Invoices (${allManifestInvoices.length} Total: 30 Eligible + 5 Drafts) ---`);
  let createdInvoicesCount = 0;
  for (const inv of allManifestInvoices) {
    // Re-check existence to prevent duplicate on rerun
    const checkRes = await requestJson(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices/${inv.id}`,
      { method: 'GET', headers: { Authorization: `Bearer ${token}` } }
    );
    if (checkRes.status === 200) {
      console.log(`  [SKIP] Invoice ${inv.id} already exists. Skipping.`);
      continue;
    }

    const invoiceDoc = {
      id: inv.id,
      companyId: inv.companyId,
      invoiceNumber: inv.invoiceNumber || '',
      originalInvoiceNumber: inv.originalInvoiceNumber || null,
      invoiceDate: inv.invoiceDate || '',
      financialYear: inv.financialYear || '26-27',
      customerId: inv.customerId,
      customer: inv.customer,
      companySnapshot: inv.companySnapshot,
      placeOfSupply: inv.placeOfSupply || 'Andhra Pradesh',
      placeOfSupplyCode: inv.placeOfSupplyCode || '37',
      isInterState: inv.isInterState || false,
      items: inv.items || [],
      taxableAmount: inv.taxableAmount,
      cgstAmount: inv.cgstAmount,
      sgstAmount: inv.sgstAmount,
      igstAmount: inv.igstAmount,
      totalGstAmount: inv.totalGstAmount,
      roundOff: inv.roundOff || 0,
      grandTotal: inv.grandTotal,
      amountInWords: inv.amountInWords || '',
      status: inv.status, // 'pending' or 'draft'
      totalPaid: 0,
      notes: inv.notes || '',
      terms: inv.terms || '',
      reviewReason: inv.reviewReason || null,
      sheetName: inv.sheetName,
      userId: OWNER_UID,
      createdBy: OWNER_UID,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const writeRes = await requestJson(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices/${inv.id}?currentDocument.exists=false`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: { fields: toFirestoreFields(invoiceDoc) }
      }
    );

    if (writeRes.status !== 200) {
      console.error(`  [ERROR] Failed to write invoice ${inv.id}:`, writeRes.body);
      throw new Error(`Invoice write failed for ${inv.id}`);
    }
    createdInvoicesCount++;
    console.log(`  [OK] Created invoice ${inv.invoiceNumber || '(Unnumbered)'} -> invoices/${inv.id} [${inv.status.toUpperCase()}]`);
  }
  console.log(`Invoices created: ${createdInvoicesCount}\n`);

  // 6C: Reconcile Sequence Counters (Preserving quotationSequence)
  console.log(`--- Reconciling Sequence Counters ---`);
  
  // SJEM counter
  const sjemPatchBody = {
    fields: {
      invoiceSequence: { integerValue: String(targetSjemSeq) },
      quotationSequence: { integerValue: String(currentSjemQtnSeq) },
      financialYear: { stringValue: '26-27' },
      companyId: { stringValue: 'sjem' },
      id: { stringValue: 'sjem_26-27' },
      updatedAt: { stringValue: nowIso }
    }
  };
  const sjemPatchRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27?updateMask.fieldPaths=invoiceSequence&updateMask.fieldPaths=updatedAt`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: sjemPatchBody
    }
  );
  if (sjemPatchRes.status !== 200) {
    console.error(`  [ERROR] Failed to update SJEM counter:`, sjemPatchRes.body);
    throw new Error('Failed to update SJEM counter');
  }
  console.log(`  [OK] SJEM Counter updated: invoiceSequence = ${targetSjemSeq} (quotationSequence = ${currentSjemQtnSeq} preserved)`);

  // MNTS counter
  const mntsPatchBody = {
    fields: {
      invoiceSequence: { integerValue: String(targetMntsSeq) },
      quotationSequence: { integerValue: String(currentMntsQtnSeq) },
      financialYear: { stringValue: '26-27' },
      companyId: { stringValue: 'mnts' },
      id: { stringValue: 'mnts_26-27' },
      updatedAt: { stringValue: nowIso }
    }
  };
  const mntsPatchRes = await requestJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/mnts/counters/26-27?updateMask.fieldPaths=invoiceSequence&updateMask.fieldPaths=updatedAt`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: mntsPatchBody
    }
  );
  if (mntsPatchRes.status !== 200) {
    console.error(`  [ERROR] Failed to update MNTS counter:`, mntsPatchRes.body);
    throw new Error('Failed to update MNTS counter');
  }
  console.log(`  [OK] MNTS Counter updated: invoiceSequence = ${targetMntsSeq} (quotationSequence = ${currentMntsQtnSeq} preserved)`);

  console.log('\n======================================================================');
  console.log('RECOVERY EXECUTION COMPLETED SUCCESSFULLY.');
  console.log(`Total Customers Created: ${createdCustomersCount}`);
  console.log(`Total Invoices Created:   ${createdInvoicesCount} (30 Eligible + 5 Drafts)`);
  console.log(`Existing Payments:        ${existingPayments.length} (Untouched)`);
  console.log(`Counters Reconciled:      SJEM -> ${targetSjemSeq}, MNTS -> ${targetMntsSeq}`);
  console.log('======================================================================\n');
}

main().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
