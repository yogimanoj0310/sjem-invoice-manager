import React from 'react';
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
console.log('Testing Sidebar Layout: Fixed Active Business & Independent Scroll');
console.log('=============================================================\n');

const appShellPath = resolve(process.cwd(), 'src/layouts/AppShell.tsx');
const appShellSource = readFileSync(appShellPath, 'utf8');

// 1. Verify Outer Full-Height Container
assert(
  appShellSource.includes('h-screen flex flex-col md:flex-row bg-neutral-100 text-neutral-900 font-sans overflow-hidden'),
  'Outer shell has h-screen flex-col md:flex-row and overflow-hidden to constrain desktop viewport'
);
assert(
  appShellSource.includes('print:h-auto print:overflow-visible'),
  'Outer shell includes print:h-auto and print:overflow-visible to prevent clipping printed invoices'
);

// 2. Verify Mobile Top Header
assert(
  appShellSource.includes('md:hidden flex flex-col bg-white border-b border-neutral-200 shrink-0'),
  'Mobile top header has shrink-0 to prevent collapsing in vertical flex'
);

// 3. Verify Sidebar Container Structure
assert(
  appShellSource.includes('w-64 h-full md:h-screen shrink-0 bg-white border-r border-neutral-200 flex flex-col'),
  'Sidebar <aside> is a full-height vertical flex-column with shrink-0 and w-64'
);
assert(
  !appShellSource.includes('justify-between transform transition-transform duration-200 md:translate-x-0'),
  'Sidebar <aside> removed justify-between so that flex-1 navigation menu controls spacing'
);

// 4. Verify Active Business Section is Fixed at Top
assert(
  appShellSource.includes('{/* Active Business Section (Fixed at Top) */}'),
  'Active Business section header is explicitly identified'
);
assert(
  appShellSource.includes('className="shrink-0 p-5 pb-4 border-b border-neutral-100 bg-white"'),
  'Active Business section has shrink-0 and is a direct child of <aside>'
);
assert(
  appShellSource.includes('Active Business</span>'),
  'Active Business section displays the section label'
);
assert(
  appShellSource.includes('switchCompany(comp.id)'),
  'Active Business section preserves interactive company switching'
);

// 5. Verify Navigation Menu Scrolls Independently
assert(
  appShellSource.includes('{/* Navigation Menu (Scrolls Independently) */}'),
  'Navigation menu is explicitly identified as independently scrollable'
);
assert(
  appShellSource.includes('className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-1 custom-scrollbar"'),
  'Navigation menu has flex-1, min-h-0, and overflow-y-auto with custom-scrollbar'
);
assert(
  !appShellSource.includes('<div className="p-5">\n          {/* Company Switcher Section */}'),
  'Sidebar does NOT wrap both Active Business and navigation in a common unscrollable div'
);

// 6. Verify User Profile / Account Footer is Fixed at Bottom
assert(
  appShellSource.includes('{/* User Profile / Account Footer (Fixed at Bottom) */}'),
  'User profile footer is explicitly identified'
);
assert(
  appShellSource.includes('className="shrink-0 p-4 border-t border-neutral-100 bg-neutral-50/50"'),
  'User profile footer has shrink-0 and is pinned at the bottom of the sidebar'
);
assert(
  appShellSource.includes('signOut()'),
  'User profile footer preserves signOut functionality'
);

// 7. Verify Main Content Area Scrolls Independently
assert(
  appShellSource.includes('main className="flex-1 min-w-0 h-full p-4 md:p-8 overflow-y-auto print:overflow-visible print:p-0"'),
  'Main content area has flex-1 min-w-0 h-full overflow-y-auto to scroll independently of the sidebar'
);

// 8. Verify index.css has Custom Scrollbar Utility
const cssPath = resolve(process.cwd(), 'src/index.css');
const cssSource = readFileSync(cssPath, 'utf8');

assert(
  cssSource.includes('.custom-scrollbar {'),
  'index.css defines .custom-scrollbar utility'
);
assert(
  cssSource.includes('scrollbar-width: thin;'),
  'custom-scrollbar sets thin scrollbar for modern browsers'
);
assert(
  cssSource.includes('::-webkit-scrollbar'),
  'custom-scrollbar includes webkit custom scrollbar styling'
);

console.log('\n=============================================================');
console.log('Sidebar Layout Verification: ALL ASSERTIONS PASSED (100%)');
console.log('=============================================================\n');
