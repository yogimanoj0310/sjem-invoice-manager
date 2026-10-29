import * as os from 'node:os';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as https from 'node:https';
import { calculatePaymentSummary } from '../src/utils/paymentTracking';
import {
  getValidActivePayments,
  calculateBusinessOverviewKPIs,
  filterInvoices,
  getDateRangeForPreset,
} from '../src/utils/reportCalculations';
import { Invoice, Payment } from '../src/types';

const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const token = config?.tokens?.access_token;
const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

function fetchJson(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { Authorization: 'Bearer ' + token } }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

function decodeFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return val;
  if (val.stringValue !== undefined) return val.stringValue;
  if (val.integerValue !== undefined) return parseInt(val.integerValue, 10);
  if (val.doubleValue !== undefined) return val.doubleValue;
  if (val.booleanValue !== undefined) return val.booleanValue;
  if (val.nullValue !== undefined) return null;
  if (val.mapValue !== undefined) {
    const res: any = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      res[k] = decodeFirestoreValue(v);
    }
    return res;
  }
  if (val.arrayValue !== undefined) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  return val;
}

function decodeFirestoreDoc(doc: any): any {
  const res: any = { id: doc.name.split('/').pop() };
  for (const [k, v] of Object.entries(doc.fields || {})) {
    res[k] = decodeFirestoreValue(v);
  }
  return res;
}

