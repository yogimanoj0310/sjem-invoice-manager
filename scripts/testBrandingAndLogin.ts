import { readFileSync } from 'fs';
import { resolve } from 'path';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`PASS: ${message}`);
}

console.log('=============================================================');
console.log('Running Branding and Login Verification Test Suite');
console.log('=============================================================\n');

// 1. Browser title in index.html
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
assert(indexHtml.includes('<title>GST BILLING SITE</title>'), 'index.html title is exactly GST BILLING SITE');
assert(!indexHtml.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'index.html does not contain obsolete branding');
assert(!indexHtml.includes('SJEM Invoice Manager'), 'index.html does not contain SJEM Invoice Manager');
assert(!indexHtml.includes('ENTERPRISE FINANCIAL SUITE'), 'index.html does not contain ENTERPRISE FINANCIAL SUITE');

// 2. Login Page inspection
const loginPage = readFileSync(resolve(process.cwd(), 'src/pages/LoginPage.tsx'), 'utf8');
assert(loginPage.includes('GST BILLING SITE'), 'LoginPage contains GST BILLING SITE');
assert(!loginPage.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'LoginPage does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');
assert(!loginPage.includes('SJEM Invoice Manager'), 'LoginPage does not contain SJEM Invoice Manager');
assert(!loginPage.includes('Enterprise Financial Suite'), 'LoginPage does not contain Enterprise Financial Suite');

// Verify Google Sign-In completely removed
assert(!loginPage.includes('GoogleAuthProvider'), 'LoginPage does not import or use GoogleAuthProvider');
assert(!loginPage.includes('signInWithPopup'), 'LoginPage does not use signInWithPopup');
assert(!loginPage.includes('Sign in with Google'), 'LoginPage does not have "Sign in with Google" button');
assert(!loginPage.includes('Or continue with'), 'LoginPage does not have "Or continue with" divider');
assert(!loginPage.includes('handleGoogleSignIn'), 'LoginPage does not contain handleGoogleSignIn function');

// Verify Create Account completely removed
assert(!loginPage.includes('createUserWithEmailAndPassword'), 'LoginPage does not import or use createUserWithEmailAndPassword');
assert(!loginPage.includes('Create Account'), 'LoginPage does not contain "Create Account" text/buttons');
assert(!loginPage.includes('isSignUp'), 'LoginPage does not have isSignUp state or toggle');
assert(!loginPage.includes('UserPlus'), 'LoginPage does not use UserPlus registration icon');

// Verify Email & Password form attributes
assert(loginPage.includes('type="email"'), 'LoginPage has input type="email"');
assert(loginPage.includes('id="login-email"'), 'LoginPage has id="login-email"');
assert(loginPage.includes('type="password"'), 'LoginPage has input type="password"');
assert(loginPage.includes('id="login-password"'), 'LoginPage has id="login-password"');
assert(loginPage.includes('signInWithEmailAndPassword'), 'LoginPage uses authoritative signInWithEmailAndPassword');
assert(loginPage.includes('type="submit"'), 'LoginPage has form submit button');

// 3. Sidebar and Application Header inspection (AppShell.tsx)
const appShell = readFileSync(resolve(process.cwd(), 'src/layouts/AppShell.tsx'), 'utf8');
assert(appShell.includes('GST BILLING SITE'), 'AppShell displays GST BILLING SITE');
assert(!appShell.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'AppShell does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');
assert(!appShell.includes('SJEM Invoice Manager'), 'AppShell does not contain SJEM Invoice Manager');
assert(!appShell.includes('Enterprise Financial Suite'), 'AppShell does not contain Enterprise Financial Suite');

// 4. Dashboard inspection (DashboardPage.tsx)
const dashboardPage = readFileSync(resolve(process.cwd(), 'src/pages/DashboardPage.tsx'), 'utf8');
assert(dashboardPage.includes('GST BILLING SITE'), 'DashboardPage displays GST BILLING SITE');
assert(!dashboardPage.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'DashboardPage does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');
assert(!dashboardPage.includes('SJEM Invoice Manager'), 'DashboardPage does not contain SJEM Invoice Manager');
assert(!dashboardPage.includes('Enterprise Financial Suite'), 'DashboardPage does not contain Enterprise Financial Suite');

// 5. App Root and ProtectedRoute inspection
const appRoot = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
assert(appRoot.includes('GST BILLING SITE'), 'App.tsx displays GST BILLING SITE');
assert(!appRoot.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'App.tsx does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');
assert(!appRoot.includes('SJEM Invoice Manager'), 'App.tsx does not contain SJEM Invoice Manager');

const protectedRoute = readFileSync(resolve(process.cwd(), 'src/components/ProtectedRoute.tsx'), 'utf8');
assert(protectedRoute.includes('GST BILLING SITE'), 'ProtectedRoute displays GST BILLING SITE');
assert(!protectedRoute.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'ProtectedRoute does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');

// 6. Settings Page inspection
const settingsPage = readFileSync(resolve(process.cwd(), 'src/pages/SettingsPage.tsx'), 'utf8');
assert(!settingsPage.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'SettingsPage does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');
assert(!settingsPage.includes('SJEM Invoice Manager'), 'SettingsPage does not contain SJEM Invoice Manager');
assert(!settingsPage.includes('Enterprise Profile & GST Registration'), 'SettingsPage uses clean Company Profile');

// 7. Gemini AI Assistant inspection
const assistant = readFileSync(resolve(process.cwd(), 'src/components/AskSjemAssistant.tsx'), 'utf8');
assert(assistant.includes('GST BILLING SITE'), 'AskSjemAssistant displays GST BILLING SITE');
assert(!assistant.includes('SRI JAGANNATHA SWAMY EARTH MOVERS'), 'AskSjemAssistant does not contain SRI JAGANNATHA SWAMY EARTH MOVERS');

console.log('\n=============================================================');
console.log('Branding and Login Verification: ALL ASSERTIONS PASSED (100%)');
console.log('=============================================================\n');

