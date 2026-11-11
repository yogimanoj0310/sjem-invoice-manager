import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';

const PROJECT_ID = 'sjem-a7c5f';
const NAMED_DB = 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa';

let currentToken = null;

async function getAccessToken(forceRefresh = false) {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(configPath)) {
    throw new Error(`Firebase credentials not found at ${configPath}`);
  }
  let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const expiresAt = config?.tokens?.expires_at;
  if (forceRefresh || !expiresAt || expiresAt <= Date.now() + 60000) {
    try {
      execSync('npx firebase-tools projects:list', { stdio: 'ignore' });
      config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      // Continue and try existing token
    }
  }
  const token = config?.tokens?.access_token;
  if (!token) throw new Error('No access_token found in firebase-tools config');
  currentToken = token;
  return token;
}

async function executeTestRequest(token, rulesContent, testCase) {
  const testSuite = {
    testCases: [
      {
        expectation: testCase.expectation,
        request: testCase.request,
        ...(testCase.resource ? { resource: testCase.resource } : {}),
        ...(testCase.functionMocks ? { functionMocks: testCase.functionMocks } : {})
      }
    ]
  };

  const payload = JSON.stringify({
    source: { files: [{ name: 'firestore.rules', content: rulesContent }] },
    testSuite
  });

  return new Promise((resolve, reject) => {
    const req = https.request(`https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}:test`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error(`Failed to parse response: ${body}`));
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function runTestCase(rulesContent, testCase, retryCount = 2) {
  if (!currentToken) {
    await getAccessToken();
  }
  try {
    const res = await executeTestRequest(currentToken, rulesContent, testCase);
    if (res.error?.code === 401 && retryCount > 0) {
      await getAccessToken(true);
      return runTestCase(rulesContent, testCase, retryCount - 1);
    }
    return res;
  } catch (err) {
    if ((err.code === 'ECONNRESET' || err.message?.includes('ECONNRESET')) && retryCount > 0) {
      await new Promise(r => setTimeout(r, 1000));
      return runTestCase(rulesContent, testCase, retryCount - 1);
    }
    throw err;
  }
}

// Helpers to construct realistic test payloads
function makeInvoiceData(overrides = {}) {
  return {
    id: 'inv-test-01',
    companyId: 'sjem',
    invoiceNumber: 'SJEM/26-27/001',
    invoiceDate: '2026-10-24',
    customerId: 'cust-1',
    taxableAmount: 10000,
    cgstAmount: 900,
    sgstAmount: 900,
    igstAmount: 0,
    totalGstAmount: 1800,
    roundOff: 0,
    grandTotal: 11800,
    amountInWords: 'Eleven Thousand Eight Hundred Only',
    status: 'pending',
    createdAt: '2026-10-24 10:00:00 UTC',
    userId: 'user_sjem_owner',
    createdBy: 'user_sjem_owner',
    companySnapshot: {
      name: 'SAI JYOTHI EARTH MOVERS',
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      phone: '+919845012345',
      bankName: 'State Bank of India',
      accountNumber: '34567890123',
      ifscCode: 'SBIN0004567'
    },
    items: [
      {
        id: 'item-1',
        description: 'Excavation Work',
        quantity: 5,
        rate: 2000,
        totalAmount: 10000
      }
    ],
    ...overrides
  };
}

function makeQuotationData(overrides = {}) {
  return {
    id: 'qtn-test-01',
    companyId: 'sjem',
    userId: 'user_sjem_owner',
    createdBy: 'user_sjem_owner',
    updatedBy: 'user_sjem_owner',
    quotationNumber: 'SJEM/QTN/26-27/001',
    quotationDate: '2026-10-24',
    validUntil: '2026-11-23',
    customerId: 'cust-1',
    customer: {
      id: 'cust-1',
      name: 'ABC Infra Projects',
      address: 'Plot 10, Industrial Estate',
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      phone: '+919876543210'
    },
    companySnapshot: {
      name: 'SAI JYOTHI EARTH MOVERS',
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      phone: '+919845012345',
      bankName: 'State Bank of India',
      accountNumber: '34567890123',
      ifscCode: 'SBIN0004567'
    },
    placeOfSupply: 'Karnataka',
    placeOfSupplyCode: '29',
    subtotal: 10000,
    totalTaxableAmount: 10000,
    cgst: 900,
    sgst: 900,
    igst: 0,
    totalGst: 1800,
    roundOff: 0,
    grandTotal: 11800,
    amountInWords: 'Eleven Thousand Eight Hundred Only',
    status: 'DRAFT',
    createdAt: '2026-10-24 10:00:00 UTC',
    updatedAt: '2026-10-24 10:00:00 UTC',
    items: [
      {
        id: 'item-1',
        description: 'Heavy Excavator Rental',
        quantity: 5,
        rate: 2000,
        totalAmount: 10000
      }
    ],
    ...overrides
  };
}

// Helper to construct realistic payment payload
function makePaymentData(overrides = {}) {
  return {
    id: 'pmt-test-01',
    companyId: 'sjem',
    invoiceId: 'inv-test-01',
    invoiceNumber: 'SJEM/26-27/001',
    amount: 5000,
    paymentDate: '2026-10-28',
    paymentMethod: 'Bank Transfer',
    status: 'active',
    createdBy: 'user_sjem_owner',
    createdAt: '2026-10-28 10:00:00 UTC',
    ...overrides
  };
}

// Helper to construct realistic company details payload
function makeCompanyData(companyId, ownerUid, overrides = {}) {
  return {
    id: companyId,
    ownerUid,
    name: companyId === 'mnts' ? 'M N TRADING AND SERVICES' : 'SAI JYOTHI EARTH MOVERS',
    shortName: companyId === 'mnts' ? 'MNTS' : 'SJEM',
    gstin: companyId === 'mnts' ? '37ABCDE1234F1Z5' : '37AJAPA1900C1Z8',
    pan: companyId === 'mnts' ? 'ABCDE1234F' : 'AJAPA1900C',
    phone: '+919440273388',
    address: 'Main Road, Pileru',
    city: 'Pileru',
    state: 'Andhra Pradesh',
    stateCode: '37',
    bankName: companyId === 'mnts' ? 'HDFC Bank' : 'State Bank of India',
    accountNumber: companyId === 'mnts' ? '50200012345678' : '30891234567',
    ifscCode: companyId === 'mnts' ? 'HDFC0001234' : 'SBIN0001234',
    invoicePrefix: companyId.toUpperCase(),
    quotationPrefix: companyId.toUpperCase(),
    defaultGstRate: 18,
    ...overrides
  };
}

// Helper to build membership mocks for a user and company
function mockMembership(companyId, userId, role = 'owner', status = 'active') {
  return [
    {
      function: 'exists',
      args: [{ exact_value: `/databases/${NAMED_DB}/documents/companyMemberships/${companyId}_${userId}` }],
      result: { value: status !== 'none' }
    },
    {
      function: 'get',
      args: [{ exact_value: `/databases/${NAMED_DB}/documents/companyMemberships/${companyId}_${userId}` }],
      result: {
        value: {
          data: {
            id: `${companyId}_${userId}`,
            companyId,
            userId,
            role,
            status
          }
        }
      }
    }
  ];
}

// Helper to build membership mocks for both companies
function mockBothMemberships(userId, sjemStatus = 'none', mntsStatus = 'none', role = 'owner') {
  const mocks = [];
  mocks.push({
    function: 'exists',
    args: [{ exact_value: `/databases/${NAMED_DB}/documents/companyMemberships/sjem_${userId}` }],
    result: { value: sjemStatus !== 'none' }
  });
  if (sjemStatus !== 'none') {
    mocks.push({
      function: 'get',
      args: [{ exact_value: `/databases/${NAMED_DB}/documents/companyMemberships/sjem_${userId}` }],
      result: {
        value: {
          data: {
            id: `sjem_${userId}`,
            companyId: 'sjem',
            userId,
            role,
            status: sjemStatus
          }
        }
      }
    });
  }
  mocks.push({
    function: 'exists',
    args: [{ exact_value: `/databases/${NAMED_DB}/documents/companyMemberships/mnts_${userId}` }],
    result: { value: mntsStatus !== 'none' }
  });
  if (mntsStatus !== 'none') {
    mocks.push({
      function: 'get',
      args: [{ exact_value: `/databases/${NAMED_DB}/documents/companyMemberships/mnts_${userId}` }],
      result: {
        value: {
          data: {
            id: `mnts_${userId}`,
            companyId: 'mnts',
            userId,
            role,
            status: mntsStatus
          }
        }
      }
    });
  }
  return mocks;
}

async function main() {
  const rulesPath = path.resolve('firestore.rules');
  const rulesContent = fs.readFileSync(rulesPath, 'utf8');
  const token = await getAccessToken();

  console.log(`Running Multi-Company Firestore Security Rules Unit Tests`);
  console.log(`Project: "${PROJECT_ID}" | Named DB: "${NAMED_DB}"\n`);

  const testCases = [
    // -------------------------------------------------------------
    // 1. Invoices Multi-Company CRUD & Cross-Company Isolation
    // -------------------------------------------------------------
    {
      name: '[SJEM Invoice Create] Active SJEM member can create SJEM invoice',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-01`,
        resource: { data: makeInvoiceData({ companyId: 'sjem', userId: 'user_sjem_owner', createdBy: 'user_sjem_owner' }) }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[MNTS Invoice Create] Active MNTS member can create MNTS invoice',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-02`,
        resource: {
          data: makeInvoiceData({
            id: 'inv-test-02',
            companyId: 'mnts',
            invoiceNumber: 'MNTS/26-27/001',
            userId: 'user_mnts_owner',
            createdBy: 'user_mnts_owner'
          })
        }
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Cross-Company Invoice Create] SJEM-only member CANNOT create MNTS invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-03`,
        resource: {
          data: makeInvoiceData({
            id: 'inv-test-03',
            companyId: 'mnts',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner'
          })
        }
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Cross-Company Invoice Read] SJEM member CANNOT read MNTS invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-mnts`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-test-mnts', companyId: 'mnts', userId: 'user_mnts_owner' })
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Cross-Company Invoice Read] MNTS member CANNOT read SJEM invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-sjem`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-test-sjem', companyId: 'sjem', userId: 'user_sjem_owner' })
      },
      functionMocks: mockMembership('sjem', 'user_mnts_owner', 'none', 'none')
    },

    // -------------------------------------------------------------
    // 2. Quotations Multi-Company CRUD & Cross-Company Isolation
    // -------------------------------------------------------------
    {
      name: '[SJEM Quotation Create] Active SJEM member can create SJEM quotation',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-01`,
        resource: { data: makeQuotationData({ companyId: 'sjem', userId: 'user_sjem_owner' }) }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[MNTS Quotation Create] Active MNTS member can create MNTS quotation',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-02`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-test-02',
            companyId: 'mnts',
            quotationNumber: 'MNTS/QTN/26-27/001',
            userId: 'user_mnts_owner',
            createdBy: 'user_mnts_owner',
            updatedBy: 'user_mnts_owner'
          })
        }
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Cross-Company Quotation Create] SJEM-only member CANNOT create MNTS quotation',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-03`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-test-03',
            companyId: 'mnts',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner',
            updatedBy: 'user_sjem_owner'
          })
        }
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Cross-Company Quotation Read] SJEM member CANNOT read MNTS quotation',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-mnts`
      },
      resource: {
        data: makeQuotationData({ id: 'qtn-test-mnts', companyId: 'mnts', userId: 'user_mnts_owner' })
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },

    // -------------------------------------------------------------
    // 3. Immutability Protections (Forged IDs, Company, Snapshot)
    // -------------------------------------------------------------
    {
      name: '[Invoice Immutability] Forged companyId modification on update is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-01`,
        resource: {
          data: makeInvoiceData({ companyId: 'mnts' }) // Attempting to change companyId
        }
      },
      resource: {
        data: makeInvoiceData({ companyId: 'sjem' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Invoice Immutability] Forged companySnapshot modification on update is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-01`,
        resource: {
          data: makeInvoiceData({
            companySnapshot: {
              name: 'FORGED COMPANY NAME',
              city: 'Fake City',
              state: 'Karnataka',
              stateCode: '29',
              phone: '1111111111',
              bankName: 'Fake Bank',
              accountNumber: '999999999',
              ifscCode: 'FAKE0001'
            }
          })
        }
      },
      resource: {
        data: makeInvoiceData()
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Quotation Immutability] Forged companyId modification on update is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-01`,
        resource: {
          data: makeQuotationData({ companyId: 'mnts' })
        }
      },
      resource: {
        data: makeQuotationData({ companyId: 'sjem' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Quotation Immutability] Forged companySnapshot modification on update is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-01`,
        resource: {
          data: makeQuotationData({
            companySnapshot: {
              name: 'FORGED QUOTATION COMPANY',
              city: 'Fake City',
              state: 'Karnataka',
              stateCode: '29',
              phone: '1111111111',
              bankName: 'Fake Bank',
              accountNumber: '999999999',
              ifscCode: 'FAKE0001'
            }
          })
        }
      },
      resource: {
        data: makeQuotationData()
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },

    // -------------------------------------------------------------
    // 4. Anti-Self-Escalation & Membership Security
    // -------------------------------------------------------------
    {
      name: '[Self-Escalation] User cannot grant themselves company membership',
      expectation: 'DENY',
      request: {
        auth: { uid: 'rogue_user' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/companyMemberships/sjem_rogue_user`,
        resource: {
          data: {
            id: 'sjem_rogue_user',
            companyId: 'sjem',
            userId: 'rogue_user',
            role: 'owner',
            status: 'active'
          }
        }
      },
      functionMocks: mockMembership('sjem', 'rogue_user', 'none', 'none')
    },
    {
      name: '[Self-Escalation] User cannot modify their own role in companyMemberships',
      expectation: 'DENY',
      request: {
        auth: { uid: 'staff_user' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companyMemberships/sjem_staff_user`,
        resource: {
          data: {
            id: 'sjem_staff_user',
            companyId: 'sjem',
            userId: 'staff_user',
            role: 'owner', // Attempt to escalate from staff to owner
            status: 'active'
          }
        }
      },
      resource: {
        data: {
          id: 'sjem_staff_user',
          companyId: 'sjem',
          userId: 'staff_user',
          role: 'staff',
          status: 'active'
        }
      },
      functionMocks: mockMembership('sjem', 'staff_user', 'staff', 'active')
    },
    {
      name: '[Owner Add Member] Company owner CAN add membership for another user',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/companyMemberships/sjem_new_staff`,
        resource: {
          data: {
            id: 'sjem_new_staff',
            companyId: 'sjem',
            userId: 'new_staff',
            role: 'staff',
            status: 'active'
          }
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Non-Owner Add Member] Non-owner staff CANNOT add new membership',
      expectation: 'DENY',
      request: {
        auth: { uid: 'staff_user' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/companyMemberships/sjem_another_user`,
        resource: {
          data: {
            id: 'sjem_another_user',
            companyId: 'sjem',
            userId: 'another_user',
            role: 'staff',
            status: 'active'
          }
        }
      },
      functionMocks: mockMembership('sjem', 'staff_user', 'staff', 'active')
    },

    // -------------------------------------------------------------
    // 5. Legacy Record Safety (without companyId)
    // -------------------------------------------------------------
    {
      name: '[Legacy Invoice Read] Active SJEM member CAN read legacy invoice without companyId',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-legacy-01`
      },
      resource: {
        data: {
          id: 'inv-legacy-01',
          invoiceNumber: 'SJEM/26-27/004',
          userId: 'some_other_creator',
          // Omitted companyId
          grandTotal: 5000
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Legacy Invoice Read] Document creator CAN read their legacy invoice',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'creator_uid' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-legacy-02`
      },
      resource: {
        data: {
          id: 'inv-legacy-02',
          invoiceNumber: 'SJEM/26-27/005',
          userId: 'creator_uid',
          // Omitted companyId
          grandTotal: 8000
        }
      },
      functionMocks: mockMembership('sjem', 'creator_uid', 'none', 'none')
    },
    {
      name: '[Legacy Invoice Read] MNTS-only user CANNOT read legacy SJEM invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-legacy-03`
      },
      resource: {
        data: {
          id: 'inv-legacy-03',
          invoiceNumber: 'SJEM/26-27/006',
          userId: 'user_sjem_owner',
          // Omitted companyId
          grandTotal: 12000
        }
      },
      functionMocks: mockMembership('sjem', 'user_mnts_owner', 'none', 'none')
    },
    {
      name: '[Legacy Invoice Update] Legacy invoice CANNOT be reassigned to MNTS',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-legacy-04`,
        resource: {
          data: makeInvoiceData({
            id: 'inv-legacy-04',
            companyId: 'mnts', // Forged transfer to MNTS
            createdAt: '2026-10-24 10:00:00 UTC'
          })
        }
      },
      resource: {
        data: makeInvoiceData({
          id: 'inv-legacy-04',
          companyId: null, // Legacy doc without companyId
          createdAt: '2026-10-24 10:00:00 UTC'
        })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Legacy Invoice Update] Legacy invoice CAN be safely backfilled with companyId: sjem',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-legacy-05`,
        resource: {
          data: makeInvoiceData({
            id: 'inv-legacy-05',
            companyId: 'sjem', // Legitimate backfill to SJEM
            createdAt: '2026-10-24 10:00:00 UTC'
          })
        }
      },
      resource: {
        data: makeInvoiceData({
          id: 'inv-legacy-05',
          companyId: null, // Legacy doc
          createdAt: '2026-10-24 10:00:00 UTC'
        })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },

    // -------------------------------------------------------------
    // 6. Shared Collections (Customers & Services Hardened Access)
    // -------------------------------------------------------------
    {
      name: '[Shared Customers Read] Active SJEM owner CAN read shared customers',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Shared Customers Create] Active SJEM owner CAN create shared customer',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/customers/cust-02`,
        resource: {
          data: { id: 'cust-02', name: 'New Infrastructure Corp' }
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Shared Customers Update] Active SJEM owner CAN update shared customer',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`,
        resource: {
          data: { id: 'cust-01', name: 'Updated Customer Name' }
        }
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Shared Customers Delete] Active SJEM owner CAN delete shared customer',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Shared Services Read] Active SJEM owner CAN read shared services',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/services/serv-01`
      },
      resource: {
        data: { id: 'serv-01', name: 'JCB Earthmoving', rate: 1800 }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Shared Services Create] Active SJEM owner CAN create shared services',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/services/serv-02`,
        resource: {
          data: { id: 'serv-02', name: 'Tipper Lorry Transport', rate: 2500 }
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Shared Customers MNTS Member Read] Active MNTS member CAN read shared customers',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockBothMemberships('user_mnts_owner', 'none', 'active')
    },
    {
      name: '[Shared Customers Read Unrelated Denied] Unrelated authenticated user without membership CANNOT read customers',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_unrelated' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockBothMemberships('user_unrelated', 'none', 'none')
    },
    {
      name: '[Shared Customers Write Unrelated Denied] Unrelated authenticated user without membership CANNOT write customers',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_unrelated' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/customers/cust-rogue`,
        resource: {
          data: { id: 'cust-rogue', name: 'Rogue Customer' }
        }
      },
      functionMocks: mockBothMemberships('user_unrelated', 'none', 'none')
    },
    {
      name: '[Shared Services Read Unrelated Denied] Unrelated authenticated user without membership CANNOT read services',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_unrelated' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/services/serv-01`
      },
      resource: {
        data: { id: 'serv-01', name: 'JCB Earthmoving', rate: 1800 }
      },
      functionMocks: mockBothMemberships('user_unrelated', 'none', 'none')
    },
    {
      name: '[Shared Services Write Unrelated Denied] Unrelated authenticated user without membership CANNOT write services',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_unrelated' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/services/serv-rogue`,
        resource: {
          data: { id: 'serv-rogue', name: 'Rogue Service', rate: 9999 }
        }
      },
      functionMocks: mockBothMemberships('user_unrelated', 'none', 'none')
    },
    {
      name: '[Shared Customers Suspended Member Denied] Suspended membership CANNOT read customers',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_suspended' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockBothMemberships('user_suspended', 'suspended', 'suspended')
    },
    {
      name: '[Shared Customers Invited Member Denied] Invited (inactive) membership CANNOT read customers',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_invited' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01', name: 'Shared Customer Ltd' }
      },
      functionMocks: mockBothMemberships('user_invited', 'invited', 'invited')
    },
    {
      name: '[Migrated SJEM Invoice Read] Active SJEM owner CAN read migrated SJEM invoice with companyId: sjem',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-migrated-01`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-migrated-01', companyId: 'sjem', invoiceNumber: 'SJEM/26-27/005' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Migrated SJEM Quotation Read] Active SJEM owner CAN read migrated SJEM quotation with companyId: sjem',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-migrated-01`
      },
      resource: {
        data: makeQuotationData({ id: 'qtn-migrated-01', companyId: 'sjem', quotationNumber: 'SJEM/26-27/001' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },

    // -------------------------------------------------------------
    // 7. Role-Based Permissions & Deletions
    // -------------------------------------------------------------
    {
      name: '[Invoice Delete] Staff role CANNOT delete invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'staff_user' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-staff`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-test-staff', companyId: 'sjem', userId: 'other_user' })
      },
      functionMocks: mockMembership('sjem', 'staff_user', 'staff', 'active')
    },
    {
      name: '[Invoice Delete] Admin role CAN delete invoice',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'admin_user' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-admin`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-test-admin', companyId: 'sjem', userId: 'other_user' })
      },
      functionMocks: mockMembership('sjem', 'admin_user', 'admin', 'active')
    },
    {
      name: '[Invoice Delete] Cross-company admin CANNOT delete other company invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'mnts_admin' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-sjem`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-test-sjem', companyId: 'sjem', userId: 'other_user' })
      },
      functionMocks: mockMembership('sjem', 'mnts_admin', 'none', 'none')
    },

    // -------------------------------------------------------------
    // 8. Unauthenticated Access & Suspended Status
    // -------------------------------------------------------------
    {
      name: '[Unauthenticated Denied] Unauthenticated request to read invoices is DENIED',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-01`
      },
      resource: {
        data: makeInvoiceData()
      }
    },
    {
      name: '[Unauthenticated Denied] Unauthenticated request to read quotations is DENIED',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-test-01`
      },
      resource: {
        data: makeQuotationData()
      }
    },
    {
      name: '[Unauthenticated Denied] Unauthenticated request to read customers is DENIED',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/customers/cust-01`
      },
      resource: {
        data: { id: 'cust-01' }
      }
    },
    {
      name: '[Suspended Member Denied] Suspended company member CANNOT read invoices',
      expectation: 'DENY',
      request: {
        auth: { uid: 'suspended_user' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-test-01`
      },
      resource: {
        data: makeInvoiceData({ companyId: 'sjem' })
      },
      functionMocks: mockMembership('sjem', 'suspended_user', 'staff', 'suspended')
    },
    {
      name: '[Company Counter Read] Active company member CAN read counter',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`
      },
      resource: {
        data: { id: 'sjem_26-27', companyId: 'sjem', financialYear: '26-27', invoiceSequence: 4, quotationSequence: 1 }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Company Counter Update] Active company owner CAN update counter',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`,
        resource: {
          data: { id: 'sjem_26-27', companyId: 'sjem', financialYear: '26-27', invoiceSequence: 5, quotationSequence: 1 }
        }
      },
      resource: {
        data: { id: 'sjem_26-27', companyId: 'sjem', financialYear: '26-27', invoiceSequence: 4, quotationSequence: 1 }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Cross-Company Counter Read] Non-member CANNOT read other company counter',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_only' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`
      },
      resource: {
        data: { id: 'sjem_26-27', companyId: 'sjem', financialYear: '26-27', invoiceSequence: 4, quotationSequence: 1 }
      },
      functionMocks: mockMembership('sjem', 'user_mnts_only', 'none', 'none')
    },
    {
      name: '[Cross-Company Counter Update] Non-member CANNOT update other company counter',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_only' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/sjem/counters/26-27`,
        resource: {
          data: { id: 'sjem_26-27', companyId: 'sjem', financialYear: '26-27', invoiceSequence: 5, quotationSequence: 1 }
        }
      },
      resource: {
        data: { id: 'sjem_26-27', companyId: 'sjem', financialYear: '26-27', invoiceSequence: 4, quotationSequence: 1 }
      },
      functionMocks: mockMembership('sjem', 'user_mnts_only', 'none', 'none')
    },
    // -------------------------------------------------------------
    // 8. Company Profile & Settings Save / Update Isolation
    // -------------------------------------------------------------
    {
      name: '[MNTS Company Create] Authorized owner can create companies/mnts settings',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/companies/mnts`,
        resource: {
          data: makeCompanyData('mnts', 'user_mnts_owner')
        }
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[MNTS Company Update] Authorized owner can update companies/mnts legal & bank details',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/mnts`,
        resource: {
          data: makeCompanyData('mnts', 'user_mnts_owner', {
            bankName: 'HDFC Bank',
            accountNumber: '50200012345678',
            ifscCode: 'HDFC0001234'
          })
        }
      },
      resource: {
        data: makeCompanyData('mnts', 'user_mnts_owner')
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[MNTS Company Update] Unauthorized user CANNOT overwrite companies/mnts settings',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_attacker' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/mnts`,
        resource: {
          data: makeCompanyData('mnts', 'user_attacker', {
            bankName: 'Attacker Bank',
            accountNumber: '9999999999'
          })
        }
      },
      resource: {
        data: makeCompanyData('mnts', 'user_mnts_owner')
      },
      functionMocks: mockMembership('mnts', 'user_attacker', 'none', 'none')
    },
    {
      name: '[SJEM Company Update] Authorized owner can update companies/sjem legal & bank details',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/sjem`,
        resource: {
          data: makeCompanyData('sjem', 'user_sjem_owner', {
            bankName: 'State Bank of India',
            accountNumber: '30891234567',
            ifscCode: 'SBIN0001234'
          })
        }
      },
      resource: {
        data: makeCompanyData('sjem', 'user_sjem_owner')
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[SJEM Company Update] Unauthorized user CANNOT overwrite companies/sjem settings',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_attacker' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/sjem`,
        resource: {
          data: makeCompanyData('sjem', 'user_attacker')
        }
      },
      resource: {
        data: makeCompanyData('sjem', 'user_sjem_owner')
      },
      functionMocks: mockMembership('sjem', 'user_attacker', 'none', 'none')
    },
    {
      name: '[Company Settings Unauthenticated] Unauthenticated user CANNOT write to companies/mnts',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/companies/mnts`,
        resource: {
          data: makeCompanyData('mnts', 'user_mnts_owner')
        }
      },
      resource: {
        data: makeCompanyData('mnts', 'user_mnts_owner')
      }
    },
    // -------------------------------------------------------------
    // Payments Collection Security & Cross-Company Isolation
    // -------------------------------------------------------------
    {
      name: '[Payment Read] Active SJEM member CAN read SJEM payments',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Read] Cross-company MNTS user CANNOT read SJEM payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem' })
      },
      functionMocks: mockMembership('sjem', 'user_mnts_owner', 'none', 'none')
    },
    {
      name: '[Payment Read] Inactive SJEM member CANNOT read SJEM payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_inactive' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_inactive', 'staff', 'inactive')
    },
    {
      name: '[Payment Create] Active SJEM member CAN create payment with valid amount',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`,
        resource: {
          data: makePaymentData({ companyId: 'sjem', createdBy: 'user_sjem_owner', amount: 5000 })
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Create] Cross-company MNTS user CANNOT create payment for SJEM',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`,
        resource: {
          data: makePaymentData({ companyId: 'sjem', createdBy: 'user_mnts_owner', amount: 5000 })
        }
      },
      functionMocks: mockMembership('sjem', 'user_mnts_owner', 'none', 'none')
    },
    {
      name: '[Payment Create] Non-positive payment amount <= 0 is strictly DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`,
        resource: {
          data: makePaymentData({ companyId: 'sjem', createdBy: 'user_sjem_owner', amount: 0 })
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Delete] Hard delete of active payment is strictly DENIED to preserve audit trail',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem', status: 'active' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Delete - Voided] Active owner CAN delete voided payment during invoice cleanup',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem', status: 'voided' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Delete - Voided Staff Denied] Staff CANNOT delete voided payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_staff' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem', status: 'voided' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_staff', 'staff', 'active')
    },
    {
      name: '[Payment Delete - Voided Cross-Company Denied] MNTS owner CANNOT delete SJEM voided payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-test-01`
      },
      resource: {
        data: makePaymentData({ companyId: 'sjem', status: 'voided' })
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Payment Create - MNTS] Active MNTS member CAN create payment for MNTS invoice MNTS/26-27/002',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-002`,
        resource: {
          data: makePaymentData({
            id: 'pmt-mnts-002',
            companyId: 'mnts',
            invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
            invoiceNumber: 'MNTS/26-27/002',
            createdBy: 'user_mnts_owner',
            amount: 35400
          })
        }
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Payment Read - MNTS] Active MNTS member CAN read MNTS payments',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-002`
      },
      resource: {
        data: makePaymentData({
          id: 'pmt-mnts-002',
          companyId: 'mnts',
          invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
          invoiceNumber: 'MNTS/26-27/002',
          amount: 35400
        })
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Payment Read - Cross-Company] SJEM member CANNOT read MNTS payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-002`
      },
      resource: {
        data: makePaymentData({ companyId: 'mnts' })
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Payment Create - Cross-Company] SJEM member CANNOT create payment for MNTS',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-002`,
        resource: {
          data: makePaymentData({
            id: 'pmt-mnts-002',
            companyId: 'mnts',
            invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
            invoiceNumber: 'MNTS/26-27/002',
            createdBy: 'user_sjem_owner',
            amount: 35400
          })
        }
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Payment Void Update] Authorized MNTS owner CAN mark payment voided with reason',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-002`,
        resource: {
          data: makePaymentData({
            id: 'pmt-mnts-002',
            companyId: 'mnts',
            invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
            invoiceNumber: 'MNTS/26-27/002',
            createdBy: 'user_mnts_owner',
            amount: 35400,
            status: 'voided',
            voidReason: 'Cheque bounced',
            voidedBy: 'user_mnts_owner',
            updatedBy: 'user_mnts_owner'
          })
        }
      },
      resource: {
        data: makePaymentData({
          id: 'pmt-mnts-002',
          companyId: 'mnts',
          invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
          invoiceNumber: 'MNTS/26-27/002',
          createdBy: 'user_mnts_owner',
          amount: 35400,
          status: 'active'
        })
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Payment Void Update] Unauthorized non-member CANNOT void payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_unauthorized' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-002`,
        resource: {
          data: makePaymentData({
            id: 'pmt-mnts-002',
            companyId: 'mnts',
            invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
            invoiceNumber: 'MNTS/26-27/002',
            createdBy: 'user_mnts_owner',
            amount: 35400,
            status: 'voided',
            updatedBy: 'user_unauthorized'
          })
        }
      },
      resource: {
        data: makePaymentData({
          id: 'pmt-mnts-002',
          companyId: 'mnts',
          invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
          invoiceNumber: 'MNTS/26-27/002',
          createdBy: 'user_mnts_owner',
          amount: 35400,
          status: 'active'
        })
      },
      functionMocks: mockMembership('mnts', 'user_unauthorized', 'none', 'none')
    },
    {
      name: '[Payment Delete - MNTS Voided] Active MNTS owner CAN delete MNTS voided payment during cleanup',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-void-01`
      },
      resource: {
        data: makePaymentData({ id: 'pmt-mnts-void-01', companyId: 'mnts', status: 'voided' })
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Payment Delete - Status void] Payment with status void CAN be deleted by active owner',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-sjem-void-02`
      },
      resource: {
        data: makePaymentData({ id: 'pmt-sjem-void-02', companyId: 'sjem', status: 'void' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Delete - Active Denied] Active payment with status active is strictly DENIED even for owner',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-sjem-active-01`
      },
      resource: {
        data: makePaymentData({ id: 'pmt-sjem-active-01', companyId: 'sjem', status: 'active' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Payment Delete - Unauthenticated] Unauthenticated user CANNOT delete voided payment',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-sjem-void-03`
      },
      resource: {
        data: makePaymentData({ id: 'pmt-sjem-void-03', companyId: 'sjem', status: 'voided' })
      }
    },
    {
      name: '[Payment Delete - Admin] Active admin CAN delete voided payment',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_admin' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-sjem-void-admin`
      },
      resource: {
        data: makePaymentData({ id: 'pmt-sjem-void-admin', companyId: 'sjem', status: 'voided' })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_admin', 'admin', 'active')
    },
    {
      name: '[Payment Delete - Cross-Company SJEM Denied] SJEM owner CANNOT delete MNTS voided payment',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/payments/pmt-mnts-void-02`
      },
      resource: {
        data: makePaymentData({ id: 'pmt-mnts-void-02', companyId: 'mnts', status: 'voided' })
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Invoice Delete - MNTS Owner] Active MNTS owner CAN delete MNTS invoice',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-mnts-001`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-mnts-001', userId: 'user_mnts_owner', companyId: 'mnts' })
      },
      functionMocks: mockMembership('mnts', 'user_mnts_owner', 'owner', 'active')
    },
    {
      name: '[Invoice Delete - MNTS Staff Denied] MNTS staff CANNOT delete MNTS invoice',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_staff' },
        method: 'delete',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-mnts-001`
      },
      resource: {
        data: makeInvoiceData({ id: 'inv-mnts-001', userId: 'user_mnts_staff', companyId: 'mnts' })
      },
      functionMocks: mockMembership('mnts', 'user_mnts_staff', 'staff', 'active')
    },
    // ===============================================================
    // PHASE 3: Quotation Conversion & Multi-Company Authorization Tests
    // ===============================================================
    {
      name: '[Quotation Convert - SJEM Owner] SJEM owner converting an SJEM quotation is ALLOWED',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-sjem-conv`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-sjem-conv',
            companyId: 'sjem',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner',
            updatedBy: 'user_sjem_owner',
            status: 'CONVERTED',
            convertedToInvoiceId: 'inv-sjem-conv-001',
            convertedToInvoiceNumber: 'SJEM/26-27/100',
            convertedAt: '2026-11-03T11:00:00.000Z',
            updatedAt: '2026-11-03T11:00:00.000Z'
          })
        }
      },
      resource: {
        data: makeQuotationData({
          id: 'qtn-sjem-conv',
          companyId: 'sjem',
          userId: 'user_sjem_owner',
          createdBy: 'user_sjem_owner',
          status: 'ACCEPTED'
        })
      },
      functionMocks: [
        ...mockMembership('sjem', 'user_sjem_owner', 'owner', 'active'),
        { function: 'existsAfter', args: [{ exact_value: `/databases/${NAMED_DB}/documents/invoices/inv-sjem-conv-001` }], result: { value: true } },
        {
          function: 'getAfter',
          args: [{ exact_value: `/databases/${NAMED_DB}/documents/invoices/inv-sjem-conv-001` }],
          result: {
            value: {
              data: makeInvoiceData({
                id: 'inv-sjem-conv-001',
                companyId: 'sjem',
                userId: 'user_sjem_owner',
                createdBy: 'user_sjem_owner',
                sourceQuotationId: 'qtn-sjem-conv',
                invoiceNumber: 'SJEM/26-27/100'
              })
            }
          }
        }
      ]
    },
    {
      name: '[Quotation Convert - MNTS Owner] MNTS owner converting an MNTS quotation is ALLOWED',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-mnts-conv`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-mnts-conv',
            companyId: 'mnts',
            userId: 'user_mnts_owner',
            createdBy: 'user_mnts_owner',
            updatedBy: 'user_mnts_owner',
            quotationNumber: 'MNTS/QTN/26-27/001',
            companySnapshot: {
              name: 'M N TRADING AND SERVICES',
              phone: '+919440273388',
              bankName: 'HDFC Bank',
              accountNumber: '50200012345678',
              ifscCode: 'HDFC0001234'
            },
            status: 'CONVERTED',
            convertedToInvoiceId: 'inv-mnts-conv-001',
            convertedToInvoiceNumber: 'MNTS/26-27/100',
            convertedAt: '2026-11-03T11:00:00.000Z',
            updatedAt: '2026-11-03T11:00:00.000Z'
          })
        }
      },
      resource: {
        data: makeQuotationData({
          id: 'qtn-mnts-conv',
          companyId: 'mnts',
          userId: 'user_mnts_owner',
          createdBy: 'user_mnts_owner',
          quotationNumber: 'MNTS/QTN/26-27/001',
          companySnapshot: {
            name: 'M N TRADING AND SERVICES',
            phone: '+919440273388',
            bankName: 'HDFC Bank',
            accountNumber: '50200012345678',
            ifscCode: 'HDFC0001234'
          },
          status: 'ACCEPTED'
        })
      },
      functionMocks: [
        ...mockMembership('mnts', 'user_mnts_owner', 'owner', 'active'),
        { function: 'existsAfter', args: [{ exact_value: `/databases/${NAMED_DB}/documents/invoices/inv-mnts-conv-001` }], result: { value: true } },
        {
          function: 'getAfter',
          args: [{ exact_value: `/databases/${NAMED_DB}/documents/invoices/inv-mnts-conv-001` }],
          result: {
            value: {
              data: makeInvoiceData({
                id: 'inv-mnts-conv-001',
                companyId: 'mnts',
                userId: 'user_mnts_owner',
                createdBy: 'user_mnts_owner',
                sourceQuotationId: 'qtn-mnts-conv',
                invoiceNumber: 'MNTS/26-27/100'
              })
            }
          }
        }
      ]
    },
    {
      name: '[Quotation Access - Cross Company] SJEM owner accessing an MNTS quotation is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-mnts-001`
      },
      resource: {
        data: makeQuotationData({ id: 'qtn-mnts-001', companyId: 'mnts', userId: 'user_mnts_owner' })
      },
      functionMocks: mockMembership('mnts', 'user_sjem_owner', 'none', 'none')
    },
    {
      name: '[Quotation Access - Cross Company] MNTS owner accessing an SJEM quotation is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_mnts_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-sjem-001`
      },
      resource: {
        data: makeQuotationData({ id: 'qtn-sjem-001', companyId: 'sjem', userId: 'user_sjem_owner' })
      },
      functionMocks: mockMembership('sjem', 'user_mnts_owner', 'none', 'none')
    },
    {
      name: '[Quotation Convert - Staff Denied] Staff role CANNOT convert quotation (DENIED)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_staff' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-sjem-conv`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-sjem-conv',
            companyId: 'sjem',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner',
            updatedBy: 'user_sjem_staff',
            status: 'CONVERTED',
            convertedToInvoiceId: 'inv-sjem-conv-002',
            convertedToInvoiceNumber: 'SJEM/26-27/101',
            convertedAt: '2026-11-03T11:00:00.000Z',
            updatedAt: '2026-11-03T11:00:00.000Z'
          })
        }
      },
      resource: {
        data: makeQuotationData({
          id: 'qtn-sjem-conv',
          companyId: 'sjem',
          userId: 'user_sjem_owner',
          createdBy: 'user_sjem_owner',
          status: 'ACCEPTED'
        })
      },
      functionMocks: [
        ...mockMembership('sjem', 'user_sjem_staff', 'staff', 'active'),
        { function: 'existsAfter', args: [{ exact_value: `/databases/${NAMED_DB}/documents/invoices/inv-sjem-conv-002` }], result: { value: true } },
        {
          function: 'getAfter',
          args: [{ exact_value: `/databases/${NAMED_DB}/documents/invoices/inv-sjem-conv-002` }],
          result: {
            value: {
              data: makeInvoiceData({
                id: 'inv-sjem-conv-002',
                companyId: 'sjem',
                userId: 'user_sjem_staff',
                createdBy: 'user_sjem_staff',
                sourceQuotationId: 'qtn-sjem-conv',
                invoiceNumber: 'SJEM/26-27/101'
              })
            }
          }
        }
      ]
    },
    {
      name: '[Quotation Convert - Unauthenticated Denied] Unauthenticated request to convert quotation is DENIED',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-sjem-conv`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-sjem-conv',
            companyId: 'sjem',
            status: 'CONVERTED',
            convertedToInvoiceId: 'inv-sjem-conv-001',
            convertedToInvoiceNumber: 'SJEM/26-27/100',
            convertedAt: '2026-11-03T11:00:00.000Z'
          })
        }
      },
      resource: {
        data: makeQuotationData({ id: 'qtn-sjem-conv', companyId: 'sjem', status: 'ACCEPTED' })
      }
    },
    {
      name: '[Quotation Convert - Duplicate Denied] Already converted quotation cannot be converted again (DENIED)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'update',
        path: `/databases/${NAMED_DB}/documents/quotations/qtn-sjem-conv`,
        resource: {
          data: makeQuotationData({
            id: 'qtn-sjem-conv',
            companyId: 'sjem',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner',
            updatedBy: 'user_sjem_owner',
            status: 'CONVERTED',
            convertedToInvoiceId: 'inv-sjem-conv-002',
            convertedToInvoiceNumber: 'SJEM/26-27/102',
            convertedAt: '2026-11-03T12:00:00.000Z',
            updatedAt: '2026-11-03T12:00:00.000Z'
          })
        }
      },
      resource: {
        data: makeQuotationData({
          id: 'qtn-sjem-conv',
          companyId: 'sjem',
          userId: 'user_sjem_owner',
          createdBy: 'user_sjem_owner',
          status: 'CONVERTED',
          convertedToInvoiceId: 'inv-sjem-conv-001',
          convertedToInvoiceNumber: 'SJEM/26-27/100',
          convertedAt: '2026-11-03T11:00:00.000Z'
        })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Quotation Convert - Invoice Read] Converted invoice read by company member is ALLOWED',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'get',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-sjem-conv-001`
      },
      resource: {
        data: makeInvoiceData({
          id: 'inv-sjem-conv-001',
          companyId: 'sjem',
          sourceQuotationId: 'qtn-sjem-conv',
          invoiceNumber: 'SJEM/26-27/100'
        })
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Quotation Convert - Linked Invoice Create] Linked invoice create matching converted quotation is ALLOWED',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-sjem-conv-001`,
        resource: {
          data: makeInvoiceData({
            id: 'inv-sjem-conv-001',
            companyId: 'sjem',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner',
            sourceQuotationId: 'qtn-sjem-conv',
            invoiceNumber: 'SJEM/26-27/100'
          })
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    },
    {
      name: '[Quotation Convert - Cross-Company Invoice Block] Invoice create for mismatched company during conversion is DENIED',
      expectation: 'DENY',
      request: {
        auth: { uid: 'user_sjem_owner' },
        method: 'create',
        path: `/databases/${NAMED_DB}/documents/invoices/inv-mnts-conv-fake`,
        resource: {
          data: makeInvoiceData({
            id: 'inv-mnts-conv-fake',
            companyId: 'mnts',
            userId: 'user_sjem_owner',
            createdBy: 'user_sjem_owner',
            sourceQuotationId: 'qtn-sjem-conv',
            invoiceNumber: 'MNTS/26-27/100'
          })
        }
      },
      functionMocks: mockMembership('sjem', 'user_sjem_owner', 'owner', 'active')
    }
  ];

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    try {
      const res = await runTestCase(rulesContent, tc);
      const testResult = res.testResults?.[0];
      if (testResult?.state === 'SUCCESS') {
        console.log(`PASS: ${tc.name} [Expected ${tc.expectation}]`);
        passed++;
      } else {
        console.log(`FAIL: ${tc.name} [Expected ${tc.expectation}, got ${testResult?.state || 'ERROR'}]`);
        if (testResult?.debugMessages) {
          console.log(`  Debug:`, testResult.debugMessages);
        }
        if (res.error) {
          console.log(`  API Error:`, res.error);
        }
        failed++;
      }
    } catch (err) {
      console.log(`ERROR: ${tc.name} - ${err.message}`);
      failed++;
    }
  }

  console.log(`\n========================================`);
  console.log(`Total: ${testCases.length} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
