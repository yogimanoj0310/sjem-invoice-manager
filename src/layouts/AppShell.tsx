import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useBilling } from '../contexts/BillingContext';
import { NavLink, useLocation } from 'react-router-dom';
import { appRoutes } from '../utils/routes';
// Company name and tagline are sourced exclusively from Firestore-backed companyDetails
import { 
  LayoutDashboard, 
  FileText, 
  PlusCircle, 
  Users, 
  Truck, 
  BarChart3, 
  Settings, 
  LogOut, 
  Menu, 
  X,
  HardHat,
  Receipt,
  AlertTriangle
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { user, signOut } = useAuth();
  const {
    activeCompanyId,
    activeCompany,
    availableCompanies,
    switchCompany,
    companyDetails,
    isCompanySetupComplete,
  } = useBilling();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { path: appRoutes.dashboard, label: 'Dashboard', icon: LayoutDashboard },
    { path: appRoutes.invoices, label: 'Tax Invoices', icon: FileText },
    { path: appRoutes.quotations, label: 'Quotations', icon: Receipt },
    { path: appRoutes.newInvoice, label: 'Create Invoice', icon: PlusCircle },
    { path: appRoutes.customers, label: 'Clients / Billed To', icon: Users },
    { path: appRoutes.services, label: 'Services & Rates', icon: Truck },
    { path: appRoutes.reports, label: 'GSTR-1 & Reports', icon: BarChart3 },
    { path: appRoutes.settings, label: 'Company & Bank', icon: Settings },
  ];

  const handleNav = () => {
    setMobileMenuOpen(false);
  };

  const isSetupComplete = isCompanySetupComplete(companyDetails);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-neutral-100 text-neutral-900 font-sans">
      {/* Mobile Top Header */}
      <div className="no-print md:hidden flex flex-col bg-white border-b border-neutral-200">
        <div className="flex items-center justify-between p-3.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-amber-600 rounded-lg flex items-center justify-center text-white font-black text-xs">
              {activeCompanyId === 'mnts' ? 'MN' : 'SJ'}
            </div>
            <div>
              <h1 className="font-extrabold text-xs text-neutral-900 leading-tight">
                {companyDetails.name || activeCompany.name}
              </h1>
              <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded ${
                isSetupComplete
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/50'
                  : 'bg-amber-50 text-amber-700 border border-amber-200/50'
              }`}>
                {isSetupComplete ? 'ACTIVE' : 'SETUP INCOMPLETE'}
              </span>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-neutral-600 rounded-lg hover:bg-neutral-100"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
        {/* Mobile Quick Company Switcher */}
        <div className="grid grid-cols-2 gap-1.5 px-3 pb-2.5">
          {availableCompanies.map((comp) => {
            const isSelected = comp.id === activeCompanyId;
            return (
              <button
                key={comp.id}
                type="button"
                onClick={() => switchCompany(comp.id)}
                className={`py-1.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer ${
                  isSelected
                    ? 'bg-amber-600 text-white shadow-xs font-black'
                    : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                }`}
              >
                {comp.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sidebar for Desktop */}
      <aside
        className={`no-print fixed md:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-neutral-200 flex flex-col justify-between transform transition-transform duration-200 md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5">
          {/* Company Switcher Section */}
          <div className="pb-4 border-b border-neutral-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Active Business</span>
              <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md ${
                isSetupComplete
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                  : 'bg-amber-50 text-amber-700 border border-amber-200/60'
              }`}>
                {isSetupComplete ? 'ACTIVE' : 'SETUP INCOMPLETE'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-100 rounded-xl">
              {availableCompanies.map((comp) => {
                const isSelected = comp.id === activeCompanyId;
                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => switchCompany(comp.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-white text-neutral-900 shadow-xs border border-neutral-200/80 font-black'
                        : 'text-neutral-500 hover:text-neutral-800 hover:bg-neutral-200/50'
                    }`}
                  >
                    <span>{comp.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Company Name & GSTIN Banner */}
            <div className="mt-3 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-600 flex items-center justify-center text-white font-black text-xs shrink-0 shadow-xs">
                {activeCompanyId === 'mnts' ? 'MN' : 'SJ'}
              </div>
              <div className="overflow-hidden">
                <h1 className="font-extrabold text-xs text-neutral-900 tracking-tight leading-tight truncate">
                  {companyDetails.name || activeCompany.name}
                </h1>
                <p className="text-[10px] font-mono text-neutral-500 truncate">
                  {companyDetails.gstin ? `GST: ${companyDetails.gstin}` : 'GSTIN Pending'}
                </p>
              </div>
            </div>

            {!isSetupComplete && (
              <NavLink
                to={appRoutes.settings}
                onClick={handleNav}
                className="mt-2.5 block p-2 bg-amber-50 rounded-xl border border-amber-200/70 text-amber-800 text-[10px] font-medium hover:bg-amber-100/70 transition-colors"
              >
                <div className="font-bold flex items-center gap-1 text-amber-900">
                  <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                  <span>Setup Incomplete</span>
                </div>
                <div className="mt-0.5 text-neutral-600">Click to enter GSTIN & bank details</div>
              </NavLink>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isInvoiceListActive = item.path === appRoutes.invoices &&
                (pathname === appRoutes.invoices || (pathname.startsWith(`${appRoutes.invoices}/`) && pathname !== appRoutes.newInvoice));
              const isSectionActive = [appRoutes.quotations, appRoutes.customers].includes(item.path) &&
                (pathname === item.path || pathname.startsWith(`${item.path}/`));
              const isActive = isInvoiceListActive || isSectionActive || pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={handleNav}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-amber-600 text-white shadow-xs shadow-amber-600/20'
                      : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-neutral-400'}`} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User profile & Logout */}
        <div className="p-4 border-t border-neutral-100 bg-neutral-50/50">
          <div className="flex items-center justify-between">
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-neutral-900 truncate">
                {companyDetails.proprietor || 'Admin'}
              </p>
              <p className="text-[10px] text-neutral-500 truncate">
                {user?.email || 'Logged in'}
              </p>
            </div>
            <button
              onClick={() => signOut()}
              className="p-2 text-neutral-400 hover:text-rose-600 rounded-lg hover:bg-neutral-100 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 p-4 md:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};
