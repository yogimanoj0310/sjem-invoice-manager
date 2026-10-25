const encodeRouteParam = (value: string) => encodeURIComponent(value);

export const appRoutes = {
  dashboard: '/',
  invoices: '/invoices',
  newInvoice: '/invoices/new',
  invoice: (invoiceId: string) => `/invoices/${encodeRouteParam(invoiceId)}`,
  editInvoice: (invoiceId: string) => `/invoices/${encodeRouteParam(invoiceId)}/edit`,
  customers: '/customers',
  customer: (customerId: string) => `/customers/${encodeRouteParam(customerId)}`,
  services: '/services',
  quotations: '/quotations',
  newQuotation: '/quotations/new',
  quotation: (quotationId: string) => `/quotations/${encodeRouteParam(quotationId)}`,
  editQuotation: (quotationId: string) => `/quotations/${encodeRouteParam(quotationId)}/edit`,
  duplicateQuotation: (quotationId: string) => `/quotations/new?duplicate=${encodeRouteParam(quotationId)}`,
  printQuotation: (quotationId: string) => `/quotations/${encodeRouteParam(quotationId)}?action=print`,
  convertQuotation: (quotationId: string) => `/quotations/${encodeRouteParam(quotationId)}?action=convert`,
  reports: '/reports',
  settings: '/settings',
};