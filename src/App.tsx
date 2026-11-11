import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BillingProvider, useBilling } from './contexts/BillingContext';
import { CompanyProvider } from './contexts/CompanyContext';
import { ToastProvider } from './contexts/ToastContext';
import { AppShell } from './layouts/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { NewInvoicePage } from './pages/NewInvoicePage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { NewQuotationPage } from './pages/NewQuotationPage';
import { QuotationDetailPage } from './pages/QuotationDetailPage';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { Loader2 } from 'lucide-react';
import { appRoutes, getPathForPageId } from './utils/routes';

function EditInvoiceRoute({ onNavigate }: { onNavigate: (page: string, param?: string) => void }) {
  const { id } = useParams<{ id: string }>();
  return <NewInvoicePage editId={id} onNavigate={onNavigate} />;
}

function InvoiceDetailRoute({ onNavigate }: { onNavigate: (page: string, param?: string) => void }) {
  const { id } = useParams<{ id: string }>();
  return <InvoiceDetailPage invoiceId={id} onNavigate={onNavigate} />;
}

function EditQuotationRoute({ onNavigate }: { onNavigate: (page: string, param?: string) => void }) {
  const { id } = useParams<{ id: string }>();
  return <NewQuotationPage editId={id} onNavigate={onNavigate} />;
}

function QuotationDetailRoute({ onNavigate }: { onNavigate: (page: string, param?: string) => void }) {
  const { id } = useParams<{ id: string }>();
  return <QuotationDetailPage quotationId={id} onNavigate={onNavigate} />;
}

function CustomerDetailRoute({ onNavigate }: { onNavigate: (page: string, param?: string) => void }) {
  const { id } = useParams<{ id: string }>();
  return <CustomerDetailPage customerId={id} onNavigate={onNavigate} />;
}

function AuthenticatedApp() {
  const { isLoading } = useBilling();
  const navigate = useNavigate();

  const handleNavigate = (page: string, param?: string) => {
    navigate(getPathForPageId(page, param));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-sm font-medium">Loading GST BILLING SITE workspace...</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to={appRoutes.dashboard} replace />} />
        <Route path="/dashboard" element={<DashboardPage onNavigate={handleNavigate} />} />
        <Route path="/invoices" element={<InvoicesPage onNavigate={handleNavigate} />} />
        <Route path="/invoices/new" element={<NewInvoicePage onNavigate={handleNavigate} />} />
        <Route path="/invoices/:id/edit" element={<EditInvoiceRoute onNavigate={handleNavigate} />} />
        <Route path="/invoices/:id" element={<InvoiceDetailRoute onNavigate={handleNavigate} />} />
        <Route path="/quotations" element={<QuotationsPage onNavigate={handleNavigate} />} />
        <Route path="/quotations/new" element={<NewQuotationPage onNavigate={handleNavigate} />} />
        <Route path="/quotations/:id/edit" element={<EditQuotationRoute onNavigate={handleNavigate} />} />
        <Route path="/quotations/:id" element={<QuotationDetailRoute onNavigate={handleNavigate} />} />
        <Route path="/customers" element={<CustomersPage onNavigate={handleNavigate} />} />
        <Route path="/customers/:id" element={<CustomerDetailRoute onNavigate={handleNavigate} />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/payments" element={<PaymentsPage onNavigate={handleNavigate} />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/login" element={<Navigate to={appRoutes.dashboard} replace />} />
        <Route path="*" element={<Navigate to={appRoutes.dashboard} replace />} />
      </Routes>
    </AppShell>
  );
}

function AppGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold">Initializing GST BILLING SITE...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to={appRoutes.login} replace />} />
      </Routes>
    );
  }

  return (
    <BillingProvider>
      <CompanyProvider>
        <AuthenticatedApp />
      </CompanyProvider>
    </BillingProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppGate />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
export default App;
