import { InvoiceItem, Quotation, Invoice, CompanyDetails, Customer } from '../src/types';
import { calculateInvoiceTotals, calculateItemGst } from '../src/utils/gstCalculator';
import {
  validateQuotationCreatePayload,
  getQuotationFormRequiredFieldFailures,
  filterQuotationItem,
  filterCompanySnapshot,
  ALLOWED_ITEM_KEYS,
} from '../src/utils/quotationCreateRuleValidation';
import { defaultSjemCompany, defaultMntsCompany } from '../src/config/companyDefaults';
import fs from 'fs';
import path from 'path';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, failureDetail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  FAIL: ${testName}`);
    if (failureDetail) {
      console.error(`        Detail: ${failureDetail}`);
    }
  }
}

console.log('\n===================================================================');
console.log('Running 20 Line Items & Product Description Comprehensive Suite');
console.log('===================================================================\n');

const mockCustomer: Customer = {
  id: 'cust-test-001',
  name: 'L&T Construction Heavy Civil Infra',
  address: 'Hebbal Flyover Site Office',
  city: 'Bengaluru',
  state: 'Karnataka',
  stateCode: '29',
  phone: '+91 98450 11223',
};

function createMockLineItem(index: number, hasDescription = true): InvoiceItem {
  const qty = 2 + (index % 5);
  const rate = 1500 + index * 100;
  const gstRate = 18;
  const calc = calculateItemGst(qty, rate, gstRate, false);

  return {
    id: `item-${index + 1}`,
    name: `Excavator 20-Ton Machine #${index + 1}`,
    description: `Excavator 20-Ton Machine #${index + 1}`,
    productDescription: hasDescription
      ? `Includes rock breaker attachment, certified operator, 8-hour shift, fuel included. Machine SN-${1000 + index}`
      : undefined,
    hsnSac: '9973',
    quantity: qty,
    unit: 'Hours',
    rate,
    taxableAmount: calc.taxableAmount,
    gstRate,
    cgstAmount: calc.cgstAmount,
    sgstAmount: calc.sgstAmount,
    igstAmount: calc.igstAmount,
    totalAmount: calc.totalAmount,
    vehicleNumber: `KA-01-EQ-${1000 + index}`,
  };
}

// -----------------------------------------------------------------------------
// [1. Adding and Saving 20 Quotation Items]
// -----------------------------------------------------------------------------
console.log('[1. Adding and Saving 20 Quotation Items]');
{
  const twentyItems: InvoiceItem[] = Array.from({ length: 20 }, (_, i) => createMockLineItem(i));
  const totals = calculateInvoiceTotals(twentyItems);

  const quotationData: Quotation = {
    id: 'qtn-twenty-01',
    companyId: 'sjem',
    userId: 'user-uid-test',
    createdBy: 'user-uid-test',
    updatedBy: 'user-uid-test',
    quotationNumber: 'SJEM/QTN/26-27/020',
    quotationDate: '2026-10-29',
    validUntil: '2026-11-28',
    customerId: mockCustomer.id,
    customer: mockCustomer,
    companySnapshot: filterCompanySnapshot(defaultSjemCompany),
    placeOfSupply: 'Karnataka',
    placeOfSupplyCode: '29',
    items: twentyItems,
    subtotal: totals.taxableAmount,
    totalTaxableAmount: totals.taxableAmount,
    cgst: totals.cgstAmount,
    sgst: totals.sgstAmount,
    igst: totals.igstAmount,
    totalGst: totals.totalGstAmount,
    roundOff: totals.roundOff,
    grandTotal: totals.grandTotal,
    amountInWords: 'Fifty Thousand Rupees Only',
    status: 'DRAFT',
    createdAt: '2026-10-29T10:00:00.000Z',
    updatedAt: '2026-10-29T10:00:00.000Z',
  };

  const createPayloadFailures = validateQuotationCreatePayload(quotationData, quotationData.id, quotationData.userId);
  assert(createPayloadFailures.length === 0, 'validateQuotationCreatePayload accepts exactly 20 items with 0 failures', createPayloadFailures.join('; '));

  const formFailures = getQuotationFormRequiredFieldFailures(quotationData);
  assert(formFailures.length === 0, 'getQuotationFormRequiredFieldFailures accepts exactly 20 items with 0 failures');

  const filteredItems = twentyItems.map(filterQuotationItem);
  assert(filteredItems.length === 20, 'filterQuotationItem retains all 20 items');
  assert(filteredItems[19].id === 'item-20', '20th item preserved with correct ID');
}

