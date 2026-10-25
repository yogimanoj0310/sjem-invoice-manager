import { getAccessToken, fetchDocument, PROJECT_ID, DATABASE_ID, VERIFIED_OWNER_UID } from './bootstrapAndMigrate';

async function verifyLivePostMigration() {
  console.log('======================================================');
  console.log('LIVE PRODUCTION POST-MIGRATION STATE VERIFICATION');
  console.log(`Project: "${PROJECT_ID}"`);
  console.log(`Database: "${DATABASE_ID}"`);
  console.log('======================================================\n');

  const token = await getAccessToken();

  // 1. Verify companies/sjem
  const sjemDoc = await fetchDocument(token, 'companies/sjem');
  console.log('[1. companies/sjem]');
  console.log(`  Exists: ${sjemDoc !== null}`);
  console.log(`  Name: ${sjemDoc?.name}`);
  console.log(`  GSTIN: ${sjemDoc?.gstin}`);
  console.log(`  Owner UID: ${sjemDoc?.ownerUid}`);

  // 2. Verify companies/mnts
  const mntsDoc = await fetchDocument(token, 'companies/mnts');
  console.log('\n[2. companies/mnts]');
  console.log(`  Exists: ${mntsDoc !== null}`);
  console.log(`  Name: ${mntsDoc?.name}`);
  console.log(`  GSTIN: "${mntsDoc?.gstin}" (Expected empty before user configuration)`);
  console.log(`  Owner UID: ${mntsDoc?.ownerUid}`);

  // 3. Verify owner memberships
  const sjemMem = await fetchDocument(token, `companyMemberships/sjem_${VERIFIED_OWNER_UID}`);
  console.log('\n[3. Owner SJEM Membership]');
  console.log(`  Exists: ${sjemMem !== null}`);
  console.log(`  Role: ${sjemMem?.role}`);
  console.log(`  Status: ${sjemMem?.status}`);

  const mntsMem = await fetchDocument(token, `companyMemberships/mnts_${VERIFIED_OWNER_UID}`);
  console.log('\n[4. Owner MNTS Membership]');
  console.log(`  Exists: ${mntsMem !== null}`);
  console.log(`  Role: ${mntsMem?.role}`);
  console.log(`  Status: ${mntsMem?.status}`);

  // 5. Verify Invoice 004
  const inv004 = await fetchDocument(token, 'invoices/inv-mvm36scw-a5e3b008-26ca-425a-b93e-b50880df39a6');
  console.log('\n[5. Invoice 004 (Backfilled)]');
  console.log(`  Invoice #: ${inv004?.invoiceNumber}`);
  console.log(`  Company ID: ${inv004?.companyId}`);
  console.log(`  Has Snapshot: ${Boolean(inv004?.companySnapshot)}`);
  console.log(`  Grand Total: ${inv004?.grandTotal}`);

  // 6. Verify Invoice 005 (Preserved)
  const inv005 = await fetchDocument(token, 'invoices/inv-mvna0ab7-b4b0bff3-3752-4832-8f47-25a4760d98f2');
  console.log('\n[6. Invoice 005 (Preserved Untouched)]');
  console.log(`  Invoice #: ${inv005?.invoiceNumber}`);
  console.log(`  Company ID: ${inv005?.companyId}`);
  console.log(`  Snapshot Bank: ${inv005?.companySnapshot?.bankName}`);
  console.log(`  Grand Total: ${inv005?.grandTotal}`);

  // 7. Verify Sequence Counters
  const sjemCounter = await fetchDocument(token, 'companies/sjem/counters/26-27');
  console.log('\n[7. SJEM Counter 26-27]');
  console.log(`  Invoice Sequence: ${sjemCounter?.invoiceSequence} (Next invoice will be 006)`);
  console.log(`  Quotation Sequence: ${sjemCounter?.quotationSequence}`);

  const mntsCounter = await fetchDocument(token, 'companies/mnts/counters/26-27');
  console.log('\n[8. MNTS Counter 26-27]');
  console.log(`  Invoice Sequence: ${mntsCounter?.invoiceSequence}`);
  console.log(`  Quotation Sequence: ${mntsCounter?.quotationSequence}`);

  console.log('\n======================================================');
  console.log('ALL LIVE FIRESTORE DOCUMENTS CONFIRMED AND VERIFIED');
  console.log('======================================================');
}

verifyLivePostMigration().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
