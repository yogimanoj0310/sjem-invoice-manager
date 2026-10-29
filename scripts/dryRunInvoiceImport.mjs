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
  console.log('=============================================================');
  console.log('DRY-RUN HISTORICAL INVOICE RECOVERY & AUDIT');
  console.log('Project: sjem-a7c5f | DB: ' + NAMED_DB);
  console.log('=============================================================\n');

  const token = await getAccessToken();
  const manifest = JSON.parse(fs.readFileSync('scripts/import_manifest_2026_2027.json', 'utf8'));

  // 1. Fetch current invoices in Firestore
  console.log('1. Checking current Firestore invoices collection...');
  const invRes = await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices?pageSize=100`, token);
  const existingInvoices = invRes.body?.documents || [];
  console.log(`   Current invoices in Firestore: ${existingInvoices.length}`);

  // 2. Fetch current customers in Firestore
  console.log('2. Checking current Firestore customers collection...');
  const custRes = await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/customers?pageSize=100`, token);
  const existingCustomers = custRes.body?.documents || [];
  console.log(`   Current customers in Firestore: ${existingCustomers.length}`);
  const existingCustIds = new Set(existingCustomers.map(d => d.name.split('/').pop()));
  const existingCustGstins = new Set(existingCustomers.map(d => d.fields?.gstin?.stringValue).filter(Boolean));

  // 3. Fetch current payments in Firestore
  console.log('3. Checking current Firestore payments collection...');
  const pmtRes = await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments?pageSize=100`, token);
  const existingPayments = pmtRes.body?.documents || [];
  console.log(`   Current payments in Firestore: ${existingPayments.length}`);
  for (const p of existingPayments) {
    const f = p.fields;
    console.log(`   - Payment ${f?.id?.stringValue}: ${f?.invoiceNumber?.stringValue} -> Rs.${f?.amount?.integerValue} (Status: ${f?.status?.stringValue}, Linked InvId: ${f?.invoiceId?.stringValue})`);
  }

  // 4. Fetch counters
  console.log('\n4. Checking current company counter documents...');
  const sjemCounterRes = await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`, token);
  const sjemCounter = sjemCounterRes.body?.fields;
  console.log(`   SJEM FY 26-27 Counter: invoiceSequence=${sjemCounter?.invoiceSequence?.integerValue || 'None'}, quotationSequence=${sjemCounter?.quotationSequence?.integerValue || 'None'}`);

  const mntsCounterRes = await fetchJson(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/companies/mnts/counters/26-27`, token);
  const mntsCounter = mntsCounterRes.body?.fields;
  console.log(`   MNTS FY 26-27 Counter: invoiceSequence=${mntsCounter?.invoiceSequence?.integerValue || 'None'}, quotationSequence=${mntsCounter?.quotationSequence?.integerValue || 'None'}`);

  // 5. Evaluate Import Manifest against Firestore State
  console.log('\n=============================================================');
  console.log('MANIFEST AUDIT & DRY-RUN RECOVERY PLAN');
  console.log('=============================================================');

  const companies = ['sjem', 'mnts'];
  const newCustomersToCreate = new Map();
  const collisionAlerts = [];

  for (const comp of companies) {
    const invList = manifest.invoices[comp];
    console.log(`\n--- Company: ${comp.toUpperCase()} (${invList.length} Source Worksheets) ---`);

    let eligibleCount = 0;
    let reviewCount = 0;
    let eligibleTotal = 0;
    let reviewTotal = 0;

    for (const inv of invList) {
      const isEligible = inv.classification === 'ELIGIBLE';
      if (isEligible) {
        eligibleCount++;
        eligibleTotal += inv.grandTotal;
      } else {
        reviewCount++;
        reviewTotal += inv.grandTotal;
      }

      // Check customer linkage
      const cust = inv.customer;
      const isCustInDb = existingCustGstins.has(cust.gstin) || existingCustIds.has(inv.customerId);
      if (!isCustInDb && cust.name) {
        if (!newCustomersToCreate.has(inv.customerId)) {
          newCustomersToCreate.set(inv.customerId, cust);
        }
      }

      // Check payment collision
      for (const p of existingPayments) {
        const pf = p.fields;
        if (pf?.invoiceNumber?.stringValue === inv.invoiceNumber && pf?.companyId?.stringValue === comp) {
          collisionAlerts.push({
            invoiceNumber: inv.invoiceNumber,
            companyId: comp,
            paymentDocId: pf?.id?.stringValue,
            paymentInvoiceId: pf?.invoiceId?.stringValue,
            paymentAmount: pf?.amount?.integerValue,
            paymentCustomer: pf?.customerName?.stringValue,
            workbookGrandTotal: inv.grandTotal,
            workbookCustomer: inv.customer.name
          });
        }
      }

      const statusTag = isEligible ? '[ELIGIBLE]' : '[REQUIRES MANUAL REVIEW]';
      console.log(`  ${inv.sheetName.padEnd(25)} | ${inv.invoiceNumber.padEnd(16)} | ${inv.invoiceDate.padEnd(10)} | Rs.${inv.grandTotal.toFixed(2).padStart(10)} | ${statusTag}`);
      if (inv.issues && inv.issues.length > 0) {
        console.log(`     Issues: ${inv.issues.join('; ')}`);
      }
      console.log(`     Target Path: ${inv.proposedFirestorePath}`);
    }

    console.log(`\n  Summary for ${comp.toUpperCase()}:`);
    console.log(`  - Eligible Invoices: ${eligibleCount} (Total Value: Rs.${eligibleTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })})`);
    console.log(`  - Review Required:   ${reviewCount} (Total Value: Rs.${reviewTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })})`);
  }

  console.log('\n=============================================================');
  console.log('CRITICAL DEPENDENCIES & COLLISION CHECKS');
  console.log('=============================================================');

  console.log(`\n1. Customers Dependency:`);
  console.log(`   - Existing in Firestore: ${existingCustomers.length}`);
  console.log(`   - Missing from Firestore that are referenced by workbooks: ${newCustomersToCreate.size}`);
  for (const [cid, cust] of newCustomersToCreate.entries()) {
    console.log(`     * ID: ${cid} | Name: ${cust.name} | GSTIN: ${cust.gstin || 'None'}`);
  }

  console.log(`\n2. Counter Sequence Analysis:`);
  console.log(`   - SJEM Highest Sequence in Workbook: 24 (SJEM/26-27/024)`);
  console.log(`     Current Firestore Counter: 9 -> Should be updated to 24 upon recovery`);
  console.log(`   - MNTS Highest Sequence in Workbook: 8 (MNTS/26-27/008)`);
  console.log(`     Current Firestore Counter: 6 -> Should be updated to 8 upon recovery`);

  console.log(`\n3. Orphan Payment Collision Alerts: ${collisionAlerts.length} found`);
  for (const c of collisionAlerts) {
    console.log(`   - Invoice ${c.invoiceNumber} (${c.companyId.toUpperCase()}):`);
    console.log(`     Payment Record ID: ${c.paymentDocId}`);
    console.log(`     Linked Deleted Invoice ID: ${c.paymentInvoiceId}`);
    console.log(`     Payment Amount: Rs.${c.paymentAmount} (Customer: ${c.paymentCustomer})`);
    console.log(`     Workbook Invoice: Rs.${c.workbookGrandTotal} (Customer: ${c.workbookCustomer})`);
    console.log(`     CONFLICT: The payment record was created for a recently deleted invoice with customer '${c.paymentCustomer}', NOT the historical Excel invoice customer '${c.workbookCustomer}'!`);
  }

  console.log('\n=============================================================');
  console.log('DRY-RUN COMPLETE: ZERO WRITES PERFORMED (AUDIT ONLY)');
  console.log('=============================================================\n');
}

main().catch(console.error);
