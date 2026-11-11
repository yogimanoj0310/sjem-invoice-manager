import assert from 'assert';
import fs from 'fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  calculateContentLoadScore,
  predictPrintDensity,
} from '../src/utils/printDensity';
import { InvoicePreview } from '../src/components/InvoicePreview';
import { QuotationPreview } from '../src/components/QuotationPreview';
import { Invoice, Quotation, CompanyDetails } from '../src/types';
import { numberToWords } from '../src/utils/numberToWords';
import { formatCompanyAddress } from '../src/utils/address';
import { resolveCompanySignature, DEFAULT_SIGNATURES } from '../src/utils/signatures';

console.log('======================================================================');
console.log('GST BILLING SITE — Adaptive A4 Invoice & Quotation Print Engine Tests');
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

const sjemCompany: CompanyDetails = {
  name: 'SAI JYOTHI EARTH MOVERS',
  tagline: 'Specialists in Earth Moving & Heavy Machinery Hiring',
  proprietor: 'Aruna',
  authorizedSignatoryName: 'Aruna',
  signatureUrl: '/assets/signatures/aruna-sign.jpg',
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
  proprietor: 'M. Nagesh',
  authorizedSignatoryName: 'M. Nagesh',
  signatureUrl: '/assets/signatures/nagesh-sign.png',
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
  name: 'K. Venkateswara Rao',
  companyName: 'VR Infrastructure Projects LLP',
  address: 'Plot 88, Industrial Park',
  city: 'Vijayawada',
  state: 'Andhra Pradesh',
  stateCode: '37',
  phone: '9845012345',
  gstin: '37AAACV1234F1Z8',
};

function createMockInvoice(itemCount: number, opts: { longDesc?: boolean; notes?: string; terms?: string } = {}): Invoice {
  const items = Array.from({ length: itemCount }).map((_, i) => ({
    id: `item-${i + 1}`,
    description: opts.longDesc
      ? `Heavy Excavation Service with Tata Hitachi EX200 Machine - Shift ${i + 1} with rock breaking attachments and debris clearing`
      : `Excavator Hire Service Unit ${i + 1}`,
    productDescription: opts.longDesc
      ? `Detailed work record:\n- Site: Metro Corridor Block ${i + 1}\n- Operator: Authorized senior operator\n- Certified working hours log verified`
      : undefined,
    hsnSac: '9973',
    quantity: 10 * (i + 1),
    unit: 'Hours',
    rate: 1500,
    taxableAmount: 15000 * (i + 1),
    gstRate: 18,
    cgstAmount: 1350 * (i + 1),
    sgstAmount: 1350 * (i + 1),
    igstAmount: 0,
    totalAmount: 17700 * (i + 1),
  }));

  const taxableAmount = items.reduce((acc, it) => acc + it.taxableAmount, 0);
  const cgstAmount = items.reduce((acc, it) => acc + it.cgstAmount, 0);
  const sgstAmount = items.reduce((acc, it) => acc + it.sgstAmount, 0);
  const grandTotal = items.reduce((acc, it) => acc + it.totalAmount, 0);

  return {
    id: `inv-mock-${itemCount}`,
    companyId: 'sjem',
    invoiceNumber: `SJEM/26-27/${String(itemCount).padStart(3, '0')}`,
    invoiceDate: '2026-11-04',
    dueDate: '2026-11-20',
    customerId: mockCustomer.id,
    customer: mockCustomer,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    isInterState: false,
    items,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount: 0,
    totalGstAmount: cgstAmount + sgstAmount,
    roundOff: 0,
    grandTotal,
    amountInWords: numberToWords(grandTotal),
    status: 'pending',
    notes: opts.notes,
    terms: opts.terms || 'Payment within 15 days of invoice date. 18% p.a. interest applicable after due date.',
  };
}

