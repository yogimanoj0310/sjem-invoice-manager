import { getAccessToken, VERIFIED_OWNER_UID, PROJECT_ID, DATABASE_ID } from './bootstrapAndMigrate';

async function main() {
  console.log('======================================================');
  console.log('READ-ONLY PRODUCTION INSPECTION');
  console.log(`Project: "${PROJECT_ID}"`);
  console.log(`Database: "${DATABASE_ID}"`);
  console.log(`Verified Owner UID: "${VERIFIED_OWNER_UID}"`);
  console.log('======================================================\n');

  const token = await getAccessToken();

  // 1. Inspect Deployed Firebase Rules
  console.log('[1. Inspecting Deployed Rules Releases]');
  const releasesUrl = `https://firebaserules.googleapis.com/v1/projects/${PROJECT_ID}/releases`;
  const releasesRes = await fetch(releasesUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!releasesRes.ok) {
    console.error(`Failed to fetch rules releases: ${releasesRes.status} ${await releasesRes.text()}`);
  } else {
    const releasesData = await releasesRes.json();
    const releases = releasesData.releases || [];
    console.log(`Found ${releases.length} rules releases:`);
    for (const rel of releases) {
      console.log(`\n- Release Name: ${rel.name}`);
      console.log(`  Ruleset: ${rel.rulesetName}`);
      console.log(`  Updated: ${rel.updateTime}`);

      // Fetch the ruleset content
      const rulesetUrl = `https://firebaserules.googleapis.com/v1/${rel.rulesetName}`;
      const rulesetRes = await fetch(rulesetUrl, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (rulesetRes.ok) {
        const rulesetData = await rulesetRes.json();
        const sourceFiles = rulesetData.source?.files || [];
        for (const file of sourceFiles) {
          console.log(`  Source File: ${file.name}`);
          console.log('  --- Content Preview (Full Content) ---');
          console.log(file.content);
          console.log('  ---------------------------------------');
        }
      }
    }
  }

  // 2. Check if companies/mnts exists
  console.log('\n[2. Checking companies/mnts existence]');
  const mntsUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/companies/mnts`;
  const mntsRes = await fetch(mntsUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`companies/mnts HTTP Status: ${mntsRes.status} (${mntsRes.statusText})`);
  if (mntsRes.ok) {
    const data = await mntsRes.json();
    console.log('companies/mnts exists! Document name:', data.name);
  } else if (mntsRes.status === 404) {
    console.log('companies/mnts DOES NOT EXIST (404 Not Found).');
  } else {
    console.log('Error inspecting companies/mnts:', await mntsRes.text());
  }

  // 3. Check if companies/sjem exists
  console.log('\n[3. Checking companies/sjem existence]');
  const sjemUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/companies/sjem`;
  const sjemRes = await fetch(sjemUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`companies/sjem HTTP Status: ${sjemRes.status} (${sjemRes.statusText})`);
  if (sjemRes.ok) {
    const data = await sjemRes.json();
    console.log('companies/sjem exists! Document name:', data.name);
  } else if (sjemRes.status === 404) {
    console.log('companies/sjem DOES NOT EXIST (404 Not Found).');
  }

  // 4. Check companyMemberships
  console.log('\n[4. Checking companyMemberships for owner]');
  const membershipMntsId = `mnts_${VERIFIED_OWNER_UID}`;
  const membershipMntsUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/companyMemberships/${membershipMntsId}`;
  const memMntsRes = await fetch(membershipMntsUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`companyMemberships/${membershipMntsId} HTTP Status: ${memMntsRes.status} (${memMntsRes.statusText})`);
  if (memMntsRes.ok) {
    console.log('MNTS owner membership EXISTS.');
  } else if (memMntsRes.status === 404) {
    console.log('MNTS owner membership DOES NOT EXIST (404 Not Found).');
  }

  const membershipSjemId = `sjem_${VERIFIED_OWNER_UID}`;
  const membershipSjemUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/companyMemberships/${membershipSjemId}`;
  const memSjemRes = await fetch(membershipSjemUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  console.log(`companyMemberships/${membershipSjemId} HTTP Status: ${memSjemRes.status} (${memSjemRes.statusText})`);
  if (memSjemRes.ok) {
    console.log('SJEM owner membership EXISTS.');
  } else if (memSjemRes.status === 404) {
    console.log('SJEM owner membership DOES NOT EXIST (404 Not Found).');
  }

  // 5. Check existing companyProfiles
  console.log('\n[5. Checking companyProfiles]');
  const profilesUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/companyProfiles`;
  const profilesRes = await fetch(profilesUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (profilesRes.ok) {
    const profilesData = await profilesRes.json();
    const docs = profilesData.documents || [];
    console.log(`Found ${docs.length} companyProfiles doc(s):`);
    for (const d of docs) {
      console.log(`- ${d.name}`);
    }
  } else {
    console.log(`companyProfiles HTTP Status: ${profilesRes.status}`);
  }

  console.log('\n[Inspection Complete]');
}

main().catch(console.error);
