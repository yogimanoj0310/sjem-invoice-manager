import React, { useState, useRef, useEffect, useMemo } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FileCheck2,
  Users,
  Truck,
  Wallet,
  BarChart3,
  Settings,
  Menu,
  X,
  PlusCircle,
  LogOut,
  Building2,
  Check,
  Search,
  ChevronRight,
  ChevronDown,
  User as UserIcon,
  ShieldCheck,
  ArrowUpRight,
} from 'lucide-react';
import { useBilling } from '../contexts/BillingContext';
import { useAuth } from '../contexts/AuthContext';
import { useCompany } from '../contexts/CompanyContext';
import { AskSjemAssistant } from '../components/AskSjemAssistant';
import { appRoutes } from '../utils/routes';
import { formatCurrency } from '../utils/currency';

interface AppShellProps {
  children: React.ReactNode;
}

interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  matchPrefix?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: 'OVERVIEW',
    items: [
      { id: 'dashboard', label: 'Dashboard', to: appRoutes.dashboard, icon: LayoutDashboard },
    ],
  },
  {
    title: 'BUSINESS',
    items: [
      { id: 'invoices', label: 'Invoices', to: appRoutes.invoices, icon: FileText, matchPrefix: '/invoices' },
      { id: 'quotations', label: 'Quotations', to: appRoutes.quotations, icon: FileCheck2, matchPrefix: '/quotations' },
      { id: 'customers', label: 'Customers', to: appRoutes.customers, icon: Users, matchPrefix: '/customers' },
      { id: 'services', label: 'Services & Rates', to: appRoutes.services, icon: Truck },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { id: 'payments', label: 'Payments', to: appRoutes.payments, icon: Wallet },
      { id: 'reports', label: 'Reports', to: appRoutes.reports, icon: BarChart3 },
    ],
  },
  {
    title: 'SYSTEM',
    items: [
      { id: 'settings', label: 'Settings', to: appRoutes.settings, icon: Settings },
    ],
  },
];

