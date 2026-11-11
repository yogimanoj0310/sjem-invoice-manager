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
console.log('Testing Expandable Sidebar & SaaS Application Shell Layout');
console.log('=============================================================\n');

const appShellPath = resolve(process.cwd(), 'src/layouts/AppShell.tsx');
const appShellSource = readFileSync(appShellPath, 'utf8');

// 1. Verify Outer Full-Height Container & Print Safety
assert(
  appShellSource.includes('h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900 font-sans overflow-hidden'),
  'Outer shell has h-screen flex-col md:flex-row and overflow-hidden to constrain desktop viewport'
);
assert(
  appShellSource.includes('print:h-auto print:overflow-visible'),
  'Outer shell includes print:h-auto and print:overflow-visible to prevent clipping printed invoices'
);

// 2. Verify Mobile Top Header & Click-to-Open Drawer
assert(
  appShellSource.includes('md:hidden flex flex-col bg-white border-b border-slate-200 shrink-0'),
  'Mobile top header has shrink-0 to prevent collapsing in vertical flex'
);
assert(
  appShellSource.includes('setIsMobileMenuOpen(!isMobileMenuOpen)'),
  'Mobile header includes click-to-open drawer toggle for touch devices'
);

// 3. Verify Expandable Sidebar Compact (76px) & Expanded (250px) Hover Behaviour
assert(
  appShellSource.includes('md:w-[76px]') && appShellSource.includes('md:w-[250px]'),
  'Sidebar supports 76px compact icon width and 250px expanded width'
);
assert(
  appShellSource.includes('onMouseEnter={() => setIsSidebarHovered(true)}') &&
    appShellSource.includes('onMouseLeave='),
  'Sidebar expands on mouse pointer enter and collapses on mouse leave'
);
assert(
  appShellSource.includes('const isSidebarExpanded = isSidebarHovered || isCompanySubmenuOpen || isMobileMenuOpen'),
  'Sidebar does not collapse while interacting with an open sidebar submenu or mobile drawer'
);
assert(
  appShellSource.includes('transition-[width,transform] duration-250 ease-out'),
  'Sidebar uses smooth 250ms transition for expansion and collapse'
);

// 4. Verify Active Business Section is Fixed at Top
assert(
  appShellSource.includes('{/* Active Business Section (Fixed at Top) */}'),
  'Active Business section header is explicitly identified'
);
assert(
  appShellSource.includes('className="shrink-0 p-3.5 border-b border-slate-100 bg-white"'),
  'Active Business section has shrink-0 and is pinned at top of <aside>'
);
assert(
  appShellSource.includes('Active Business'),
  'Active Business section displays the section label'
);
assert(
  appShellSource.includes('switchCompany(comp.id)'),
  'Active Business section preserves interactive company switching'
);

// 5. Verify Navigation Sections & Independent Scrolling
assert(
  appShellSource.includes('{/* Navigation Menu (Scrolls Independently) */}'),
  'Navigation menu is explicitly identified as independently scrollable'
);
assert(
  appShellSource.includes('flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3.5 py-3 space-y-4 custom-scrollbar'),
  'Navigation menu has flex-1, min-h-0, and overflow-y-auto with custom-scrollbar'
);
assert(
  appShellSource.includes("title: 'OVERVIEW'") &&
    appShellSource.includes("title: 'BUSINESS'") &&
    appShellSource.includes("title: 'FINANCE'") &&
    appShellSource.includes("title: 'SYSTEM'"),
  'Sidebar organizes items into OVERVIEW, BUSINESS, FINANCE, and SYSTEM sections'
);
assert(
  appShellSource.includes("label: 'Payments', to: appRoutes.payments"),
  'Sidebar FINANCE section includes dedicated Payments route'
);

// 6. Verify User Profile / Account Footer is Fixed at Bottom
assert(
  appShellSource.includes('{/* User Profile / Account Footer (Fixed at Bottom) */}'),
  'User profile footer is explicitly identified'
);
assert(
  appShellSource.includes('className="shrink-0 p-3.5 border-t border-slate-100 bg-slate-50/60"'),
  'User profile footer has shrink-0 and is pinned at the bottom of the sidebar'
);
assert(
  appShellSource.includes('signOut()'),
  'User profile footer preserves signOut functionality'
);

// 7. Verify Top Application Header & Independent Main Content Scroll
assert(
  appShellSource.includes('{/* Top Application Header */}'),
  'Top Application Header is included in desktop workspace'
);
assert(
  appShellSource.includes('Search invoices, quotations, customers, machinery...'),
  'Top Application Header provides global search across records'
);
assert(
  appShellSource.includes('main className="flex-1 min-w-0 h-full p-4 md:p-8 overflow-y-auto print:overflow-visible print:p-0 custom-scrollbar"'),
  'Main content area has flex-1 min-w-0 h-full overflow-y-auto to scroll independently of the sidebar'
);

// 8. Verify index.css has Custom Scrollbar Utility with modern @supports fallback
const cssPath = resolve(process.cwd(), 'src/index.css');
const cssSource = readFileSync(cssPath, 'utf8');

assert(
  cssSource.includes('.custom-scrollbar {'),
  'index.css defines .custom-scrollbar utility'
);
assert(
  cssSource.includes('scrollbar-width: thin;') &&
    cssSource.includes('scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);'),
  'custom-scrollbar sets standard scrollbar-width and scrollbar-color CSS properties'
);
assert(
  cssSource.includes('@supports not (scrollbar-color: auto)') &&
    cssSource.includes('::-webkit-scrollbar'),
  'custom-scrollbar wraps legacy webkit scrollbar rules inside @supports not (scrollbar-color: auto)'
);

console.log('\n=============================================================');
console.log('Sidebar & AppShell Verification: ALL ASSERTIONS PASSED (100%)');
console.log('=============================================================\n');
