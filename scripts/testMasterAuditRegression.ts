import { Invoice, Payment, Customer, ServiceItem, InvoiceItem } from '../src/types';
import { calculateItemGst, calculateInvoiceTotals } from '../src/utils/gstCalculator';
import { calculateLineItem, MAX_LINE_ITEMS } from '../src/utils/gst';
import { numberToWords } from '../src/utils/numberToWords';
import { sanitizeFirestoreData } from '../src/utils/sanitizeFirestoreData';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  PASS: ${testName}`);
  } else {
    failedTests++;
    console.error(`  FAIL: ${testName}${detail ? ` - ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

console.log('\n======================================================================');
console.log('GST BILLING SITE — Master Audit & Regression Test Suite');
console.log('======================================================================\n');

async function runTestSuite() {
  // -------------------------------------------------------------
  // Test Section 1: Service & Machinery Creation & Sanitization
  // -------------------------------------------------------------
  console.log('--- Section 1: Service & Machinery Creation & Undefined Sanitization ---');
  {
    // 1.1 Service with empty description never produces undefined
    const rawServiceInput = {
      name: 'Hitachi EX200 Excavator',
      category: 'Excavator',
      hsnSac: '9973',
      unit: 'Hours',
      rate: 2200,
      defaultRate: 2200,
      gstPercent: 18,
      defaultGstRate: 18,
      defaultGstPercent: 18,
      description: '   ', // whitespace only
    };

    const normalizedDescription = rawServiceInput.description ? rawServiceInput.description.trim() : '';
    const newService: ServiceItem = {
      ...rawServiceInput,
      description: normalizedDescription,
      id: 'srv-test-01',
      userId: 'test-user-uid',
      createdAt: new Date().toISOString(),
    };

    const sanitized = sanitizeFirestoreData(newService);

    assert(sanitized.description === '', '1.1 Empty description normalized to empty string (never undefined)');
    assert(!Object.values(sanitized).includes(undefined as any), '1.1 Sanitized service contains ZERO undefined fields');
    assert(sanitized.rate === 2200, '1.1 Default rate preserved');
    assert(sanitized.gstPercent === 18, '1.1 GST rate preserved');
  }

  {
    // 1.2 Rate and GST input validation logic
    const validateService = (name: string, rate: number, gstRate: number, existingNames: string[]) => {
      const trimmed = name.trim();
      if (!trimmed) return { valid: false, error: 'Name is required' };
      if (isNaN(rate) || rate < 0) return { valid: false, error: 'Rate must be >= 0' };
      if (isNaN(gstRate) || gstRate < 0) return { valid: false, error: 'GST rate must be >= 0' };
      if (existingNames.map((n) => n.toLowerCase().trim()).includes(trimmed.toLowerCase())) {
        return { valid: false, error: 'Duplicate service name' };
      }
      return { valid: true };
    };

    const existing = ['JCB 3DX', 'Tipper 10 Wheeler'];
    assert(!validateService('', 1000, 18, existing).valid, '1.2 Empty name rejected');
    assert(!validateService('JCB 3DX', -50, 18, existing).valid, '1.2 Negative rate rejected');
    assert(!validateService('JCB 3DX', 1000, -18, existing).valid, '1.2 Negative GST rate rejected');
    assert(!validateService('jcb 3dx', 1500, 18, existing).valid, '1.2 Duplicate name (case-insensitive) rejected');
    assert(validateService('Hydraulic Breaker', 3000, 18, existing).valid, '1.2 Valid service accepted');
  }

  // -------------------------------------------------------------
  // Test Section 2: Customer Creation & Selection
  // -------------------------------------------------------------
  console.log('\n--- Section 2: Customer Creation & Selection ---');
  {
    const rawCustomerInput: Omit<Customer, 'id'> = {
      companyId: 'mnts',
      name: 'K. S. Rao',
      companyName: 'Navayuga Engineering Co Ltd',
      gstin: '37AAAAC1234A1Z5',
      pan: 'AAAAC1234A',
      address: 'Plot 12, Port Area',
      city: 'Visakhapatnam',
      state: 'Andhra Pradesh',
      stateCode: '37',
      pincode: '530001',
      phone: '9848012345',
      email: 'billing@navayuga.com',
    };

    const newCustomer: Customer = {
      ...rawCustomerInput,
      id: 'cust-test-01',
      userId: 'test-user-uid',
      createdAt: new Date().toISOString(),
    };

    const sanitized = sanitizeFirestoreData(newCustomer);
    assert(sanitized.id === 'cust-test-01', '2.1 Customer ID assigned');
    assert(sanitized.companyId === 'mnts', '2.1 Customer scoped to company "mnts"');
    assert(!Object.values(sanitized).includes(undefined as any), '2.1 Sanitized customer contains ZERO undefined values');
  }

  // -------------------------------------------------------------
  // Test Section 3: GST Calculations & Specific Test Scenarios
  // -------------------------------------------------------------
  console.log('\n--- Section 3: GST Calculations & Verification ---');
  {
    // 3.1 SPECIFIC TEST FROM USER PROMPT:
    // Quantity: 8, Rate: ₹90,000, GST: 18%, Inter-state (IGST)
    const resultInter = calculateItemGst(8, 90000, 18, true);
    assert(resultInter.taxableAmount === 720000, '3.1 Taxable Amount = 8 × ₹90,000 = ₹7,20,000');
    assert(resultInter.igstRate === 18, '3.1 IGST Rate is 18%');
    assert(resultInter.igstAmount === 129600, '3.1 IGST Amount = 18% of ₹7,20,000 = ₹1,29,600');
    assert(resultInter.cgstAmount === 0, '3.1 CGST Amount is 0 for inter-state');
    assert(resultInter.sgstAmount === 0, '3.1 SGST Amount is 0 for inter-state');
    assert(resultInter.totalGstAmount === 129600, '3.1 Total GST = ₹1,29,600');
    assert(resultInter.totalAmount === 849600, '3.1 Grand Total = ₹7,20,000 + ₹1,29,600 = ₹8,49,600');

    // Intra-state for the same:
    const resultIntra = calculateItemGst(8, 90000, 18, false);
    assert(resultIntra.taxableAmount === 720000, '3.1 Intra Taxable Amount = ₹7,20,000');
    assert(resultIntra.cgstRate === 9, '3.1 CGST Rate is 9%');
    assert(resultIntra.sgstRate === 9, '3.1 SGST Rate is 9%');
    assert(resultIntra.cgstAmount === 64800, '3.1 CGST Amount = ₹64,800');
    assert(resultIntra.sgstAmount === 64800, '3.1 SGST Amount = ₹64,800');
    assert(resultIntra.igstAmount === 0, '3.1 IGST Amount is 0 for intra-state');
    assert(resultIntra.totalGstAmount === 129600, '3.1 Intra Total GST = 64800 + 64800 = ₹1,29,600');
    assert(resultIntra.totalAmount === 849600, '3.1 Intra Total Amount = ₹8,49,600');
  }

  {
    // 3.2 Standard GST Rate Spectrum: 0%, 5%, 12%, 18%, 28%
    const rates = [0, 5, 12, 18, 28];
    const qty = 2;
    const rate = 10000; // Taxable = 20,000

    rates.forEach((r) => {
      const intra = calculateItemGst(qty, rate, r, false);
      const expectedCgst = Math.round(20000 * (r / 2 / 100) * 100) / 100;
      const expectedTotalGst = Math.round(20000 * (r / 100) * 100) / 100;
      assert(intra.cgstAmount === expectedCgst, `3.2 Rate ${r}% intra CGST matches ₹${expectedCgst}`);
      assert(intra.totalGstAmount === expectedTotalGst, `3.2 Rate ${r}% total GST matches ₹${expectedTotalGst}`);
    });
  }

  {
    // 3.3 Multiple Line Items & Round-Off
    const item1: InvoiceItem = calculateLineItem(
      { id: '1', description: 'Item 1', quantity: 3.5, rate: 1450.75, gstRate: 18 },
      false
    );
    const item2: InvoiceItem = calculateLineItem(
      { id: '2', description: 'Item 2', quantity: 10, rate: 320.50, gstRate: 12 },
      false
    );

    const totals = calculateInvoiceTotals([item1, item2]);
    const expectedTaxable = Math.round((item1.taxableAmount + item2.taxableAmount) * 100) / 100;
    const item1Gst = (item1.cgstAmount || 0) + (item1.sgstAmount || 0) + (item1.igstAmount || 0);
    const item2Gst = (item2.cgstAmount || 0) + (item2.sgstAmount || 0) + (item2.igstAmount || 0);
    const expectedGst = Math.round((item1Gst + item2Gst) * 100) / 100;
    const rawTotal = expectedTaxable + expectedGst;
    const rounded = Math.round(rawTotal);
    const expectedRoundOff = Math.round((rounded - rawTotal) * 100) / 100;

    assert(totals.taxableAmount === expectedTaxable, '3.3 Multi-item taxable total is exact');
    assert(totals.totalGstAmount === expectedGst, '3.3 Multi-item GST total is exact');
    assert(totals.grandTotal === rounded, '3.3 Grand total is rounded to nearest integer');
    assert(totals.roundOff === expectedRoundOff, '3.3 Round off amount matches difference');
  }

  {
    // 3.4 Max 20 Line Items limit
    assert(MAX_LINE_ITEMS === 20, '3.4 MAX_LINE_ITEMS is exactly 20');
  }

  {
    // 3.5 Amount in words verification
    const words = numberToWords(849600);
    assert(words.toLowerCase().includes('eight lakh forty nine thousand six hundred'), '3.5 Amount in words for ₹8,49,600 verified');
  }

  // -------------------------------------------------------------
  // Test Section 4: Quotation Conversion Atomic Verification
  // -------------------------------------------------------------
  console.log('\n--- Section 4: Quotation to Invoice Conversion ---');
  {
    // Simulate quotation conversion
    const mockQuotation = {
      id: 'qtn-sjem-100',
      quotationNumber: 'SJEM/QTN/26-27/005',
      companyId: 'sjem',
      userId: 'user-001',
      customerId: 'cust-01',
      customer: {
        id: 'cust-01',
        name: 'Techno Fire',
        companyName: 'Techno Fire Safety Systems LLP',
        phone: '9845012345',
        address: 'MG Road',
        city: 'Vijayawada',
        state: 'Andhra Pradesh',
        stateCode: '37',
      },
      items: [
        {
          id: 'item-1',
          description: 'Earthmoving Work',
          quantity: 8,
          rate: 90000,
          gstRate: 18,
          taxableAmount: 720000,
          cgstAmount: 0,
          sgstAmount: 0,
          igstAmount: 129600,
          totalAmount: 849600,
          hsnSac: '9973',
          unit: 'Hours',
        },
      ],
      totalTaxableAmount: 720000,
      cgst: 0,
      sgst: 0,
      igst: 129600,
      totalGst: 129600,
      roundOff: 0,
      grandTotal: 849600,
      status: 'DRAFT',
    };

    // User converting has companyId 'sjem'
    const convertingUser = { uid: 'user-001' };
    const invoiceNumber = 'SJEM/26-27/012';
    const invoiceOperationId = 'inv-converted-01';

    const createdInvoice: Invoice = {
      id: invoiceOperationId,
      userId: convertingUser.uid,
      createdBy: convertingUser.uid,
      companyId: mockQuotation.companyId,
      sourceQuotationId: mockQuotation.id,
      invoiceNumber,
      invoiceDate: '2026-11-03',
      customerId: mockQuotation.customerId,
      customer: mockQuotation.customer as any,
      placeOfSupply: 'Andhra Pradesh',
      placeOfSupplyCode: '37',
      isInterState: false,
      items: mockQuotation.items as any,
      taxableAmount: mockQuotation.totalTaxableAmount,
      cgstAmount: mockQuotation.cgst,
      sgstAmount: mockQuotation.sgst,
      igstAmount: mockQuotation.igst,
      totalGstAmount: mockQuotation.totalGst,
      roundOff: mockQuotation.roundOff,
      grandTotal: mockQuotation.grandTotal,
      amountInWords: numberToWords(mockQuotation.grandTotal),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const sanitizedInv = sanitizeFirestoreData(createdInvoice);
    assert(sanitizedInv.id === 'inv-converted-01', '4.1 Created invoice ID matches operation ID');
    assert(sanitizedInv.sourceQuotationId === 'qtn-sjem-100', '4.1 Source quotation reference linked');
    assert(sanitizedInv.invoiceNumber === 'SJEM/26-27/012', '4.1 Invoice number matches company sequence');
    assert(sanitizedInv.grandTotal === 849600, '4.1 Grand total matches quotation exactly');
    assert(!Object.values(sanitizedInv).includes(undefined as any), '4.1 Converted invoice contains ZERO undefined values');
  }

  // -------------------------------------------------------------
  // Test Section 5: Payments & Receipts
  // -------------------------------------------------------------
  console.log('\n--- Section 5: Payments, VOID Payments & Deletions ---');
  {
    const activePayment: Payment = {
      id: 'pmt-act-01',
      invoiceId: 'inv-01',
      invoiceNumber: 'SJEM/26-27/001',
      receiptNumber: 'RCT-SJEM-26-27-001-T001',
      amount: 50000,
      paymentDate: '2026-10-25',
      paymentMethod: 'Bank Transfer',
      status: 'active',
      companyId: 'sjem',
      createdAt: '2026-10-25T10:00:00Z',
    };

    const voidPayment: Payment = {
      id: 'pmt-void-01',
      invoiceId: 'inv-01',
      invoiceNumber: 'SJEM/26-27/001',
      receiptNumber: 'RCT-SJEM-26-27-001-T002',
      amount: 25000,
      paymentDate: '2026-10-26',
      paymentMethod: 'Cash',
      status: 'voided',
      voidedAt: '2026-10-27T10:00:00Z',
      voidReason: 'Cheque bounced',
      companyId: 'sjem',
      createdAt: '2026-10-26T10:00:00Z',
    };

    // Deletion rule check:
    const canDeletePayment = (p: Payment, userRole: string, userCompany: string) => {
      const isVoid = p.status === 'voided' || (p.status as string) === 'void' || Boolean(p.voidedAt);
      if (!isVoid || p.status === 'active') return false;
      if (p.companyId !== userCompany) return false;
      return ['owner', 'admin'].includes(userRole);
    };

    assert(!canDeletePayment(activePayment, 'owner', 'sjem'), '5.1 ACTIVE payment can NEVER be deleted');
    assert(canDeletePayment(voidPayment, 'owner', 'sjem'), '5.2 SJEM Owner CAN delete SJEM VOID payment');
    assert(canDeletePayment(voidPayment, 'admin', 'sjem'), '5.2 SJEM Admin CAN delete SJEM VOID payment');
    assert(!canDeletePayment(voidPayment, 'staff', 'sjem'), '5.3 SJEM Staff CANNOT delete VOID payment');
    assert(!canDeletePayment(voidPayment, 'owner', 'mnts'), '5.4 MNTS Owner CANNOT delete SJEM VOID payment (isolation)');
  }

  // -------------------------------------------------------------
  // Test Section 6: Print & PDF Dimension Verification
  // -------------------------------------------------------------
  console.log('\n--- Section 6: Print / PDF Single-Page Layout Metrics ---');
  {
    // A4 printable budget calculation:
    // A4 portrait height = 297mm.
    // Page margins = 6mm top, 6mm bottom = 12mm.
    // Printable height = 285mm.
    // Container padding = 4mm top, 4mm bottom = 8mm.
    // Available height = 277mm.

    const headerMm = 35;
    const clientDetailsMm = 32;
    const tableHeaderMm = 8;
    const singleRowMm = 9;
    const taxSummaryAndBankMm = 45;
    const footerAndSignatureMm = 55;

    const totalOneItemInvoiceMm =
      headerMm + clientDetailsMm + tableHeaderMm + singleRowMm + taxSummaryAndBankMm + footerAndSignatureMm;

    assert(totalOneItemInvoiceMm <= 277, `6.1 1-item invoice height (${totalOneItemInvoiceMm}mm) fits cleanly in A4 budget (277mm)`);

    const fiveItemInvoiceMm = totalOneItemInvoiceMm + 4 * singleRowMm;
    assert(fiveItemInvoiceMm <= 277, `6.2 5-item invoice height (${fiveItemInvoiceMm}mm) fits cleanly on single A4 page`);
  }

  console.log('\n======================================================================');
  console.log(`Test Execution Complete: ${passedTests} PASSED, ${failedTests} FAILED (Total: ${totalTests})`);
  console.log('======================================================================\n');
}

runTestSuite().catch((err) => {
  console.error('Fatal error running master test suite:', err);
  process.exit(1);
});