function createMockQuotation(itemCount: number, opts: { longDesc?: boolean; notes?: string; terms?: string } = {}): Quotation {
  const inv = createMockInvoice(itemCount, opts);
  return {
    id: `qtn-mock-${itemCount}`,
    companyId: 'mnts',
    quotationNumber: `MNTS/QTN/26-27/${String(itemCount).padStart(3, '0')}`,
    quotationDate: '2026-11-04',
    validUntil: '2026-11-30',
    customerId: mockCustomer.id,
    customer: mockCustomer,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    userId: 'user-01',
    createdBy: 'user-01',
    items: inv.items,
    subtotal: inv.taxableAmount,
    totalTaxableAmount: inv.taxableAmount,
    cgst: inv.cgstAmount,
    sgst: inv.sgstAmount,
    igst: 0,
    totalGst: inv.totalGstAmount,
    roundOff: 0,
    grandTotal: inv.grandTotal,
    amountInWords: inv.amountInWords,
    status: 'DRAFT',
    notes: opts.notes,
    termsAndConditions: opts.terms || 'Quotation valid for 30 days. Subject to machinery availability.',
  };
}

// -------------------------------------------------------------
// Scenario 1: One line item with short description (Spacious Mode)
// -------------------------------------------------------------
console.log('--- Scenario 1: One Line Item (Spacious Mode) ---');