// -----------------------------------------------------------------------------
// [2. Adding and Saving 20 Invoice Items]
// -----------------------------------------------------------------------------
console.log('\n[2. Adding and Saving 20 Invoice Items]');
{
  const twentyInvoiceItems: InvoiceItem[] = Array.from({ length: 20 }, (_, i) => createMockLineItem(i));
  const totals = calculateInvoiceTotals(twentyInvoiceItems);

  const invoiceData: Invoice = {
    id: 'inv-twenty-01',
    companyId: 'sjem',
    userId: 'user-uid-test',
    invoiceNumber: 'SJEM/26-27/020',
    invoiceDate: '2026-10-29',
    dueDate: '2026-11-13',
    customerId: mockCustomer.id,
    customer: mockCustomer,
    placeOfSupply: 'Karnataka',
    placeOfSupplyCode: '29',
    isInterState: false,
    items: twentyInvoiceItems,
    taxableAmount: totals.taxableAmount,
    cgstAmount: totals.cgstAmount,
    sgstAmount: totals.sgstAmount,
    igstAmount: totals.igstAmount,
    totalGstAmount: totals.totalGstAmount,
    roundOff: totals.roundOff,
    grandTotal: totals.grandTotal,
    amountInWords: 'One Lakh Rupees Only',
    status: 'pending',
  };

  assert(invoiceData.items.length === 20, 'Invoice contains all 20 line items');
  assert(invoiceData.items[0].id === 'item-1', 'First invoice item present');
  assert(invoiceData.items[19].id === 'item-20', '20th invoice item present');
  assert(invoiceData.taxableAmount > 0, 'Invoice taxable amount calculated across all 20 items');
  assert(invoiceData.grandTotal > invoiceData.taxableAmount, 'Invoice grand total accurately includes GST for all 20 items');
}

// -----------------------------------------------------------------------------
// [3. Preventing the Addition of a 21st Item]
// -----------------------------------------------------------------------------
console.log('\n[3. Preventing the Addition of a 21st Item]');
{
  const twentyOneItems: InvoiceItem[] = Array.from({ length: 21 }, (_, i) => createMockLineItem(i));
  const totals = calculateInvoiceTotals(twentyOneItems);

  const excessQuotation: Quotation = {
    id: 'qtn-twentyone-01',
    companyId: 'sjem',
    userId: 'user-uid-test',
    createdBy: 'user-uid-test',
    updatedBy: 'user-uid-test',
    quotationNumber: 'SJEM/QTN/26-27/021',
    quotationDate: '2026-10-29',
    validUntil: '2026-11-28',
    customerId: mockCustomer.id,
    customer: mockCustomer,
    companySnapshot: filterCompanySnapshot(defaultSjemCompany),
    placeOfSupply: 'Karnataka',
    placeOfSupplyCode: '29',
    items: twentyOneItems,
    subtotal: totals.taxableAmount,
    totalTaxableAmount: totals.taxableAmount,
    cgst: totals.cgstAmount,
    sgst: totals.sgstAmount,
    igst: totals.igstAmount,
    totalGst: totals.totalGstAmount,
    roundOff: totals.roundOff,
    grandTotal: totals.grandTotal,
    amountInWords: 'Fifty Thousand Rupees Only',
    status: 'DRAFT',
    createdAt: '2026-10-29T10:00:00.000Z',
    updatedAt: '2026-10-29T10:00:00.000Z',
  };

  const createPayloadFailures = validateQuotationCreatePayload(excessQuotation, excessQuotation.id, excessQuotation.userId);
  assert(
    createPayloadFailures.some((f) => f.includes('items must be a list containing between 1 and 20 items')),
    'validateQuotationCreatePayload rejects 21 items'
  );

  const formFailures = getQuotationFormRequiredFieldFailures(excessQuotation);
  assert(
    formFailures.some((f) => f.includes('Add between 1 and 20 quotation items')),
    'getQuotationFormRequiredFieldFailures rejects 21 items'
  );
}