function getPageMeta(pathname: string): {
  section: string;
  title: string;
  description: string;
} {
  if (pathname === '/' || pathname === appRoutes.dashboard) {
    return {
      section: 'Overview',
      title: 'Financial Dashboard',
      description: 'Real-time billing performance, cash collections, and machinery rental operations.',
    };
  }
  if (pathname === appRoutes.newInvoice) {
    return {
      section: 'Business / Invoices',
      title: 'Create Tax Invoice',
      description: 'Generate a GST-compliant tax invoice with automated HSN/SAC and state tax calculation.',
    };
  }
  if (/^\/invoices\/[^/]+\/edit$/.test(pathname)) {
    return {
      section: 'Business / Invoices',
      title: 'Edit Tax Invoice',
      description: 'Modify line items, customer details, bank account snapshot, or tax settings.',
    };
  }
  if (pathname.startsWith('/invoices/')) {
    return {
      section: 'Business / Invoices',
      title: 'Invoice Details & Ledger',
      description: 'Inspect tax invoice preview, payment history receipts, and customer sharing actions.',
    };
  }
  if (pathname === appRoutes.invoices) {
    return {
      section: 'Business',
      title: 'Invoices',
      description: 'Manage GST tax invoices, payment statuses, and customer receivables.',
    };
  }
  if (pathname === appRoutes.newQuotation) {
    return {
      section: 'Business / Quotations',
      title: 'Create Quotation',
      description: 'Prepare a commercial machinery rental or earthwork estimate for your client.',
    };
  }
  if (/^\/quotations\/[^/]+\/edit$/.test(pathname)) {
    return {
      section: 'Business / Quotations',
      title: 'Edit Quotation',
      description: 'Update quotation line items, rates, validity dates, and commercial terms.',
    };
  }
  if (pathname.startsWith('/quotations/')) {
    return {
      section: 'Business / Quotations',
      title: 'Quotation Details',
      description: 'Review commercial proposal, update approval status, or convert to tax invoice.',
    };
  }
  if (pathname === appRoutes.quotations) {
    return {
      section: 'Business',
      title: 'Quotations',
      description: 'Track machinery rental quotations, client approvals, and invoice conversions.',
    };
  }
  if (pathname.startsWith('/customers/')) {
    return {
      section: 'Business / Customers',
      title: 'Customer Profile & Ledger',
      description: 'Comprehensive client billing history, active quotations, and receivables summary.',
    };
  }
  if (pathname === appRoutes.customers) {
    return {
      section: 'Business',
      title: 'Customers',
      description: 'Directory of infrastructure contractors, B2B GSTIN profiles, and client accounts.',
    };
  }
  if (pathname === appRoutes.services) {
    return {
      section: 'Business',
      title: 'Services & Rates',
      description: 'Fleet machinery catalog, standard hourly/trip rental tariffs, and HSN/SAC codes.',
    };
  }
  if (pathname === appRoutes.payments) {
    return {
      section: 'Finance',
      title: 'Payments & Receipts',
      description: 'Track verified customer collections, official payment receipts, and voided entries.',
    };
  }
  if (pathname === appRoutes.reports) {
    return {
      section: 'Finance',
      title: 'Financial Reports & GSTR-1',
      description: 'Audit-grade multi-company turnover, GST tax registers, and receivables ageing.',
    };
  }
  if (pathname === appRoutes.settings) {
    return {
      section: 'System',
      title: 'Company & GST Settings',
      description: 'Configure company profile, bank accounts, document numbering, and terms & conditions.',
    };
  }
  return {
    section: 'Overview',
    title: 'Dashboard',
    description: 'GST BILLING SITE — Billing and financial management workspace.',
  };
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { companyDetails, invoices, quotations, customers, services } = useBilling();
  const { user, signOut } = useAuth();
  const { activeCompanyId, activeCompany, availableCompanies, switchCompany } = useCompany();
  const location = useLocation();
  const navigate = useNavigate();

  // Sidebar expansion & interaction states
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [isCompanySubmenuOpen, setIsCompanySubmenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Header search & account dropdown states
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // Sidebar stays expanded if hovered OR if an internal sidebar control/submenu is open OR on mobile drawer
  const isSidebarExpanded = isSidebarHovered || isCompanySubmenuOpen || isMobileMenuOpen;

  const pageMeta = useMemo(() => getPageMeta(location.pathname), [location.pathname]);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Global search results across Invoices, Quotations, Customers, Services
  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return null;

    const matchedInvoices = invoices
      .filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(q) ||
          (inv.customer?.companyName || '').toLowerCase().includes(q) ||
          (inv.customer?.name || '').toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchedQuotations = quotations
      .filter(
        (qtn) =>
          qtn.quotationNumber.toLowerCase().includes(q) ||
          (qtn.customer?.companyName || '').toLowerCase().includes(q) ||
          (qtn.customer?.name || '').toLowerCase().includes(q)
      )
      .slice(0, 3);

    const matchedCustomers = customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.companyName || '').toLowerCase().includes(q) ||
          (c.gstin || '').toLowerCase().includes(q) ||
          (c.phone || '').includes(q)
      )
      .slice(0, 3);

    const matchedServices = services
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.category || '').toLowerCase().includes(q) ||
          s.hsnSac.toLowerCase().includes(q)
      )
      .slice(0, 3);

    const totalCount =
      matchedInvoices.length +
      matchedQuotations.length +
      matchedCustomers.length +
      matchedServices.length;

    return {
      matchedInvoices,
      matchedQuotations,
      matchedCustomers,
      matchedServices,
      totalCount,
    };
  }, [globalSearch, invoices, quotations, customers, services]);

  const isNavItemActive = (item: NavItem) => {
    if (item.id === 'dashboard') {
      return location.pathname === '/' || location.pathname === appRoutes.dashboard;
    }
    if (item.matchPrefix) {
      return location.pathname.startsWith(item.matchPrefix);
    }
    return location.pathname === item.to;
  };

  return (
    <div className="h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900 font-sans overflow-hidden print:h-auto print:overflow-visible">
      {/* Mobile Top Header */}
      <div className="no-print md:hidden flex flex-col bg-white border-b border-slate-200 shrink-0 z-30">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle navigation drawer"
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-xs">
                {activeCompany.shortLabel.slice(0, 2)}
              </div>
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-wider text-blue-600">
                  GST BILLING SITE
                </span>
                <h1 className="font-bold text-xs text-slate-900 leading-tight truncate max-w-[160px]">
                  {companyDetails.name || activeCompany.name}
                </h1>
                <p className="text-[10px] text-slate-500 font-medium">{pageMeta.title}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {availableCompanies.map((comp) => {
              const isSelected = comp.id === activeCompanyId;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => switchCompany(comp.id)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {comp.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expandable Sidebar Navigation (Compact 76px -> Expanded 250px on Pointer Hover) */}
      <aside
        onMouseEnter={() => setIsSidebarHovered(true)}
        onMouseLeave={() => {
          setIsSidebarHovered(false);
          setIsCompanySubmenuOpen(false);
        }}
        aria-label="Primary Sidebar Navigation"
        className={`no-print fixed inset-y-0 left-0 z-40 md:static h-full md:h-screen shrink-0 bg-white border-r border-slate-200 flex flex-col transition-[width,transform] duration-250 ease-out select-none ${
          isMobileMenuOpen ? 'translate-x-0 w-[250px] shadow-2xl' : '-translate-x-full md:translate-x-0'
        } ${isSidebarExpanded ? 'md:w-[250px] md:shadow-lg md:shadow-slate-900/5' : 'md:w-[76px]'}`}
      >
        {/* Active Business Section (Fixed at Top) */}
        <div className="shrink-0 p-3.5 border-b border-slate-100 bg-white">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsCompanySubmenuOpen((prev) => !prev)}
              title={`${companyDetails.name || activeCompany.name} (${activeCompany.shortLabel})`}
              className="w-11 h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center font-extrabold text-xs shadow-xs shrink-0 transition-colors cursor-pointer"
            >
              {activeCompany.shortLabel}
            </button>

            <div
              className={`min-w-0 flex-1 transition-all duration-200 overflow-hidden ${
                isSidebarExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0 pointer-events-none'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                  GST BILLING SITE
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Active Business
                </span>
              </div>
              <h2
                className="font-bold text-xs text-slate-900 truncate mt-0.5"
                title={companyDetails.name}
              >
                {companyDetails.name}
              </h2>
              <p className="text-[10px] text-slate-500 truncate">
                GSTIN: <span className="font-mono">{companyDetails.gstin}</span>
              </p>
            </div>
          </div>

          {/* Interactive Company Switcher Pills (Visible when Sidebar is Expanded) */}
          <div
            className={`transition-all duration-200 overflow-hidden ${
              isSidebarExpanded ? 'mt-3 max-h-28 opacity-100' : 'max-h-0 opacity-0 pointer-events-none'
            }`}
          >
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
              {availableCompanies.map((comp) => {
                const isSelected = comp.id === activeCompanyId;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => {
                      switchCompany(comp.id);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-blue-600 shadow-2xs border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{comp.shortLabel}</span>
                    {isSelected && <Check className="w-3 h-3 text-blue-600 stroke-[2.5]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Navigation Menu (Scrolls Independently) */}
        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3.5 py-3 space-y-4 custom-scrollbar">
          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              {/* Section Heading */}
              <div
                className={`px-2 transition-all duration-200 overflow-hidden ${
                  isSidebarExpanded ? 'h-5 opacity-100 mb-1' : 'h-0 opacity-0 mb-0'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {section.title}
                </span>
              </div>

              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item);

                return (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    title={!isSidebarExpanded ? item.label : undefined}
                    className={`group relative flex items-center rounded-xl transition-all duration-200 ${
                      isSidebarExpanded ? 'px-2.5 py-2 gap-3' : 'justify-center p-0 w-11 h-11 mx-auto'
                    } ${
                      active
                        ? 'bg-blue-600 text-white font-semibold shadow-xs shadow-blue-600/20'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <div className="w-6 h-6 flex items-center justify-center shrink-0">
                      <Icon
                        className={`w-5 h-5 transition-colors ${
                          active ? 'text-white' : 'text-slate-500 group-hover:text-slate-900'
                        }`}
                      />
                    </div>

                    <span
                      className={`text-xs whitespace-nowrap transition-all duration-200 ${
                        isSidebarExpanded
                          ? 'opacity-100 translate-x-0'
                          : 'opacity-0 -translate-x-2 w-0 overflow-hidden pointer-events-none'
                      }`}
                    >
                      {item.label}
                    </span>

                    {/* Compact Mode Hover Tooltip */}
                    {!isSidebarExpanded && (
                      <span className="pointer-events-none absolute left-full ml-3 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50 shadow-md">
                        {item.label}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User Profile / Account Footer (Fixed at Bottom) */}
        <div className="shrink-0 p-3.5 border-t border-slate-100 bg-slate-50/60">
          {user && (
            <div className="flex items-center gap-2.5">
              <div
                title={user.email || 'Authenticated User'}
                className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200/80 flex items-center justify-center text-blue-700 font-bold text-xs shrink-0"
              >
                {user.email ? user.email.charAt(0).toUpperCase() : 'U'}
              </div>

              <div
                className={`min-w-0 flex-1 transition-all duration-200 overflow-hidden ${
                  isSidebarExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0 pointer-events-none'
                }`}
              >
                <p className="text-xs font-bold text-slate-800 truncate">{user.email}</p>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 mt-0.5 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-30 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Right Column: Top Application Header + Main Scrollable Workspace */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden print:h-auto print:overflow-visible">
        {/* Top Application Header */}
        <header className="no-print hidden md:flex items-center justify-between gap-4 px-6 lg:px-8 h-16 bg-white border-b border-slate-200 shrink-0 z-20">
          {/* Left: Breadcrumbs & Current Page Context */}
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 font-bold text-[10px] uppercase tracking-wider shrink-0">
                GST BILLING SITE
              </span>
              <span
                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]"
                title={companyDetails.name || activeCompany.name}
              >
                {activeCompany.shortLabel}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{pageMeta.section}</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-bold text-slate-900 truncate">{pageMeta.title}</span>
            </div>
          </div>

          {/* Center: Global Search Interface */}
          <div ref={searchContainerRef} className="relative flex-1 max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setIsSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setIsSearchOpen(true);
                }}
                placeholder="Search invoices, quotations, customers, machinery..."
                className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-slate-800 placeholder:text-slate-400 outline-none transition-all"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalSearch('');
                    setIsSearchOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Global Search Results Dropdown */}
            {isSearchOpen && searchResults && (
              <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50 max-h-96 overflow-y-auto custom-scrollbar">
                {searchResults.totalCount === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No matching records for &ldquo;<span className="font-semibold text-slate-800">{globalSearch}</span>&rdquo;
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {searchResults.matchedInvoices.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Invoices
                        </p>
                        {searchResults.matchedInvoices.map((inv) => (
                          <button
                            key={inv.id}
                            type="button"
                            onClick={() => {
                              navigate(appRoutes.invoice(inv.id));
                              setIsSearchOpen(false);
                              setGlobalSearch('');
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-blue-50/70 text-left transition-colors cursor-pointer"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900 font-mono">{inv.invoiceNumber}</p>
                              <p className="text-[11px] text-slate-500">
                                {inv.customer?.companyName || inv.customer?.name}
                              </p>
                            </div>
                            <span className="text-xs font-mono font-bold text-blue-600">
                              {formatCurrency(inv.grandTotal)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.matchedQuotations.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Quotations
                        </p>
                        {searchResults.matchedQuotations.map((qtn) => (
                          <button
                            key={qtn.id}
                            type="button"
                            onClick={() => {
                              navigate(appRoutes.quotation(qtn.id));
                              setIsSearchOpen(false);
                              setGlobalSearch('');
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-blue-50/70 text-left transition-colors cursor-pointer"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900 font-mono">{qtn.quotationNumber}</p>
                              <p className="text-[11px] text-slate-500">
                                {qtn.customer?.companyName || qtn.customer?.name}
                              </p>
                            </div>
                            <span className="text-xs font-mono font-bold text-slate-700">
                              {formatCurrency(qtn.grandTotal)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.matchedCustomers.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Customers
                        </p>
                        {searchResults.matchedCustomers.map((cust) => (
                          <button
                            key={cust.id}
                            type="button"
                            onClick={() => {
                              navigate(appRoutes.customer(cust.id));
                              setIsSearchOpen(false);
                              setGlobalSearch('');
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-blue-50/70 text-left transition-colors cursor-pointer"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                {cust.companyName || cust.name}
                              </p>
                              <p className="text-[11px] text-slate-500">{cust.city}</p>
                            </div>
                            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.matchedServices.length > 0 && (
                      <div className="p-2">
                        <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Services & Rates
                        </p>
                        {searchResults.matchedServices.map((srv) => (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() => {
                              navigate(appRoutes.services);
                              setIsSearchOpen(false);
                              setGlobalSearch('');
                            }}
                            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-blue-50/70 text-left transition-colors cursor-pointer"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">{srv.name}</p>
                              <p className="text-[11px] text-slate-500">
                                {srv.category} • SAC {srv.hsnSac}
                              </p>
                            </div>
                            <span className="text-xs font-mono font-semibold text-slate-700">
                              {formatCurrency(srv.defaultRate ?? srv.rate ?? 0)}/{srv.unit}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Contextual Actions, Company Switcher & Account Menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Quick Create Actions */}
            <NavLink
              to={appRoutes.newQuotation}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Quotation</span>
            </NavLink>

            <NavLink
              to={appRoutes.newInvoice}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-2xs transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>New Invoice</span>
            </NavLink>

            <div className="h-5 w-px bg-slate-200 mx-0.5" />

            {/* Header Company Context Switcher */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80">
              {availableCompanies.map((comp) => {
                const isSelected = comp.id === activeCompanyId;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => switchCompany(comp.id)}
                    title={`Switch to ${comp.name}`}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-blue-600 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {comp.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* User Account Menu */}
            {user && (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center">
                    {user.email ? user.email.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {isAccountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl py-2 z-50">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Signed in as
                      </p>
                      <p className="text-xs font-bold text-slate-900 truncate mt-0.5">{user.email}</p>
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-blue-700 bg-blue-50 px-2 py-1 rounded-lg border border-blue-100">
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-semibold truncate">{companyDetails.name}</span>
                      </div>
                    </div>

                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          navigate(appRoutes.settings);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-slate-400" />
                        <span>Company & GST Settings</span>
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          signOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Main Content Area (Scrolls Independently) */}
        <main className="flex-1 min-w-0 h-full p-4 md:p-8 overflow-y-auto print:overflow-visible print:p-0 custom-scrollbar">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>

      {/* Gemini AI Assistant */}
      <AskSjemAssistant />
    </div>
  );
};