test('1.1 Content load score for 1 item is <= 4.2', () => {
  const inv = createMockInvoice(1);
  const score = calculateContentLoadScore({
    itemCount: 1,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert(score <= 4.2, `Score ${score} must be <= 4.2 for spacious mode`);
});

test('1.2 1-item invoice predicts "spacious" mode', () => {
  const inv = createMockInvoice(1);
  const density = predictPrintDensity({
    itemCount: 1,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert.strictEqual(density, 'spacious');
});

test('1.3 Rendered markup for 1-item SJEM Invoice contains data-density="spacious"', () => {
  const inv = createMockInvoice(1);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  assert(markup.includes('data-density="spacious"'), 'Markup must have data-density="spacious"');
  assert(markup.includes('density-spacious'), 'Markup must have density-spacious class');
});

// -------------------------------------------------------------
// Scenario 2: Two or three line items (Spacious Mode)
// -------------------------------------------------------------
console.log('\n--- Scenario 2: Two to Three Line Items (Spacious Mode) ---');

test('2.1 3-item invoice with standard descriptions predicts "spacious" mode', () => {
  const inv = createMockInvoice(3);
  const density = predictPrintDensity({
    itemCount: 3,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert.strictEqual(density, 'spacious');
});

test('2.2 Rendered markup for 3-item MNTS Quotation has data-density="spacious"', () => {
  const qtn = createMockQuotation(3);
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: qtn, company: mntsCompany, showToolbar: false })
  );
  assert(markup.includes('data-density="spacious"'), 'Quotation must have data-density="spacious"');
});

// -------------------------------------------------------------
// Scenario 3: Five to eight line items (Normal Mode)
// -------------------------------------------------------------
console.log('\n--- Scenario 3: Five to Eight Line Items (Normal Mode) ---');

test('3.1 5-item invoice predicts "normal" mode', () => {
  const inv = createMockInvoice(5);
  const density = predictPrintDensity({
    itemCount: 5,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert.strictEqual(density, 'normal');
});

test('3.2 Rendered markup for 5-item SJEM Invoice has data-density="normal"', () => {
  const inv = createMockInvoice(5);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  assert(markup.includes('data-density="normal"'), 'Markup must have data-density="normal"');
});

test('3.3 6-item quotation predicts "normal" mode', () => {
  const qtn = createMockQuotation(6);
  const density = predictPrintDensity({
    itemCount: 6,
    items: qtn.items,
    notes: qtn.notes,
    terms: qtn.termsAndConditions,
  });
  assert.strictEqual(density, 'normal');
});

// -------------------------------------------------------------
// Scenario 4: Fifteen to twenty line items (Compact Mode / Multi-Page)
// -------------------------------------------------------------
console.log('\n--- Scenario 4: Fifteen to Twenty Line Items (Compact Mode) ---');

test('4.1 15-item invoice predicts "compact" mode', () => {
  const inv = createMockInvoice(15);
  const density = predictPrintDensity({
    itemCount: 15,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert.strictEqual(density, 'compact');
});

test('4.2 20-item invoice predicts "compact" mode', () => {
  const inv = createMockInvoice(20);
  const density = predictPrintDensity({
    itemCount: 20,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert.strictEqual(density, 'compact');
});

test('4.3 Rendered markup for 20-item MNTS Quotation has data-density="compact"', () => {
  const qtn = createMockQuotation(20);
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: qtn, company: mntsCompany, showToolbar: false })
  );
  assert(markup.includes('data-density="compact"'), 'Quotation must have data-density="compact"');
  assert(markup.includes('density-compact'), 'Quotation must have density-compact class');
});

// -------------------------------------------------------------
// Scenario 5: Long product/service descriptions
// -------------------------------------------------------------
console.log('\n--- Scenario 5: Long Product / Service Descriptions ---');

test('5.1 3 items with multi-line detailed descriptions downshifts to "compact" mode', () => {
  const inv = createMockInvoice(3, { longDesc: true });
  const score = calculateContentLoadScore({
    itemCount: 3,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert(score > 8.2, `Score ${score} must reflect extended description volume`);
  const density = predictPrintDensity({
    itemCount: 3,
    items: inv.items,
    notes: inv.notes,
    terms: inv.terms,
  });
  assert.strictEqual(density, 'compact');
});

// -------------------------------------------------------------
// Scenario 6: Large amounts and lengthy Amount in Words
// -------------------------------------------------------------
console.log('\n--- Scenario 6: Large Amounts & Lengthy Amount in Words ---');

test('6.1 Multi-crore amounts display correctly without breaking layout', () => {
  const inv = createMockInvoice(1);
  inv.grandTotal = 25000000.75;
  inv.amountInWords = numberToWords(25000000.75);

  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  assert(
    markup.includes('Two Crore Fifty Lakh Rupees and Seventy Five Paise Only'),
    'Must render full multi-crore currency words'
  );
});

// -------------------------------------------------------------
// Scenario 7: All 4 Company/Document Combinations
// -------------------------------------------------------------
console.log('\n--- Scenario 7: All 4 Document/Company Combinations ---');

test('7.1 SJEM Tax Invoice renders valid adaptive document', () => {
  const inv = createMockInvoice(2);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  assert(markup.includes('TAX INVOICE'));
  assert(markup.includes('SAI JYOTHI EARTH MOVERS'));
  assert(markup.includes('data-density="spacious"'));
});

test('7.2 MNTS Tax Invoice renders valid adaptive document', () => {
  const inv = createMockInvoice(5);
  inv.companyId = 'mnts';
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: mntsCompany, showToolbar: false })
  );
  assert(markup.includes('TAX INVOICE'));
  assert(markup.includes('M N TRADING AND SERVICES'));
  assert(markup.includes('data-density="normal"'));
});

test('7.3 SJEM Quotation renders valid adaptive document', () => {
  const qtn = createMockQuotation(1);
  qtn.companyId = 'sjem';
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: qtn, company: sjemCompany, showToolbar: false })
  );
  assert(markup.includes('QUOTATION'));
  assert(markup.includes('SAI JYOTHI EARTH MOVERS'));
  assert(markup.includes('data-density="spacious"'));
});

test('7.4 MNTS Quotation renders valid adaptive document', () => {
  const qtn = createMockQuotation(16);
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: qtn, company: mntsCompany, showToolbar: false })
  );
  assert(markup.includes('QUOTATION'));
  assert(markup.includes('M N TRADING AND SERVICES'));
  assert(markup.includes('data-density="compact"'));
});

