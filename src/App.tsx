import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { BillingProvider } from './contexts/BillingContext';
import { AppShell } from './layouts/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { NewInvoicePage } from './pages/NewInvoicePage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AskSjemAssistant } from './components/AskSjemAssistant';
import { Loader2 } from 'lucide-react';

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [currentParam, setCurrentParam] = useState<string | undefined>(undefined);

  const handleNavigate = (tab: string, param?: string) => {
    setActiveTab(tab);
    setCurrentParam(param);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
          <p className="text-xs font-semibold text-neutral-600">Initializing SAI JYOTHI EARTH MOVERS...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <BillingProvider>
      <AppShell activeTab={activeTab} onNavigate={handleNavigate}>
        {activeTab === 'dashboard' && <DashboardPage onNavigate={handleNavigate} />}
        {activeTab === 'invoices' && <InvoicesPage onNavigate={handleNavigate} />}
        {activeTab === 'new-invoice' && <NewInvoicePage onNavigate={handleNavigate} />}
        {activeTab === 'edit-invoice' && <NewInvoicePage invoiceId={currentParam} onNavigate={handleNavigate} />}
        {activeTab === 'invoice-detail' && (
          <InvoiceDetailPage invoiceId={currentParam || ''} onNavigate={handleNavigate} />
        )}
        {activeTab === 'customers' && <CustomersPage onNavigate={handleNavigate} />}
        {activeTab === 'customer-detail' && (
          <CustomerDetailPage customerId={currentParam || ''} onNavigate={handleNavigate} />
        )}
        {activeTab === 'services' && <ServicesPage onNavigate={handleNavigate} />}
        {activeTab === 'reports' && <ReportsPage />}
        {activeTab === 'settings' && <SettingsPage />}
      </AppShell>
      <AskSjemAssistant />
    </BillingProvider>
  );
};

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