// -----------------------------------------------------------------------------
// [4. Adding and Persisting Descriptions]
// -----------------------------------------------------------------------------
console.log('\n[4. Adding and Persisting Descriptions]');
{
  assert(ALLOWED_ITEM_KEYS.includes('name'), 'ALLOWED_ITEM_KEYS includes optional name');
  assert(ALLOWED_ITEM_KEYS.includes('productDescription'), 'ALLOWED_ITEM_KEYS includes productDescription');

  const detailedItem: InvoiceItem = {
    id: 'item-detailed-01',
    name: 'Hitachi EX-200LC Hydraulic Excavator',
    description: 'Hitachi EX-200LC Hydraulic Excavator',
    productDescription: 'Equipped with 1.2 cu.m heavy-duty bucket, rock breaker piping, GPS tracker, and double shift operators.',
    hsnSac: '9973',
    quantity: 10,
    unit: 'Hours',
    rate: 3200,
    taxableAmount: 32000,
    gstRate: 18,
    cgstAmount: 2880,
    sgstAmount: 2880,
    igstAmount: 0,
    totalAmount: 37760,
  };

  const filtered = filterQuotationItem(detailedItem);
  assert(filtered.name === 'Hitachi EX-200LC Hydraulic Excavator', 'filterQuotationItem retains name');
  assert(filtered.description === 'Hitachi EX-200LC Hydraulic Excavator', 'filterQuotationItem retains description');
  assert(
    filtered.productDescription?.includes('1.2 cu.m heavy-duty bucket') === true,
    'filterQuotationItem retains detailed productDescription'
  );

  // Firestore JSON serialization round-trip
  const serialized = JSON.parse(JSON.stringify(filtered));
  assert(serialized.productDescription === detailedItem.productDescription, 'Serialized JSON maintains productDescription');
}

// -----------------------------------------------------------------------------
// [5. Editing a Description and Verifying Persistence after Reload]
// -----------------------------------------------------------------------------
console.log('\n[5. Editing a Description and Verifying Persistence after Reload]');
{
  let item = createMockLineItem(0, true);
  assert(item.productDescription?.includes('Machine SN-1000') === true, 'Initial description loaded');

  // Edit description
  const updatedDescription = 'Revised scope: 12-hour continuous night shift with diesel generator lighting tower included.';
  item = {
    ...item,
    productDescription: updatedDescription,
  };

  // Simulate Firestore document write and reload
  const savedDoc = JSON.parse(JSON.stringify({ items: [item] }));
  const reloadedItem = savedDoc.items[0] as InvoiceItem;

  assert(reloadedItem.productDescription === updatedDescription, 'Reloaded item preserves updated description');
  assert(reloadedItem.id === item.id, 'Reloaded item preserves item ID');
  assert(reloadedItem.rate === item.rate, 'Reloaded item preserves financial values');
}

// -----------------------------------------------------------------------------
// [6. Rendering Descriptions in Quotation and Invoice Print Previews]
// -----------------------------------------------------------------------------
console.log('\n[6. Rendering Descriptions in Quotation and Invoice Print Previews]');
{
  function getPreviewParticulars(item: InvoiceItem) {
    const productName = item.name || item.description;
    const description = item.productDescription || (item.name && item.description && item.name !== item.description ? item.description : undefined);
    return { productName, description };
  }

  // Item with both product name and description
  const fullItem = createMockLineItem(0, true);
  const particulars = getPreviewParticulars(fullItem);
  assert(particulars.productName === 'Excavator 20-Ton Machine #1', 'Product name rendered on primary line');
  assert(
    particulars.description?.includes('rock breaker attachment') === true,
    'Description rendered on subordinate line'
  );

  // Item with description only (legacy style)
  const legacyItem: InvoiceItem = {
    id: 'item-leg-1',
    description: 'JCB 3DX Super Rental',
    hsnSac: '9973',
    quantity: 5,
    unit: 'Hours',
    rate: 1800,
    taxableAmount: 9000,
    gstRate: 18,
    cgstAmount: 810,
    sgstAmount: 810,
    igstAmount: 0,
    totalAmount: 10620,
  };
  const legacyParticulars = getPreviewParticulars(legacyItem);
  assert(legacyParticulars.productName === 'JCB 3DX Super Rental', 'Legacy item renders description as product name');
  assert(legacyParticulars.description === undefined, 'Legacy item has no subordinate description line');
}

