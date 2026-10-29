import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';

const PROJECT_ID = 'sjem-a7c5f';

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(configPath)) {
    throw new Error(`Firebase credentials not found at ${configPath}`);
  }
  let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const expiresAt = config?.tokens?.expires_at;
  // If token is expired or within 60 seconds of expiration, refresh it via firebase-tools
  if (!expiresAt || expiresAt <= Date.now() + 60000) {
    try {
      execSync('npx firebase-tools projects:list', { stdio: 'ignore' });
      config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      // Continue and try existing token
    }
  }
  const token = config?.tokens?.access_token;
  if (!token) throw new Error('No access_token found in firebase-tools config');
  return token;
}

async function runTestCase(token, rulesContent, testCase) {
  const sjemMembershipMock = [
    {
      function: 'exists',
      args: [{ exact_value: '/databases/%28default%29/documents/companyMemberships/sjem_test_user_uid' }],
      result: { value: true }
    },
    {
      function: 'get',
      args: [{ exact_value: '/databases/%28default%29/documents/companyMemberships/sjem_test_user_uid' }],
      result: { value: { data: { status: 'active', role: 'owner' } } }
    }
  ];

  const testSuite = {
    testCases: [
      {
        expectation: testCase.expectation,
        request: testCase.request,
        ...(testCase.resource ? { resource: testCase.resource } : {}),
        functionMocks: testCase.functionMocks || sjemMembershipMock
      }
    ]
  };

  const payload = JSON.stringify({
    source: { files: [{ name: 'firestore.rules', content: rulesContent }] },
    testSuite
  });

  async function execute(retriesLeft = 2) {
    try {
      return await new Promise((resolve, reject) => {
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
    } catch (err) {
      if ((err.code === 'ECONNRESET' || err.message?.includes('ECONNRESET')) && retriesLeft > 0) {
        await new Promise((r) => setTimeout(r, 1000));
        return execute(retriesLeft - 1);
      }
      throw err;
    }
  }

  return execute();
}

function makeQuotationPayload(itemCount) {
  return {
    id: 'q1',
    userId: 'test_user_uid',
    createdBy: 'test_user_uid',
    updatedBy: 'test_user_uid',
    quotationNumber: 'SJEM/QTN/001',
    quotationDate: '2026-10-24',
    validUntil: '2026-11-23',
    customerId: 'cust1',
    customer: {
      id: 'cust1',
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
    items: Array.from({ length: itemCount }, (_, i) => ({
      id: `item-${i + 1}`,
      description: `Heavy Excavator Machine #${i + 1}`,
      hsnSac: '9973',
      quantity: 1,
      unit: 'Hours',
      rate: 2000,
      taxableAmount: 2000,
      gstRate: 18,
      cgstAmount: 180,
      sgstAmount: 180,
      igstAmount: 0,
      totalAmount: 2360
    })),
    subtotal: 2000 * itemCount,
    totalTaxableAmount: 2000 * itemCount,
    cgst: 180 * itemCount,
    sgst: 180 * itemCount,
    igst: 0,
    totalGst: 360 * itemCount,
    roundOff: 0,
    grandTotal: 2360 * itemCount,
    amountInWords: 'Two Thousand Three Hundred Sixty Rupees Only',
    status: 'DRAFT',
    createdAt: '2026-10-24 08:00:00 UTC',
    updatedAt: '2026-10-24 08:00:00 UTC'
  };
}

async function main() {
  const rulesPath = path.resolve('firestore.rules');
  const rulesContent = fs.readFileSync(rulesPath, 'utf8');
  const token = await getAccessToken();

  const base1 = makeQuotationPayload(1);
  const base20 = makeQuotationPayload(20);

  const testCases = [
    {
      name: 'Valid quotation with 1 line item',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: base1 }
      }
    },
    {
      name: 'Valid quotation with maximum 20 line items',
      expectation: 'ALLOW',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: base20 }
      }
    },
    {
      name: 'Deny when userId does not match request.auth.uid',
      expectation: 'DENY',
      request: {
        auth: { uid: 'different_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: base1 }
      }
    },
    {
      name: 'Deny unauthenticated quotation create',
      expectation: 'DENY',
      request: {
        auth: null,
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: base1 }
      }
    },
    {
      name: 'Deny document ID mismatch',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/other_id',
        resource: { data: base1 }
      }
    },
    {
      name: 'Deny status other than DRAFT on create',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: { ...base1, status: 'SENT' } }
      }
    },
    {
      name: 'Deny extraneous keys in companySnapshot (e.g. ownerUid)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            companySnapshot: { ...base1.companySnapshot, ownerUid: 'test_user_uid' }
          }
        }
      }
    },
    {
      name: 'Deny extraneous keys in companySnapshot (e.g. tradeName)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            companySnapshot: { ...base1.companySnapshot, tradeName: 'TradeName' }
          }
        }
      }
    },
    {
      name: 'Deny extraneous keys in customer (e.g. rogueField)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            customer: { ...base1.customer, rogueField: 'injected' }
          }
        }
      }
    },
    {
      name: 'Deny empty items list (items.size() == 0)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: { ...base1, items: [] } }
      }
    },
    {
      name: 'Deny zero quantity in item (quantity: 0)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            items: [{ ...base1.items[0], quantity: 0 }]
          }
        }
      }
    },
    {
      name: 'Deny negative rate in item (rate: -100)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            items: [{ ...base1.items[0], rate: -100 }]
          }
        }
      }
    },
    {
      name: 'Deny excessive items count (> 20 items)',
      expectation: 'DENY',
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'create',
        path: '/databases/(default)/documents/quotations/q1',
        resource: { data: makeQuotationPayload(21) }
      }
    },
    {
      name: 'Allow update from DRAFT to SENT by document owner',
      expectation: 'ALLOW',
      resource: { data: base1 },
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'update',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            status: 'SENT',
            updatedAt: '2026-10-24 09:00:00 UTC'
          }
        }
      }
    },
    {
      name: 'Deny update attempting to change userId (owner hijacking)',
      expectation: 'DENY',
      resource: { data: base1 },
      request: {
        auth: { uid: 'test_user_uid' },
        method: 'update',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            userId: 'hijacked_user',
            updatedAt: '2026-10-24 09:00:00 UTC'
          }
        }
      }
    },
    {
      name: 'Deny update by non-owner user',
      expectation: 'DENY',
      resource: { data: base1 },
      request: {
        auth: { uid: 'attacker_user' },
        method: 'update',
        path: '/databases/(default)/documents/quotations/q1',
        resource: {
          data: {
            ...base1,
            status: 'SENT',
            updatedAt: '2026-10-24 09:00:00 UTC'
          }
        }
      }
    }
  ];

  console.log(`Running Firestore Rules Unit Tests against project "${PROJECT_ID}"...\n`);
  let passedCount = 0;
  let failedCount = 0;

  for (const tc of testCases) {
    const res = await runTestCase(token, rulesContent, tc);
    const state = res?.testResults?.[0]?.state;
    const isSuccess = state === 'SUCCESS';
    if (isSuccess) {
      console.log(`PASS: ${tc.name} [Expected ${tc.expectation}]`);
      passedCount++;
    } else {
      console.error(`FAIL: ${tc.name} [Expected ${tc.expectation}, got ${state || 'ERROR'}]`);
      if (res?.testResults?.[0]?.debugMessages) {
        console.error('  Debug:', res.testResults[0].debugMessages);
      } else if (res?.error) {
        console.error('  Error:', res.error);
      }
      failedCount++;
    }
  }

  console.log(`\n========================================`);
  console.log(`Total: ${testCases.length} | Passed: ${passedCount} | Failed: ${failedCount}`);
  console.log(`========================================`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Test runner failed:', err);
  process.exit(1);
});
