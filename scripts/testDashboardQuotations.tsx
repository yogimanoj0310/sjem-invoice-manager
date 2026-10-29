import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardPage } from '../src/pages/DashboardPage';
import { BillingContext, BillingContextType } from '../src/contexts/BillingContext';
import { Quotation, Invoice, Customer, ServiceItem } from '../src/types';

const mockCustomer: Customer = {
  id: 'cust-1',
  name: 'Manoj Kumar',
  companyName: 'JMR INFRASTRUCTURE',
  address: 'Site 4',
  city: 'Guntur',
  state: 'Andhra Pradesh',
  stateCode: '37',
  phone: '9876543210',
};

const mockInvoices: Invoice[] = [
  {
    id: 'inv-1',
    invoiceNumber: 'SJEM/INV/26-27/001',
    invoiceDate: '2026-10-20',
    customerId: 'cust-1',
    customer: mockCustomer,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    isInterState: false,
    items: [],
    taxableAmount: 50000,
    cgstAmount: 4500,
    sgstAmount: 4500,
    igstAmount: 0,
    totalGstAmount: 9000,
    roundOff: 0,
    grandTotal: 59000,
    amountInWords: 'Fifty Nine Thousand Only',
    status: 'paid',
  },
];

const mockQuotations: Quotation[] = [
  {
    id: 'qtn-old',
    userId: 'user-1',
    createdBy: 'user-1',
    updatedBy: 'user-1',
    quotationNumber: 'SJEM/QTN/26-27/001',
    quotationDate: '2026-10-10',
    validUntil: '2026-11-10',
    customerId: 'cust-1',
    customer: mockCustomer,
    companySnapshot: {} as any,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    items: [],
    subtotal: 10000,
    totalTaxableAmount: 10000,
    cgst: 900,
    sgst: 900,
    igst: 0,
    totalGst: 1800,
    roundOff: 0,
    grandTotal: 11800,
    amountInWords: 'Eleven Thousand Eight Hundred',
    status: 'DRAFT',
    createdAt: '2026-10-10T10:00:00Z',
    updatedAt: '2026-10-10T10:00:00Z',
  },
  {
    id: 'qtn-mid',
    userId: 'user-1',
    createdBy: 'user-1',
    updatedBy: 'user-1',
    quotationNumber: 'SJEM/QTN/26-27/002',
    quotationDate: '2026-10-15',
    validUntil: '2026-11-15',
    customerId: 'cust-1',
    customer: mockCustomer,
    companySnapshot: {} as any,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    items: [],
    subtotal: 20000,
    totalTaxableAmount: 20000,
    cgst: 1800,
    sgst: 1800,
    igst: 0,
    totalGst: 3600,
    roundOff: 0,
    grandTotal: 23600,
    amountInWords: 'Twenty Three Thousand Six Hundred',
    status: 'SENT',
    createdAt: '2026-10-15T10:00:00Z',
    updatedAt: '2026-10-15T10:00:00Z',
  },
  {
    id: 'qtn-newer',
    userId: 'user-1',
    createdBy: 'user-1',
    updatedBy: 'user-1',
    quotationNumber: 'SJEM/QTN/26-27/003',
    quotationDate: '2026-10-22',
    validUntil: '2026-11-22',
    customerId: 'cust-1',
    customer: mockCustomer,
    companySnapshot: {} as any,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    items: [],
    subtotal: 30000,
    totalTaxableAmount: 30000,
    cgst: 2700,
    sgst: 2700,
    igst: 0,
    totalGst: 5400,
    roundOff: 0,
    grandTotal: 35400,
    amountInWords: 'Thirty Five Thousand Four Hundred',
    status: 'ACCEPTED',
    createdAt: '2026-10-22T10:00:00Z',
    updatedAt: '2026-10-22T10:00:00Z',
  },
  {
    id: 'qtn-newest',
    userId: 'user-1',
    createdBy: 'user-1',
    updatedBy: 'user-1',
    quotationNumber: 'SJEM/QTN/26-27/004',
    quotationDate: '2026-10-24',
    validUntil: '2026-11-24',
    customerId: 'cust-1',
    customer: mockCustomer,
    companySnapshot: {} as any,
    placeOfSupply: 'Andhra Pradesh',
    placeOfSupplyCode: '37',
    items: [],
    subtotal: 40000,
    totalTaxableAmount: 40000,
    cgst: 3600,
    sgst: 3600,
    igst: 0,
    totalGst: 7200,
    roundOff: 0,
    grandTotal: 47200,
    amountInWords: 'Forty Seven Thousand Two Hundred',
    status: 'CONVERTED',
    createdAt: '2026-10-24T10:00:00Z',
    updatedAt: '2026-10-24T10:00:00Z',
  },
];