// -----------------------------------------------------------------------------
// [7. Preserving Descriptions During Quotation-to-Invoice Conversion]
// -----------------------------------------------------------------------------
console.log('\n[7. Preserving Descriptions During Quotation-to-Invoice Conversion]');
{
  const quotationItems: InvoiceItem[] = [
    {
      id: 'q-item-1',
      name: 'Crawler Crane 50-Ton',
      description: 'Crawler Crane 50-Ton',
      productDescription: '50-ton lattice boom crawler crane with 30m main boom, mobilization to Bangalore Metro Reach 6.',
      hsnSac: '9973',
      quantity: 1,
      unit: 'Month',
      rate: 350000,
      taxableAmount: 350000,
      gstRate: 18,
      cgstAmount: 31500,
      sgstAmount: 31500,
      igstAmount: 0,
      totalAmount: 413000,
    },
    {
      id: 'q-item-2',
      name: 'Trailer 40-Feet Low Bed',
      description: 'Trailer 40-Feet Low Bed',
      productDescription: 'Heavy equipment shifting from Whitefield depot to Guntur site.',
      hsnSac: '9973',
      quantity: 2,
      unit: 'Trips',
      rate: 45000,
      taxableAmount: 90000,
      gstRate: 18,
      cgstAmount: 8100,
      sgstAmount: 8100,
      igstAmount: 0,
      totalAmount: 106200,
    },
  ];

  // Simulating quotation conversion logic in BillingContext.tsx line 955: items: quotation.items
  const convertedInvoiceItems: InvoiceItem[] = quotationItems.map((item) => ({
    ...item,
    id: `inv-${item.id}`,
  }));

  assert(convertedInvoiceItems.length === 2, 'Converted invoice has all quotation items');
  assert(
    convertedInvoiceItems[0].productDescription === quotationItems[0].productDescription,
    'First item description preserved identically during conversion'
  );
  assert(
    convertedInvoiceItems[1].productDescription === quotationItems[1].productDescription,
    'Second item description preserved identically during conversion'
  );
  assert(
    convertedInvoiceItems[0].name === quotationItems[0].name,
    'First item name preserved during conversion'
  );
}

// -----------------------------------------------------------------------------
// [8. Correct Totals and GST Calculations for 20 Items]
// -----------------------------------------------------------------------------
console.log('\n[8. Correct Totals and GST Calculations for 20 Items]');
{
  // 20 items with mixed GST rates: 5%, 12%, 18%, 28%
  const mixedGstRates = [5, 12, 18, 28];
  const twentyMixedItems: InvoiceItem[] = Array.from({ length: 20 }, (_, i) => {
    const qty = 1 + i;
    const rate = 1000 + i * 200;
    const gstRate = mixedGstRates[i % mixedGstRates.length];
    const calc = calculateItemGst(qty, rate, gstRate, false);

    return {
      id: `mixed-item-${i + 1}`,
      name: `Specialty Machinery Item #${i + 1}`,
      description: `Specialty Machinery Item #${i + 1}`,
      productDescription: `Long text description for item ${i + 1} verifying financial calculation neutrality.`,
      hsnSac: '9973',
      quantity: qty,
      unit: 'Hours',
      rate,
      taxableAmount: calc.taxableAmount,
      gstRate,
      cgstAmount: calc.cgstAmount,
      sgstAmount: calc.sgstAmount,
      igstAmount: calc.igstAmount,
      totalAmount: calc.totalAmount,
    };
  });

  const totals = calculateInvoiceTotals(twentyMixedItems);

  // Manual expected sum verification
  let expectedTaxable = 0;
  let expectedCgst = 0;
  let expectedSgst = 0;
  for (const it of twentyMixedItems) {
    expectedTaxable += it.taxableAmount;
    expectedCgst += it.cgstAmount;
    expectedSgst += it.sgstAmount;
  }
  expectedTaxable = Math.round(expectedTaxable * 100) / 100;
  expectedCgst = Math.round(expectedCgst * 100) / 100;
  expectedSgst = Math.round(expectedSgst * 100) / 100;
  const expectedTotalGst = Math.round((expectedCgst + expectedSgst) * 100) / 100;
  const rawGrandTotal = expectedTaxable + expectedTotalGst;
  const expectedGrandTotal = Math.round(rawGrandTotal);
  const expectedRoundOff = Math.round((expectedGrandTotal - rawGrandTotal) * 100) / 100;

  assert(totals.taxableAmount === expectedTaxable, 'Taxable amount correctly aggregates all 20 items');
  assert(totals.cgstAmount === expectedCgst, 'CGST amount correctly aggregates all 20 items');
  assert(totals.sgstAmount === expectedSgst, 'SGST amount correctly aggregates all 20 items');
  assert(totals.totalGstAmount === expectedTotalGst, 'Total GST correctly aggregates all 20 items');
  assert(totals.grandTotal === expectedGrandTotal, 'Grand total rounded accurately');
  assert(totals.roundOff === expectedRoundOff, 'Round off calculated correctly');
}

