import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useBilling } from '../contexts/BillingContext';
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
  Receipt
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
  activeTab: string;
  onNavigate: (tab: string, param?: string) => void;
}

export const AppShell: React.FC<AppShellProps> = ({ children, activeTab, onNavigate }) => {
  const { user, signOut } = useAuth();
  const { companyDetails } = useBilling();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'invoices', label: 'Tax Invoices', icon: FileText },
    { id: 'new-invoice', label: 'Create Invoice', icon: PlusCircle },
    { id: 'customers', label: 'Clients / Billed To', icon: Users },
    { id: 'services', label: 'Services & Rates', icon: Truck },
    { id: 'reports', label: 'GSTR-1 & Reports', icon: BarChart3 },
    { id: 'settings', label: 'Company & Bank', icon: Settings },
  ];

  const handleNav = (tabId: string) => {
    onNavigate(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-neutral-100 text-neutral-900 font-sans">
      {/* Mobile Top Header */}
      <div className="no-print md:hidden flex items-center justify-between p-4 bg-white border-b border-neutral-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-amber-600 rounded-lg flex items-center justify-center text-white font-black text-sm">
            SJ
          </div>
          <div>
            <h1 className="font-extrabold text-sm text-neutral-900 leading-tight">{companyDetails.name}</h1>
            {companyDetails.tagline && (
              <p className="text-[10px] text-amber-700 font-semibold uppercase tracking-wider">{companyDetails.tagline}</p>
            )}
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-neutral-600 rounded-lg hover:bg-neutral-100"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Sidebar for Desktop */}
      <aside
        className={`no-print fixed md:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-neutral-200 flex flex-col justify-between transform transition-transform duration-200 md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5">
          {/* Logo / Header */}
          <div className="flex items-center gap-3 pb-5 border-b border-neutral-100">
            <div className="w-10 h-10 bg-amber-600 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-xs shadow-amber-600/30">
              <HardHat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm text-neutral-900 tracking-tight leading-tight">{companyDetails.name}</h1>
              {companyDetails.tagline && (
                <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">{companyDetails.tagline}</p>
              )}
            </div>
          </div>

          <div className="mt-3 p-2 bg-amber-50/60 rounded-xl border border-amber-200/50">
            <div className="text-[10px] text-neutral-500 font-medium uppercase">GSTIN Registered</div>
            <div className="font-mono text-xs font-bold text-amber-900">{companyDetails.gstin}</div>
          </div>

          {/* Navigation Links */}
          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-amber-600 text-white shadow-xs shadow-amber-600/20'
                      : 'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-neutral-400'}`} />
                  <span>{item.label}</span>
                </button>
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