// -------------------------------------------------------------
// Scenario 8: Verification of Field Sanitization & Non-Interference
// -------------------------------------------------------------
console.log('\n--- Scenario 8: Field Sanitization & Non-Interference ---');

test('8.1 Adaptive templates do NOT contain PAN, State Code, or Transport Details', () => {
  const inv = createMockInvoice(3);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  assert(!markup.includes('PAN: AJAPA1900C'));
  assert(!markup.includes('PAN:'));
  assert(!markup.includes('State Code: 37'));
  assert(!markup.includes('State Code:'));
  assert(!markup.includes('Transport &amp; Site Details'));
});

test('8.2 Manual density override is strictly respected', () => {
  const inv = createMockInvoice(1); // Normally spacious
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, {
      invoice: inv,
      company: sjemCompany,
      initialDensity: 'compact',
      showToolbar: false,
    })
  );
  assert(markup.includes('data-density="compact"'), 'Must respect manual "compact" override');
});

// -------------------------------------------------------------
// Scenario 9: Duplicate Company Address Resolution & Formatting
// -------------------------------------------------------------
console.log('\n--- Scenario 9: Duplicate Company Address Resolution ---');

test('9.1 formatCompanyAddress deduplicates repeated city, state, and pincode (Gutturu 515164 case)', () => {
  const companyWithDuplicates = {
    address: 'Near Bus Stand, Main Road, Gutturu, Andhra Pradesh - 515164',
    city: 'Gutturu',
    state: 'Andhra Pradesh',
    pincode: '515164',
  };
  const formatted = formatCompanyAddress(companyWithDuplicates);
  
  // Count occurrences of key tokens
  const gutturuMatches = (formatted.match(/Gutturu/gi) || []).length;
  const apMatches = (formatted.match(/Andhra Pradesh/gi) || []).length;
  const pinMatches = (formatted.match(/515164/gi) || []).length;

  assert.strictEqual(gutturuMatches, 1, `Gutturu must appear exactly once, got ${gutturuMatches}: "${formatted}"`);
  assert.strictEqual(apMatches, 1, `Andhra Pradesh must appear exactly once, got ${apMatches}: "${formatted}"`);
  assert.strictEqual(pinMatches, 1, `515164 must appear exactly once, got ${pinMatches}: "${formatted}"`);
  assert.strictEqual(formatted, 'Near Bus Stand, Main Road, Gutturu, Andhra Pradesh - 515164');
});

test('9.2 formatCompanyAddress cleanly joins separate components without duplicates', () => {
  const cleanCompany = {
    address: 'Plot No. 45, Auto Nagar',
    city: 'Vijayawada',
    state: 'Andhra Pradesh',
    pincode: '520007',
  };
  const formatted = formatCompanyAddress(cleanCompany);
  assert.strictEqual(formatted, 'Plot No. 45, Auto Nagar, Vijayawada, Andhra Pradesh - 520007');
});

test('9.3 formatCompanyAddress handles embedded PIN without explicit pincode field', () => {
  const embeddedOnly = {
    address: 'Door No. 12-3, Market Road, Gutturu 515164',
    city: 'Gutturu',
    state: 'Andhra Pradesh',
  };
  const formatted = formatCompanyAddress(embeddedOnly);
  const gutturuMatches = (formatted.match(/Gutturu/gi) || []).length;
  const pinMatches = (formatted.match(/515164/gi) || []).length;
  assert.strictEqual(gutturuMatches, 1);
  assert.strictEqual(pinMatches, 1);
  assert.strictEqual(formatted, 'Door No. 12-3, Market Road, Gutturu, Andhra Pradesh - 515164');
});

