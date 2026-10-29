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

async function testRule(token, rulesContent, testCase) {
  const testSuite = {
    testCases: [testCase]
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
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve(body);
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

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

async function main() {
  const token = await getAccessToken();
  const localRules = fs.readFileSync('firestore.rules', 'utf8');
  const deployedRules = fs.readFileSync('scripts/deployed_production_rules.txt', 'utf8');

  const userId = 'VyzyRUPhZBePLRbWDtXT8uc3vbi1';

  // 1. Payment Create for SJEM/26-27/008
  const paymentCreateTest = {
    expectation: 'ALLOW',
    request: {
      auth: { uid: userId },
      method: 'create',
      path: `/databases/${NAMED_DB}/documents/payments/pmt-test-sjem-008`,
      resource: {
        data: {
          id: 'pmt-test-sjem-008',
          invoiceId: 'inv-mvru6dqh-f04306b1-9b62-4524-a932-4cf858d3cd16',
          invoiceNumber: 'SJEM/26-27/008',
          companyId: 'sjem',
          amount: 105020,
          paymentDate: '2026-10-28',
          paymentMethod: 'Bank Transfer',
          status: 'active',
          createdBy: userId,
          createdAt: '2026-10-28T12:00:00Z'
        }
      }
    },
    functionMocks: mockMembership('sjem', userId, 'owner', 'active')
  };

  // 2. Invoice Update for SJEM/26-27/008
  const existingInvoiceData = {
    id: 'inv-mvru6dqh-f04306b1-9b62-4524-a932-4cf858d3cd16',
    invoiceNumber: 'SJEM/26-27/008',
    createdAt: '2026-10-28T08:12:15.942Z',
    companyId: 'sjem',
    userId: userId,
    grandTotal: 105020,
    companySnapshot: { gstin: '37AJAPA1900C1Z8' },
    status: 'pending'
  };

  const invoiceUpdateTest = {
    expectation: 'ALLOW',
    request: {
      auth: { uid: userId },
      method: 'update',
      path: `/databases/${NAMED_DB}/documents/invoices/inv-mvru6dqh-f04306b1-9b62-4524-a932-4cf858d3cd16`,
      resource: {
        data: {
          ...existingInvoiceData,
          totalPaid: 105020,
          status: 'paid',
          updatedAt: '2026-10-28T12:00:00Z'
        }
      }
    },
    resource: {
      data: existingInvoiceData
    },
    functionMocks: mockMembership('sjem', userId, 'owner', 'active')
  };

  console.log('--- Testing Against DEPLOYED Production Rules ---');
  const resDeployedPayment = await testRule(token, deployedRules, paymentCreateTest);
  console.log('Payment Create on DEPLOYED rules:', resDeployedPayment.testResults?.[0]?.state || resDeployedPayment);

  const resDeployedInvoice = await testRule(token, deployedRules, invoiceUpdateTest);
  console.log('Invoice Update on DEPLOYED rules:', resDeployedInvoice.testResults?.[0]?.state || resDeployedInvoice);

  console.log('\n--- Testing Against LOCAL firestore.rules ---');
  const resLocalPayment = await testRule(token, localRules, paymentCreateTest);
  console.log('Payment Create on LOCAL rules:', resLocalPayment.testResults?.[0]?.state || resLocalPayment);

  const resLocalInvoice = await testRule(token, localRules, invoiceUpdateTest);
  console.log('Invoice Update on LOCAL rules:', resLocalInvoice.testResults?.[0]?.state || resLocalInvoice);

  // 3. What about MNTS/26-27/002?
  const mntsPaymentCreateTest = {
    expectation: 'ALLOW',
    request: {
      auth: { uid: userId },
      method: 'create',
      path: `/databases/${NAMED_DB}/documents/payments/pmt-test-mnts-002`,
      resource: {
        data: {
          id: 'pmt-test-mnts-002',
          invoiceId: 'inv-mvndtmoy-6ca3a32b-8fbf-4a70-8d15-c3fb1c6839c4',
          invoiceNumber: 'MNTS/26-27/002',
          companyId: 'mnts',
          amount: 35400,
          paymentDate: '2026-10-28',
          paymentMethod: 'Bank Transfer',
          status: 'active',
          createdBy: userId,
          createdAt: '2026-10-28T12:00:00Z'
        }
      }
    },
    functionMocks: mockMembership('mnts', userId, 'owner', 'active')
  };

  const resDeployedMnts = await testRule(token, deployedRules, mntsPaymentCreateTest);
  console.log('\nMNTS Payment Create on DEPLOYED rules:', resDeployedMnts.testResults?.[0]?.state || resDeployedMnts);

  const resLocalMnts = await testRule(token, localRules, mntsPaymentCreateTest);
  console.log('MNTS Payment Create on LOCAL rules:', resLocalMnts.testResults?.[0]?.state || resLocalMnts);
}

main().catch(console.error);