async function runReadOnlyAudit() {
  console.log('='.repeat(80));
  console.log('READ-ONLY AUDIT: PRODUCTION FIRESTORE INVOICES & PAYMENTS');
  console.log('='.repeat(80));
  console.log(`Database: projects/${PROJECT_ID}/databases/${NAMED_DB}`);

  const invRes = await fetchJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/invoices?pageSize=100`
  );
  const pmtRes = await fetchJson(
    `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${NAMED_DB}/documents/payments?pageSize=100`
  );

  const rawInvoices: Invoice[] = invRes.documents.map(decodeFirestoreDoc);
  const rawPayments: Payment[] = pmtRes.documents.map(decodeFirestoreDoc);

  console.log(`\nFetched ${rawInvoices.length} invoices and ${rawPayments.length} payments.`);

  // 1. Audit Invoices
  console.log('\n--- Invoices Summary ---');
  const invoicesByCompany = { sjem: 0, mnts: 0 };
  const invoicesByStatus: Record<string, number> = {};
  for (const inv of rawInvoices) {
    invoicesByCompany[inv.companyId as 'sjem' | 'mnts'] = (invoicesByCompany[inv.companyId as 'sjem' | 'mnts'] || 0) + 1;
    invoicesByStatus[inv.status] = (invoicesByStatus[inv.status] || 0) + 1;
  }
  console.log('By Company:', invoicesByCompany);
  console.log('By Status:', invoicesByStatus);

  // 2. Audit Payments
  console.log('\n--- Payments Detailed Audit ---');
  for (const p of rawPayments) {
    console.log(`Payment ID: ${p.id}`);
    console.log(`  Amount: Rs.${p.amount} (type: ${typeof p.amount})`);
    console.log(`  Status: ${p.status}`);
    console.log(`  Company: ${p.companyId}`);
    console.log(`  Invoice ID: ${p.invoiceId}`);
    console.log(`  Invoice Number: ${p.invoiceNumber}`);
    console.log(`  Payment Date: ${p.paymentDate}`);
    console.log(`  voidReason: ${p.voidReason || 'none'}`);
    console.log(`  voidedAt: ${p.voidedAt || 'none'}`);

    // Check if target invoice exists in DB
    const targetInvById = rawInvoices.find(i => i.id === p.invoiceId);
    const targetInvByNumber = rawInvoices.find(
      i => i.invoiceNumber === p.invoiceNumber && i.companyId === p.companyId
    );

    if (targetInvById) {
      console.log(`  -> Matched by ID to: ${targetInvById.invoiceNumber} (${targetInvById.id})`);
    } else {
      console.log(`  -> [ORPHAN] No invoice found with ID '${p.invoiceId}'`);
    }

    if (targetInvByNumber) {
      console.log(`  -> Matched by Number to: ${targetInvByNumber.invoiceNumber} (${targetInvByNumber.id})`);
      if (targetInvById && targetInvById.id !== targetInvByNumber.id) {
        console.log(`     [MISMATCH] targetInvById (${targetInvById.id}) != targetInvByNumber (${targetInvByNumber.id})`);
      }
    } else {
      console.log(`  -> No invoice found with Number '${p.invoiceNumber}' in company '${p.companyId}'`);
    }
    console.log('');
  }

  // 3. Compare Payment Summary (BillingContext / InvoicesPage) vs Advanced Reports KPI
  console.log('='.repeat(80));
  console.log('COMPARISON: BillingContext/InvoicesPage vs Advanced Reports');
  console.log('='.repeat(80));

  const fy2627Range = getDateRangeForPreset('current_fy', undefined, undefined, new Date('2026-10-29'));
  console.log('FY 2026-27 Date Range:', fy2627Range);

  const { eligibleInvoices, draftInvoices } = filterInvoices({
    invoices: rawInvoices,
    companyFilter: 'all',
    dateRange: fy2627Range,
  });

  console.log(`Eligible Invoices in FY 26-27: ${eligibleInvoices.length}`);
  console.log(`Draft Invoices in FY 26-27: ${draftInvoices.length}`);

  // InvoicesPage / BillingContext logic
  let appTotalPaid = 0;
  let appOutstanding = 0;
  let appPaidInvoices = 0;
  let appPartiallyPaidInvoices = 0;
  let appUnpaidInvoices = 0;

  for (const inv of eligibleInvoices) {
    const summary = calculatePaymentSummary(inv, rawPayments);
    appTotalPaid += summary.totalPaid;
    appOutstanding += summary.outstandingBalance;
    if (summary.paymentStatus === 'paid') appPaidInvoices++;
    else if (summary.paymentStatus === 'partially_paid') appPartiallyPaidInvoices++;
    else appUnpaidInvoices++;
  }

  console.log('\nBillingContext / InvoicesPage Results (calculatePaymentSummary):');
  console.log(`  Total Paid / Collected:     Rs.${appTotalPaid.toFixed(2)}`);
  console.log(`  Total Outstanding Balance:  Rs.${appOutstanding.toFixed(2)}`);
  console.log(`  Fully Paid Invoices:        ${appPaidInvoices}`);
  console.log(`  Partially Paid Invoices:    ${appPartiallyPaidInvoices}`);
  console.log(`  Unpaid Invoices:            ${appUnpaidInvoices}`);

  // Advanced Reports KPI calculation
  const reportKpis = calculateBusinessOverviewKPIs({
    eligibleInvoices,
    draftInvoices,
    payments: rawPayments,
  });

  console.log('\nAdvanced Reports KPI Results (calculateBusinessOverviewKPIs):');
  console.log(`  Total Invoiced Amount:      Rs.${reportKpis.totalInvoicedAmount.toFixed(2)}`);
  console.log(`  Total Taxable Turnover:     Rs.${reportKpis.totalTaxableTurnover.toFixed(2)}`);
  console.log(`  Total GST Liability:        Rs.${reportKpis.totalGstAmount.toFixed(2)}`);
  console.log(`  Total Valid Collections:    Rs.${reportKpis.totalCollectedAmount.toFixed(2)}`);
  console.log(`  Outstanding Receivables:    Rs.${reportKpis.totalOutstandingAmount.toFixed(2)}`);
  console.log(`  Fully Paid Invoices:        ${reportKpis.fullyPaidCount}`);
  console.log(`  Partially Paid Invoices:    ${reportKpis.partiallyPaidCount}`);
  console.log(`  Pending/Unpaid Invoices:    ${reportKpis.unpaidCount}`);
  console.log(`  Draft Invoices Excluded:    ${reportKpis.draftInvoiceCount} (Rs.${reportKpis.draftTotalAmount.toFixed(2)})`);

  // Compare with Monthly Trends
  const { calculateMonthlyTrends } = await import('../src/utils/reportCalculations');
  const trends = calculateMonthlyTrends({
    invoices: eligibleInvoices,
    payments: rawPayments,
    range: fy2627Range,
  });
  const trendsCollections = trends.reduce((sum, t) => sum + t.collectionsAmount, 0);
  console.log(`\nMonthly Trends Total Collections: Rs.${trendsCollections.toFixed(2)}`);
  for (const t of trends) {
    if (t.collectionsAmount > 0) {
      console.log(`  - ${t.monthLabel} (${t.monthKey}): Rs.${t.collectionsAmount.toFixed(2)}`);
    }
  }

  // Compare app vs report
  console.log('\nMatch between App (BillingContext) and Advanced Reports:');
  console.log(`  Collections match?: ${appTotalPaid === reportKpis.totalCollectedAmount} (${appTotalPaid} vs ${reportKpis.totalCollectedAmount})`);
  console.log(`  Outstanding match?: ${appOutstanding === reportKpis.totalOutstandingAmount} (${appOutstanding} vs ${reportKpis.totalOutstandingAmount})`);
  console.log(`  Paid count match?:  ${appPaidInvoices === reportKpis.fullyPaidCount}`);
  console.log(`  Unpaid count match?: ${appUnpaidInvoices === reportKpis.unpaidCount}`);
}

runReadOnlyAudit().catch(console.error);