test('9.4 InvoicePreview and QuotationPreview render deduplicated address without repetitions in HTML', () => {
  const gutturuCompany: CompanyDetails = {
    ...sjemCompany,
    address: 'Near Old Checkpost, Gutturu, Andhra Pradesh - 515164',
    city: 'Gutturu',
    state: 'Andhra Pradesh',
    pincode: '515164',
  };

  const inv = createMockInvoice(2);
  const invMarkup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: gutturuCompany, showToolbar: false })
  );
  
  const invGutturuCount = (invMarkup.match(/Gutturu/gi) || []).length;
  // Notice: In the company header, Gutturu should only appear once (plus customer address is separate)
  assert.strictEqual(invGutturuCount, 1, `Invoice should only render Gutturu once for company, got ${invGutturuCount}`);
  assert(!invMarkup.includes('Gutturu, Andhra Pradesh - 515164, Gutturu'));

  const quot: Quotation = {
    ...inv,
    quotationNumber: 'QT-2026-001',
    validUntil: '2026-03-31',
  };
  const quotMarkup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: quot, company: gutturuCompany, showToolbar: false })
  );
  const quotGutturuCount = (quotMarkup.match(/Gutturu/gi) || []).length;
  assert.strictEqual(quotGutturuCount, 1, `Quotation should only render Gutturu once for company, got ${quotGutturuCount}`);
  assert(!quotMarkup.includes('Gutturu, Andhra Pradesh - 515164, Gutturu'));
});

// -------------------------------------------------------------
// Scenario 10: Restored Document Footer Text Verification
// -------------------------------------------------------------
console.log('\n--- Scenario 10: Restored Document Footer Text Verification ---');

test('10.1 SJEM Tax Invoice (1 item - Spacious) displays both footer lines exactly once', () => {
  const inv = createMockInvoice(1);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  const genBillCount = (markup.match(/THIS IS A COMPUTER GENERATED BILL/g) || []).length;
  const thankYouCount = (markup.match(/THANK YOU FOR YOUR BUSINESS!/g) || []).length;

  assert.strictEqual(genBillCount, 1, `Expected "THIS IS A COMPUTER GENERATED BILL" exactly once, got ${genBillCount}`);
  assert.strictEqual(thankYouCount, 1, `Expected "THANK YOU FOR YOUR BUSINESS!" exactly once, got ${thankYouCount}`);
  assert(markup.includes('invoice-footer-container'), 'Must contain invoice-footer-container class');
  assert(markup.includes('data-density="spacious"'), 'Must maintain spacious density');
});

test('10.2 SJEM Tax Invoice (20 items - Compact) displays both footer lines without duplicate text', () => {
  const inv = createMockInvoice(20);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemCompany, showToolbar: false })
  );
  const genBillCount = (markup.match(/THIS IS A COMPUTER GENERATED BILL/g) || []).length;
  const thankYouCount = (markup.match(/THANK YOU FOR YOUR BUSINESS!/g) || []).length;

  assert.strictEqual(genBillCount, 1);
  assert.strictEqual(thankYouCount, 1);
  assert(markup.includes('data-density="compact"'));
});

test('10.3 MNTS Tax Invoice (5 items - Normal) displays both footer lines with brand accent', () => {
  const inv = createMockInvoice(5);
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: mntsCompany, showToolbar: false })
  );
  assert(markup.includes('THIS IS A COMPUTER GENERATED BILL'));
  assert(markup.includes('THANK YOU FOR YOUR BUSINESS!'));
  assert(markup.includes('text-orange-600'), 'Must use brand orange accent on thank you text');
});

test('10.4 SJEM Quotation (1 item - Spacious) displays both footer lines exactly once', () => {
  const quot: Quotation = {
    ...createMockInvoice(1),
    quotationNumber: 'QT-SJEM-2026-001',
    validUntil: '2026-04-15',
  };
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: quot, company: sjemCompany, showToolbar: false })
  );
  const genBillCount = (markup.match(/THIS IS A COMPUTER GENERATED BILL/g) || []).length;
  const thankYouCount = (markup.match(/THANK YOU FOR YOUR BUSINESS!/g) || []).length;

  assert.strictEqual(genBillCount, 1);
  assert.strictEqual(thankYouCount, 1);
  assert(markup.includes('quotation-footer-container'));
});

