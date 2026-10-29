import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const PROJECT_ID = 'sjem-a7c5f';

async function getAccessToken() {
  const configPath = path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  let config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  return config?.tokens?.access_token;
}

function fetchJson(url, token) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'Authorization': `Bearer ${token}` } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
        }
      });
    }).on('error', reject);
  });
}

async function main() {
  const token = await getAccessToken();
  const ruleset = await fetchJson(`https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}/rulesets/95eeb784-0af0-42d7-b9db-f1e5f7f16cd4`, token);
  const content = ruleset?.source?.files?.[0]?.content || '';
  fs.writeFileSync('scripts/deployed_production_rules.txt', content, 'utf8');
  console.log('Saved deployed production rules to scripts/deployed_production_rules.txt. Total length:', content.length);
}

main().catch(console.error);