function createMockBilling(overrides: Partial<BillingContextType> = {}): BillingContextType {
  return {
    invoices: mockInvoices,
    quotations: [],
    customers: [mockCustomer],
    services: [],
    companyDetails: {} as any,
    isLoading: false,
    isInvoicesLoading: false,
    isSettingsLoading: false,
    isQuotationsLoading: false,
    quotationsError: null,
    settingsError: null,
    settingsDiagnostic: null,
    addInvoice: async () => '',
    updateInvoice: async () => {},
    deleteInvoice: async () => {},
    addQuotation: async () => '',
    updateQuotation: async () => {},
    deleteQuotation: async () => {},
    convertQuotationToInvoice: async () => ({} as any),
    addCustomer: async () => '',
    updateCustomer: async () => {},
    deleteCustomer: async () => {},
    addService: async () => '',
    updateService: async () => {},
    deleteService: async () => {},
    updateCompanyDetails: async () => ({} as any),
    getCustomerById: () => undefined,
    getInvoiceById: () => undefined,
    getServiceById: () => undefined,
    payments: [],
    isPaymentsLoading: false,
    recordPayment: async () => ({} as any),
    voidPayment: async () => {},
    getPaymentsForInvoice: () => [],
    getInvoicePaymentSummary: () => ({
      totalPaid: 59000,
      outstandingBalance: 0,
      paymentStatus: 'paid',
      isOverdue: false,
      displayStatus: 'paid',
      payments: [],
    }),
    ...overrides,
  };
}

function renderDashboard(contextValue: BillingContextType) {
  return renderToStaticMarkup(
    <BillingContext.Provider value={contextValue}>
      <DashboardPage onNavigate={() => {}} />
    </BillingContext.Provider>
  );
}