test('10.5 MNTS Quotation (15 items - Compact) displays both footer lines cleanly', () => {
  const quot: Quotation = {
    ...createMockInvoice(15),
    quotationNumber: 'QT-MNTS-2026-002',
    validUntil: '2026-04-15',
  };
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: quot, company: mntsCompany, showToolbar: false })
  );
  const genBillCount = (markup.match(/THIS IS A COMPUTER GENERATED BILL/g) || []).length;
  const thankYouCount = (markup.match(/THANK YOU FOR YOUR BUSINESS!/g) || []).length;

  assert.strictEqual(genBillCount, 1);
  assert.strictEqual(thankYouCount, 1);
  assert(markup.includes('data-density="compact"'));
});

// -------------------------------------------------------------
// Scenario 11: Authorized Signatures Integration & Company Isolation
// -------------------------------------------------------------
console.log('\n--- Scenario 11: Authorized Signatures Integration & Isolation ---');

test('11.1 SJEM Tax Invoice displays Aruna\'s signature (aruna-sign-cropped.png) and signatory name', () => {
  const sjemProfile: CompanyDetails = {
    ...sjemCompany,
    proprietor: 'Aruna',
    authorizedSignatoryName: 'Aruna',
    signatureUrl: '/assets/signatures/aruna-sign-cropped.png',
  };
  const inv = createMockInvoice(2);
  inv.companyId = 'sjem';
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemProfile, showToolbar: false })
  );
  assert(markup.includes('aruna-sign-cropped.png'), 'SJEM invoice must include aruna-sign-cropped.png');
  assert(markup.includes('Aruna'), 'SJEM invoice must display Aruna as authorized signatory');
  assert(!markup.includes('nagesh-sign'), 'SJEM invoice must NOT include Nagesh signature');
});

test('11.2 SJEM Quotation displays Aruna\'s signature (aruna-sign-cropped.png)', () => {
  const sjemProfile: CompanyDetails = {
    ...sjemCompany,
    proprietor: 'Aruna',
    authorizedSignatoryName: 'Aruna',
    signatureUrl: '/assets/signatures/aruna-sign-cropped.png',
  };
  const quot: Quotation = {
    ...createMockInvoice(1),
    companyId: 'sjem',
    quotationNumber: 'QT-SJEM-2026-001',
    validUntil: '2026-04-15',
  };
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: quot, company: sjemProfile, showToolbar: false })
  );
  assert(markup.includes('aruna-sign-cropped.png'));
  assert(markup.includes('Aruna'));
  assert(!markup.includes('nagesh-sign'));
});

test('11.3 MNTS Tax Invoice displays M. Nagesh\'s signature (nagesh-sign-cropped.png)', () => {
  const mntsProfile: CompanyDetails = {
    ...mntsCompany,
    proprietor: 'M. Nagesh',
    authorizedSignatoryName: 'M. Nagesh',
    signatureUrl: '/assets/signatures/nagesh-sign-cropped.png',
  };
  const inv = createMockInvoice(3);
  inv.companyId = 'mnts';
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: mntsProfile, showToolbar: false })
  );
  assert(markup.includes('nagesh-sign-cropped.png'), 'MNTS invoice must include nagesh-sign-cropped.png');
  assert(markup.includes('M. Nagesh'), 'MNTS invoice must display M. Nagesh as authorized signatory');
  assert(!markup.includes('aruna-sign'), 'MNTS invoice must NOT include Aruna signature');
});

test('11.4 MNTS Quotation displays M. Nagesh\'s signature (nagesh-sign-cropped.png)', () => {
  const mntsProfile: CompanyDetails = {
    ...mntsCompany,
    proprietor: 'M. Nagesh',
    authorizedSignatoryName: 'M. Nagesh',
    signatureUrl: '/assets/signatures/nagesh-sign-cropped.png',
  };
  const quot: Quotation = {
    ...createMockInvoice(4),
    companyId: 'mnts',
    quotationNumber: 'QT-MNTS-2026-003',
    validUntil: '2026-04-15',
  };
  const markup = renderToStaticMarkup(
    React.createElement(QuotationPreview, { quotation: quot, company: mntsProfile, showToolbar: false })
  );
  assert(markup.includes('nagesh-sign-cropped.png'));
  assert(markup.includes('M. Nagesh'));
  assert(!markup.includes('aruna-sign'));
});