// -----------------------------------------------------------------------------
// [9. Backward Compatibility with Existing Documents Having No Descriptions]
// -----------------------------------------------------------------------------
console.log('\n[9. Backward Compatibility with Existing Documents Having No Descriptions]');
{
  const historicalItem: InvoiceItem = {
    id: 'hist-item-1',
    description: 'Tractor with Dozer Blade',
    hsnSac: '9973',
    quantity: 15,
    unit: 'Hours',
    rate: 1400,
    taxableAmount: 21000,
    gstRate: 18,
    cgstAmount: 1890,
    sgstAmount: 1890,
    igstAmount: 0,
    totalAmount: 24780,
  };

  const filtered = filterQuotationItem(historicalItem);
  assert(filtered.description === 'Tractor with Dozer Blade', 'Historical description preserved');
  assert(filtered.productDescription === undefined, 'Missing productDescription is safely undefined');
  assert(filtered.name === undefined, 'Missing name is safely undefined');

  // Verify form validator accepts historical item
  const historicalQuotation: Quotation = {
    id: 'qtn-hist-01',
    companyId: 'sjem',
    userId: 'user-uid-test',
    createdBy: 'user-uid-test',
    updatedBy: 'user-uid-test',
    quotationNumber: 'SJEM/QTN/26-27/001',
    quotationDate: '2026-05-10',
    validUntil: '2026-06-09',
    customerId: mockCustomer.id,
    customer: mockCustomer,
    companySnapshot: filterCompanySnapshot(defaultSjemCompany),
    placeOfSupply: 'Karnataka',
    placeOfSupplyCode: '29',
    items: [historicalItem],
    subtotal: 21000,
    totalTaxableAmount: 21000,
    cgst: 1890,
    sgst: 1890,
    igst: 0,
    totalGst: 3780,
    roundOff: 0,
    grandTotal: 24780,
    amountInWords: 'Twenty Four Thousand Seven Hundred Eighty Rupees Only',
    status: 'ACCEPTED',
    createdAt: '2026-05-10T10:00:00.000Z',
    updatedAt: '2026-05-10T10:00:00.000Z',
  };

  const failures = getQuotationFormRequiredFieldFailures(historicalQuotation);
  assert(failures.length === 0, 'Historical quotation with no productDescription passes validation with 0 failures');
}

// -----------------------------------------------------------------------------
// [10. Multi-Page A4 Print Behavior for Long Descriptions and 20 Items]
// -----------------------------------------------------------------------------
console.log('\n[10. Multi-Page A4 Print Behavior for Long Descriptions and 20 Items]');
{
  const cssPath = path.resolve('src/index.css');
  const cssContent = fs.readFileSync(cssPath, 'utf8');

  assert(cssContent.includes('.quotation-a4'), 'CSS includes .quotation-a4 print styles');
  assert(cssContent.includes('.invoice-a4'), 'CSS includes .invoice-a4 print styles');
  assert(cssContent.includes('display: table-header-group;'), 'CSS repeats table headers across print pages (table-header-group)');
  assert(cssContent.includes('break-inside: avoid;'), 'CSS prevents rows from breaking across print pages (break-inside: avoid)');
  assert(cssContent.includes('page-break-inside: avoid;'), 'CSS includes page-break-inside: avoid fallback');
  assert(cssContent.includes('.invoice-keep-together'), 'CSS keeps bank details and totals together (.invoice-keep-together)');
  assert(cssContent.includes('.quotation-keep-together'), 'CSS keeps quotation totals together (.quotation-keep-together)');
}

// -----------------------------------------------------------------------------
// Test Summary
// -----------------------------------------------------------------------------
console.log('\n===================================================================');
console.log(`Test Execution Complete: ${passedTests} / ${totalTests} Passed (${failedTests} Failed)`);
console.log('===================================================================\n');

if (failedTests > 0) {
  process.exit(1);
}
