import React from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { BillingProvider, useBilling } from './contexts/BillingContext';
import { AppShell } from './layouts/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { InvoicesPage } from './pages/InvoicesPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { NewQuotationPage } from './pages/NewQuotationPage';
import { QuotationDetailPage } from './pages/QuotationDetailPage';
import { NewInvoicePage } from './pages/NewInvoicePage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { ServicesPage } from './pages/ServicesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AskSjemAssistant } from './components/AskSjemAssistant';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();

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

  return <AuthenticatedApplication />;
};

const AuthenticatedApplication: React.FC = () => {
  const navigate = useNavigate();
  const handleNavigate = (path: string) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <BillingProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage onNavigate={handleNavigate} />} />
          <Route path="/invoices" element={<InvoicesPage onNavigate={handleNavigate} />} />
          <Route path="/invoices/new" element={<NewInvoicePage onNavigate={handleNavigate} />} />
          <Route path="/invoices/:invoiceId/edit" element={<InvoiceEditRoute onNavigate={handleNavigate} />} />
          <Route path="/invoices/:invoiceId" element={<InvoiceDetailRoute onNavigate={handleNavigate} />} />
          <Route path="/customers" element={<CustomersPage onNavigate={handleNavigate} />} />
          <Route path="/customers/:customerId" element={<CustomerDetailRoute onNavigate={handleNavigate} />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/quotations" element={<QuotationsPage onNavigate={handleNavigate} />} />
          <Route path="/quotations/new" element={<QuotationFormRoute onNavigate={handleNavigate} />} />
          <Route path="/quotations/:quotationId/edit" element={<QuotationFormRoute onNavigate={handleNavigate} />} />
          <Route path="/quotations/:quotationId" element={<QuotationDetailRoute onNavigate={handleNavigate} />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <AskSjemAssistant />
    </BillingProvider>
  );
};

const InvoiceEditRoute: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { invoiceId } = useParams();
  const { isInvoicesLoading } = useBilling();
  if (isInvoicesLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-amber-600" /></div>;
  }
  return <NewInvoicePage key={invoiceId || 'new'} invoiceId={invoiceId} onNavigate={onNavigate} />;
};

const InvoiceDetailRoute: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { invoiceId = '' } = useParams();
  const { isInvoicesLoading } = useBilling();
  if (isInvoicesLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-amber-600" /></div>;
  }
  return <InvoiceDetailPage key={invoiceId} invoiceId={invoiceId} onNavigate={onNavigate} />;
};

const CustomerDetailRoute: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { customerId = '' } = useParams();
  return <CustomerDetailPage key={customerId} customerId={customerId} onNavigate={onNavigate} />;
};

const QuotationFormRoute: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { quotationId } = useParams();
  const [searchParams] = useSearchParams();
  const duplicateQuotationId = searchParams.get('duplicate') || undefined;
  const { isQuotationsLoading } = useBilling();
  if ((quotationId || duplicateQuotationId) && isQuotationsLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-amber-600" /></div>;
  }
  return (
    <NewQuotationPage
      key={`${quotationId || 'new'}:${duplicateQuotationId || ''}`}
      quotationId={quotationId}
      duplicateQuotationId={duplicateQuotationId}
      onNavigate={onNavigate}
    />
  );
};

const QuotationDetailRoute: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { quotationId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const action = searchParams.get('action');
  const initialAction = action === 'print' || action === 'convert' ? action : undefined;
  return (
    <QuotationDetailPage
      key={`${quotationId}:${initialAction || ''}`}
      quotationId={quotationId}
      onNavigate={onNavigate}
      initialAction={initialAction}
    />
  );
};

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