test('11.5 Company isolation strictly prevents cross-company signature leaks', () => {
  // Even if an MNTS document attempts to pass aruna-sign, isolation guard protects it
  const corruptedMnts: CompanyDetails = {
    ...mntsCompany,
    signatureUrl: '/assets/signatures/aruna-sign-cropped.png', // Invalid attempt
  };
  const resolved = resolveCompanySignature(corruptedMnts, 'mnts');
  assert.strictEqual(resolved.companyId, 'mnts');
  assert.strictEqual(resolved.signatureUrl, '/assets/signatures/nagesh-sign-cropped.png', 'Must enforce MNTS nagesh-sign-cropped.png');
  assert.strictEqual(resolved.signatoryName, 'M. Nagesh');

  // And for SJEM with corrupted signature
  const corruptedSjem: CompanyDetails = {
    ...sjemCompany,
    signatureUrl: '/assets/signatures/nagesh-sign-cropped.png', // Invalid attempt
  };
  const resolvedSjem = resolveCompanySignature(corruptedSjem, 'sjem');
  assert.strictEqual(resolvedSjem.companyId, 'sjem');
  assert.strictEqual(resolvedSjem.signatureUrl, '/assets/signatures/aruna-sign-cropped.png', 'Must enforce SJEM aruna-sign-cropped.png');
});

test('11.6 Removing signature renders clean blank signature area without crashing', () => {
  const sjemWithoutSign: CompanyDetails = {
    ...sjemCompany,
    proprietor: 'Aruna',
    signatureUrl: '', // Explicitly removed
    signatureEnabled: false,
  };
  const inv = createMockInvoice(1);
  inv.companyId = 'sjem';
  const markup = renderToStaticMarkup(
    React.createElement(InvoicePreview, { invoice: inv, company: sjemWithoutSign, showToolbar: false })
  );
  assert(!markup.includes('aruna-sign'));
  assert(!markup.includes('nagesh-sign'));
  assert(markup.includes('adaptive-signature-space'), 'Must render adaptive-signature-space for manual signature');
  assert(markup.includes('Authorized Signatory'));
});

test('11.7 Custom uploaded signature for one company does not alter the other', () => {
  const customSign = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const customMnts: CompanyDetails = {
    ...mntsCompany,
    signatureUrl: customSign,
  };
  const resolvedMnts = resolveCompanySignature(customMnts, 'mnts');
  assert.strictEqual(resolvedMnts.signatureUrl, customSign);

  // SJEM remains completely independent with default
  const resolvedSjem = resolveCompanySignature(sjemCompany, 'sjem');
  assert.strictEqual(resolvedSjem.signatureUrl, '/assets/signatures/aruna-sign-cropped.png');
});

test('11.8 Optimized cropped signatures exist and backups are preserved', () => {
  assert(fs.existsSync('public/assets/signatures/nagesh-sign-cropped.png'), 'Cropped Nagesh signature must exist');
  assert(fs.existsSync('public/assets/signatures/aruna-sign-cropped.png'), 'Cropped Aruna signature must exist');
  assert(fs.existsSync('public/assets/signatures/nagesh-sign.png'), 'Original Nagesh backup must be preserved');
  assert(fs.existsSync('public/assets/signatures/aruna-sign.jpg'), 'Original Aruna backup must be preserved');
});

console.log('\n======================================================================');
console.log(`Test Execution Complete: ${passedTests} PASSED, 0 FAILED (Total: ${totalTests})`);
console.log('======================================================================\n');

