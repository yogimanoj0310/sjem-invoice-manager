export const appRoutes = {
  login: '/login',
  dashboard: '/dashboard',
  invoices: '/invoices',
  newInvoice: '/invoices/new',
  editInvoice: (id: string) => `/invoices/${id}/edit`,
  invoice: (id: string) => `/invoices/${id}`,
  quotations: '/quotations',
  newQuotation: '/quotations/new',
  editQuotation: (id: string) => `/quotations/${id}/edit`,
  quotation: (id: string) => `/quotations/${id}`,
  customers: '/customers',
  customer: (id: string) => `/customers/${id}`,
  services: '/services',
  payments: '/payments',
  reports: '/reports',
  settings: '/settings',
} as const;

export function getPathForPageId(page: string, param?: string): string {
  switch (page) {
    case 'dashboard':
      return appRoutes.dashboard;
    case 'invoices':
      return appRoutes.invoices;
    case 'new-invoice':
      return param ? appRoutes.editInvoice(param) : appRoutes.newInvoice;
    case 'invoice-detail':
      return param ? appRoutes.invoice(param) : appRoutes.invoices;
    case 'quotations':
      return appRoutes.quotations;
    case 'new-quotation':
      return param ? appRoutes.editQuotation(param) : appRoutes.newQuotation;
    case 'quotation-detail':
      return param ? appRoutes.quotation(param) : appRoutes.quotations;
    case 'customers':
      return appRoutes.customers;
    case 'customer-detail':
      return param ? appRoutes.customer(param) : appRoutes.customers;
    case 'services':
      return appRoutes.services;
    case 'payments':
      return appRoutes.payments;
    case 'reports':
      return appRoutes.reports;
    case 'settings':
      return appRoutes.settings;
    default:
      return appRoutes.dashboard;
  }
}

export function getPageIdForPathname(pathname: string): string {
  if (pathname === '/' || pathname === appRoutes.dashboard) return 'dashboard';
  if (pathname === appRoutes.newInvoice || /^\/invoices\/[^/]+\/edit$/.test(pathname)) return 'new-invoice';
  if (pathname.startsWith('/invoices/')) return 'invoice-detail';
  if (pathname === appRoutes.invoices) return 'invoices';
  if (pathname === appRoutes.newQuotation || /^\/quotations\/[^/]+\/edit$/.test(pathname)) return 'new-quotation';
  if (pathname.startsWith('/quotations/')) return 'quotation-detail';
  if (pathname === appRoutes.quotations) return 'quotations';
  if (pathname.startsWith('/customers/')) return 'customer-detail';
  if (pathname === appRoutes.customers) return 'customers';
  if (pathname === appRoutes.services) return 'services';
  if (pathname === appRoutes.payments) return 'payments';
  if (pathname === appRoutes.reports) return 'reports';
  if (pathname === appRoutes.settings) return 'settings';
  return 'dashboard';
}
