import assert from 'assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { numberToWords } from '../src/utils/numberToWords';
import { InvoicePreview } from '../src/components/InvoicePreview';
import { QuotationPreview } from '../src/components/QuotationPreview';
import { Invoice, Quotation, CompanyDetails } from '../src/types';
import { calculateLineItem, calculateInvoiceTotals } from '../src/utils/gst';

console.log('======================================================================');
console.log('GST BILLING SITE — Amount in Words & Template Field Sanitization Tests');
console.log('======================================================================\n');

let passedTests = 0;
let totalTests = 0;

function test(name: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  PASS: ${name}`);
  } catch (err: any) {
    console.error(`  FAIL: ${name}`);
    console.error(`    ${err.message}`);
    throw err;
  }
}

// -------------------------------------------------------------
// Section 1: numberToWords Indian Currency Formatting
// -------------------------------------------------------------
console.log('--- Section 1: Number to Indian Rupees Words Conversion ---');

test('1.1 ₹88,500.00 converts to "Eighty Eight Thousand Five Hundred Rupees Only"', () => {
  const result = numberToWords(88500);
  assert.strictEqual(result, 'Eighty Eight Thousand Five Hundred Rupees Only');
});

test('1.2 ₹1,43,960.00 converts to "One Lakh Forty Three Thousand Nine Hundred Sixty Rupees Only"', () => {
  const result = numberToWords(143960);
  assert.strictEqual(result, 'One Lakh Forty Three Thousand Nine Hundred Sixty Rupees Only');
});

test('1.3 ₹1,05,020.50 converts to "One Lakh Five Thousand Twenty Rupees and Fifty Paise Only"', () => {
  const result = numberToWords(105020.50);
  assert.strictEqual(result, 'One Lakh Five Thousand Twenty Rupees and Fifty Paise Only');
});

test('1.4 Zero amount converts to "Zero Rupees Only"', () => {
  assert.strictEqual(numberToWords(0), 'Zero Rupees Only');
  assert.strictEqual(numberToWords(-50), 'Zero Rupees Only');
});

test('1.5 Amounts with only paise converts correctly', () => {
  const result = numberToWords(0.75);
  assert.strictEqual(result, 'Seventy Five Paise Only');
});

test('1.6 Multi-crore amounts convert correctly (₹2,50,00,000.00)', () => {
  const result = numberToWords(25000000);
  assert.strictEqual(result, 'Two Crore Fifty Lakh Rupees Only');
});

test('1.7 String numeric input is safely accepted', () => {
  const result = numberToWords('105020.50' as any);
  assert.strictEqual(result, 'One Lakh Five Thousand Twenty Rupees and Fifty Paise Only');
});

// -------------------------------------------------------------
// Section 2: Dynamic Amount in Words on Line Item / Rate Changes
// -------------------------------------------------------------
console.log('\n--- Section 2: Dynamic Recalculation on Rate / Quantity / GST Changes ---');

test('2.1 Updating quantity dynamically updates Grand Total and Amount in Words', () => {
  const item1 = calculateLineItem(
    { id: 'item-1', description: 'Excavator Hire', quantity: 10, rate: 8850, gstRate: 0 },
    false
  );
  const totals1 = calculateInvoiceTotals([item1]);
  assert.strictEqual(totals1.grandTotal, 88500);
  assert.strictEqual(totals1.amountInWords, 'Eighty Eight Thousand Five Hundred Rupees Only');

  // Change quantity to 12
  const item2 = calculateLineItem(
    { id: 'item-1', description: 'Excavator Hire', quantity: 12, rate: 8850, gstRate: 0 },
    false
  );
  const totals2 = calculateInvoiceTotals([item2]);
  assert.strictEqual(totals2.grandTotal, 106200);
  assert.strictEqual(totals2.amountInWords, 'One Lakh Six Thousand Two Hundred Rupees Only');
});

test('2.2 Adding GST dynamically recalculates Amount in Words', () => {
  const itemWithoutGst = calculateLineItem(
    { id: 'item-1', description: 'Earthwork Service', quantity: 1, rate: 100000, gstRate: 0 },
    false
  );
  const totalsWithoutGst = calculateInvoiceTotals([itemWithoutGst]);
  assert.strictEqual(totalsWithoutGst.amountInWords, 'One Lakh Rupees Only');

  const itemWithGst = calculateLineItem(
    { id: 'item-1', description: 'Earthwork Service', quantity: 1, rate: 100000, gstRate: 18 },
    false
  );
  const totalsWithGst = calculateInvoiceTotals([itemWithGst]);
  assert.strictEqual(totalsWithGst.grandTotal, 118000);
  assert.strictEqual(totalsWithGst.amountInWords, 'One Lakh Eighteen Thousand Rupees Only');
});

// -------------------------------------------------------------
// Section 3: Field Removal in InvoicePreview (SJEM & MNTS)
// -------------------------------------------------------------
console.log('\n--- Section 3: Verification of Removed Fields in Invoice & Quotation Templates ---');

const sjemCompany: CompanyDetails = {
  name: 'SAI JYOTHI EARTH MOVERS',
  tagline: 'Specialists in Earth Moving & Heavy Machinery Hiring',
  proprietor: 'J. Srinivas',
  gstin: '37AJAPA1900C1Z7',
  pan: 'AJAPA1900C',
  phone: '9848123456',
  email: 'saijyothiearthmovers@gmail.com',
  address: 'Plot No. 45, Auto Nagar',
  city: 'Vijayawada',
  state: 'Andhra Pradesh',
  stateCode: '37',
  pincode: '520007',
  bankName: 'HDFC Bank Ltd',
  accountNumber: '50200012345678',
  ifscCode: 'HDFC0001234',
  branch: 'Auto Nagar Branch',
};

const mntsCompany: CompanyDetails = {
  name: 'M N TRADING AND SERVICES',
  tagline: 'Civil Contractors & Material Suppliers',
  proprietor: 'M. Narayana',
  gstin: '37AABCM5678D1Z2',
  pan: 'AABCM5678D',
  phone: '9848654321',
  email: 'mntradingservices@gmail.com',
  address: 'Door No. 12-3-4, Main Road',
  city: 'Guntur',
  state: 'Andhra Pradesh',
  stateCode: '37',
  pincode: '522001',
  bankName: 'State Bank of India',
  accountNumber: '30123456789',
  ifscCode: 'SBIN0004567',
  branch: 'Market Yard Branch',
};

const mockCustomer = {
  id: 'cust-101',
  name: 'V. R. Construction',
  companyName: 'VR Infrastructure Pvt Ltd',
  address: 'Plot 88, Industrial Park',
  city: 'Vijayawada',
  state: 'Andhra Pradesh',
  stateCode: '37',
  phone: '9845012345',
  gstin: '37AAACV1234F1Z8',
  pan: 'AAACV1234F',
};

const sampleInvoice: Invoice = {
  id: 'inv-test-01',
  companyId: 'sjem',
  invoiceNumber: 'SJEM/26-27/008',
  invoiceDate: '2026-11-03',
  dueDate: '2026-11-15',
  customerId: 'cust-101',
  customer: mockCustomer,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  isInterState: false,
  vehicleNumber: 'AP 16 TX 4455',
  siteLocation: 'Metro Rail Corridor 2',
  workOrderNumber: 'WO-SJEM-2026-88',
  items: [
    {
      id: 'it-1',
      description: 'Tata Hitachi EX200 Excavator 80 Hours',
      hsnSac: '9973',
      quantity: 80,
      unit: 'Hours',
      rate: 1100,
      taxableAmount: 88000,
      gstRate: 18,
      cgstAmount: 7920,
      sgstAmount: 7920,
      igstAmount: 0,
      totalAmount: 103840,
    },
  ],
  taxableAmount: 88000,
  cgstAmount: 7920,
  sgstAmount: 7920,
  igstAmount: 0,
  totalGstAmount: 15840,
  roundOff: 0,
  grandTotal: 103840,
  amountInWords: '', // Intentionally left blank to test dynamic calculation
  status: 'pending',
};

const sampleQuotation: Quotation = {
  id: 'qtn-test-01',
  companyId: 'mnts',
  quotationNumber: 'MNTS/QTN/26-27/005',
  quotationDate: '2026-11-03',
  validUntil: '2026-11-30',
  customerId: 'cust-101',
  customer: mockCustomer,
  placeOfSupply: 'Andhra Pradesh',
  placeOfSupplyCode: '37',
  userId: 'user-1',
  createdBy: 'user-1',
  items: sampleInvoice.items,
  subtotal: 88000,
  totalTaxableAmount: 88000,
  cgst: 7920,
  sgst: 7920,
  igst: 0,
  totalGst: 15840,
  roundOff: 0,
  grandTotal: 103840,
  amountInWords: '',
  status: 'DRAFT',
};

test('3.1 SJEM Invoice template does NOT contain "Transport & Site Details"', () => {
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: sampleInvoice, company: sjemCompany })
  );
  assert(!markup.includes('Transport &amp; Site Details'), 'Must not contain Transport & Site Details');
  assert(!markup.includes('Transport & Site Details'), 'Must not contain Transport & Site Details');
});

test('3.2 SJEM Invoice template does NOT contain "PAN: AJAPA1900C" or "PAN:" in header/customer', () => {
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: sampleInvoice, company: sjemCompany })
  );
  assert(!markup.includes('PAN: AJAPA1900C'), 'Must not contain PAN: AJAPA1900C');
  assert(!markup.includes('PAN:'), 'Must not display PAN: label anywhere in invoice');
  assert(!markup.includes('PAN :'), 'Must not display PAN label');
});

test('3.3 SJEM Invoice template does NOT contain "State Code: 37" or "(37)" in Place of Supply', () => {
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: sampleInvoice, company: sjemCompany })
  );
  assert(!markup.includes('State Code: 37'), 'Must not contain State Code: 37');
  assert(!markup.includes('State Code:'), 'Must not contain State Code label');
  assert(!markup.includes('Andhra Pradesh (37)'), 'Must not include state code suffix');
  assert(markup.includes('Andhra Pradesh'), 'Must preserve Place of Supply name');
});

test('3.4 SJEM Invoice template dynamically displays correct Amount in Words for ₹1,03,840.00', () => {
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: sampleInvoice, company: sjemCompany })
  );
  assert(
    markup.includes('One Lakh Three Thousand Eight Hundred Forty Rupees Only'),
    'Must display dynamically calculated amount in words'
  );
});

test('3.5 MNTS Quotation template does NOT contain "Transport & Site Details", PAN or State Code', () => {
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: sampleQuotation, company: mntsCompany })
  );
  assert(!markup.includes('Transport &amp; Site Details'), 'Quotation must not contain Transport & Site Details');
  assert(!markup.includes('PAN:'), 'Quotation must not contain PAN label');
  assert(!markup.includes('State Code:'), 'Quotation must not contain State Code label');
  assert(!markup.includes('Andhra Pradesh (37)'), 'Quotation must not include state code suffix');
});

test('3.6 MNTS Quotation template dynamically displays correct Quoted Amount in Words', () => {
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: sampleQuotation, company: mntsCompany })
  );
  assert(
    markup.includes('One Lakh Three Thousand Eight Hundred Forty Rupees Only'),
    'Quotation must display dynamically calculated amount in words'
  );
});

console.log('\n======================================================================');
console.log(`Test Execution Complete: ${passedTests} PASSED, 0 FAILED (Total: ${totalTests})`);
console.log('======================================================================\n');