function runTests() {
  console.log('Testing DashboardPage Recent Quotations Component...');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, msg: string) {
    if (condition) {
      console.log(`  PASS: ${msg}`);
      passed++;
    } else {
      console.error(`  FAIL: ${msg}`);
      failed++;
    }
  }

  // Test 1: Rendering with multiple quotations (tests sorting and slicing to latest 3)
  {
    const html = renderDashboard(createMockBilling({ quotations: mockQuotations }));

    assert(html.includes('Recent Tax Invoices'), 'Preserves Recent Tax Invoices section');
    assert(html.includes('Recent Quotations'), 'Contains Recent Quotations heading');
    assert(html.includes('Latest machinery rental and earthworks quotations'), 'Contains Recent Quotations subtitle');
    assert(html.includes('View All Quotations'), 'Contains View All Quotations link');
    
    // Columns
    assert(html.includes('Quotation #'), 'Contains Quotation # column');
    assert(html.includes('Date'), 'Contains Date column');
    assert(html.includes('Customer / Company'), 'Contains Customer / Company column');
    assert(html.includes('Status'), 'Contains Status column');
    assert(html.includes('Valid Until'), 'Contains Valid Until column');
    assert(html.includes('Grand Total'), 'Contains Grand Total column');
    assert(html.includes('Action'), 'Contains Action column');

    // Only 3 most recent quotations displayed: 004, 003, 002 (001 should be sliced out)
    assert(html.includes('SJEM/QTN/26-27/004'), 'Includes newest quotation (004)');
    assert(html.includes('SJEM/QTN/26-27/003'), 'Includes 2nd newest quotation (003)');
    assert(html.includes('SJEM/QTN/26-27/002'), 'Includes 3rd newest quotation (002)');
    assert(!html.includes('SJEM/QTN/26-27/001'), 'Excludes 4th quotation (001) due to max 3 limit');

    // Order: 004 appears before 003 which appears before 002
    const idx004 = html.indexOf('SJEM/QTN/26-27/004');
    const idx003 = html.indexOf('SJEM/QTN/26-27/003');
    const idx002 = html.indexOf('SJEM/QTN/26-27/002');
    assert(idx004 < idx003 && idx003 < idx002, 'Quotations are sorted newest first');

    // Customer name and formatted values
    assert(html.includes('JMR INFRASTRUCTURE'), 'Displays customer company name');
    assert(html.includes('47,200'), 'Displays formatted Indian currency (₹47,200)');
    assert(html.includes('Converted'), 'Displays Converted status badge');
    assert(html.includes('Accepted'), 'Displays Accepted status badge');
    assert(html.includes('Sent'), 'Displays Sent status badge');
  }

  // Test 2: Zero quotations (Empty state)
  {
    const html = renderDashboard(createMockBilling({ quotations: [] }));

    assert(html.includes('No quotations created yet.'), 'Shows helpful empty state when no quotations exist');
    assert(html.includes('Create your first quotation'), 'Shows action link to create first quotation in empty state');
    assert(!html.includes('SJEM/QTN'), 'Does not render any quotation rows');
  }

  // Test 3: Loading state
  {
    const html = renderDashboard(createMockBilling({ quotations: [], isQuotationsLoading: true }));

    assert(html.includes('Loading recent quotations...'), 'Displays loading indicator when isQuotationsLoading is true');
    assert(!html.includes('No quotations created yet.'), 'Does not show empty state while loading');
  }

  // Test 4: Error state
  {
    const html = renderDashboard(createMockBilling({ quotations: [], quotationsError: 'Unable to connect to database' }));

    assert(html.includes('Unable to load recent quotations'), 'Displays error state heading when quotationsError is set');
    assert(html.includes('Unable to connect to database'), 'Displays safe error message');
    assert(!html.includes('No quotations created yet.'), 'Does not show empty state during error');
  }

  // Test 5: Verify when a new quotation is added (simulating realtime addition)
  {
    const newQuotation: Quotation = {
      id: 'qtn-brand-new',
      userId: 'user-1',
      createdBy: 'user-1',
      updatedBy: 'user-1',
      quotationNumber: 'SJEM/QTN/26-27/999',
      quotationDate: '2026-10-25',
      validUntil: '2026-11-25',
      customerId: 'cust-1',
      customer: { ...mockCustomer, companyName: 'SHIVA EARTHWORKS' },
      companySnapshot: {} as any,
      placeOfSupply: 'Andhra Pradesh',
      placeOfSupplyCode: '37',
      items: [],
      subtotal: 99000,
      totalTaxableAmount: 99000,
      cgst: 8910,
      sgst: 8910,
      igst: 0,
      totalGst: 17820,
      roundOff: 0,
      grandTotal: 116820,
      amountInWords: 'One Lakh Sixteen Thousand Eight Hundred Twenty',
      status: 'DRAFT',
      createdAt: '2026-10-25T12:00:00Z',
      updatedAt: '2026-10-25T12:00:00Z',
    };
    const updatedQuotations = [newQuotation, ...mockQuotations];
    const html = renderDashboard(createMockBilling({ quotations: updatedQuotations }));

    assert(html.includes('SJEM/QTN/26-27/999'), 'Displays newly added quotation');
    assert(html.includes('SHIVA EARTHWORKS'), 'Displays newly added customer');
    assert(html.includes('1,16,820'), 'Displays newly added grand total in Indian currency format');

    const idxNew = html.indexOf('SJEM/QTN/26-27/999');
    const idx004 = html.indexOf('SJEM/QTN/26-27/004');
    assert(idxNew < idx004, 'Brand new quotation appears at the very top of recent quotations');
  }

  console.log(`\n========================================`);
  console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

runTests();
