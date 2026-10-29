import React, { useEffect, useRef, useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { QuotationStatus } from '../types';
import { QuotationPreview } from '../components/QuotationPreview';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { createDocumentId } from '../utils/createDocumentId';
import { generateInvoiceNumber } from '../utils/invoiceNumber';
import { formatCompanyInvoiceNumber, getFallbackNextSequence } from '../utils/companyNumbering';
import { canTransitionQuotationStatus, getQuotationStatusOptions, isQuotationConverted } from '../utils/quotationStatus';
import { getTodayDateString } from '../utils/date';
import { appRoutes } from '../utils/routes';
import { ArrowLeft, ArrowRightLeft, Copy, Edit, Loader2, Printer, Trash2 } from 'lucide-react';

interface QuotationDetailPageProps {
  quotationId: string;
  onNavigate: (path: string) => void;
  initialAction?: 'print' | 'convert';
}

export const QuotationDetailPage: React.FC<QuotationDetailPageProps> = ({ quotationId, onNavigate, initialAction }) => {
  const {
    quotations,
    invoices,
    companyDetails,
    isQuotationsLoading,
    getCustomerById,
    updateQuotation,
    deleteQuotation,
    convertQuotationToInvoice,
    allocateDocumentNumber,
  } = useBilling();
  const { showToast } = useToast();
  const quotation = quotations.find((item) => item.id === quotationId);
  const customer = quotation?.customer || (quotation?.customerId ? getCustomerById(quotation.customerId) : undefined);
  const isConverted = quotation ? isQuotationConverted(quotation) : false;
  const initialActionHandledRef = useRef(false);
  const statusUpdatingRef = useRef(false);
  const deletingRef = useRef(false);
  const convertingRef = useRef(false);
  const conversionOperationIdRef = useRef<string | null>(null);
  const conversionInvoiceNumberRef = useRef<string | null>(null);
  const conversionHandlerCountRef = useRef(0);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showConvertConfirm, setShowConvertConfirm] = useState(false);
  const [convertedInvoice, setConvertedInvoice] = useState<{ id: string; invoiceNumber: string } | null>(null);

  const handlePrint = () => {
    if (!quotation || !customer) {
      showToast('Quotation details are still loading', 'info');
      return;
    }
    const printable = document.getElementById(`quotation-a4-${quotation.id}`);
    if (!printable) {
      showToast('Quotation preview is not ready to print', 'error');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }
    const styleNodes = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'));
    const stylesHtml = styleNodes.map((node) => node.outerHTML).join('\n');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Quotation ${quotation.quotationNumber}</title><style>@page{size:A4 portrait;margin:12mm}</style>${stylesHtml}</head><body>${printable.outerHTML.replace(/<!--.*?-->/gs, '')}</body></html>`;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    window.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 250);
  };

  useEffect(() => {
    if (initialActionHandledRef.current || isQuotationsLoading || !quotation || !customer || !initialAction) return;
    initialActionHandledRef.current = true;
    if (initialAction === 'print') handlePrint();
    if (initialAction === 'convert' && !isQuotationConverted(quotation)) setShowConvertConfirm(true);
  }, [initialAction, isQuotationsLoading, quotation, customer]);

  const handleStatusChange = async (status: QuotationStatus) => {
    if (!quotation || statusUpdatingRef.current || isQuotationConverted(quotation)) return;
    if (!canTransitionQuotationStatus(quotation.status, status)) {
      showToast(`Cannot change quotation status from ${quotation.status} to ${status}`, 'error');
      return;
    }
    statusUpdatingRef.current = true;
    setIsUpdatingStatus(true);
    try {
      await updateQuotation(quotation.id, { status });
      showToast('Quotation status updated', 'success');
    } catch (error) {
      console.error('Failed to update quotation status:', error);
      showToast('Failed to update quotation status', 'error');
    } finally {
      statusUpdatingRef.current = false;
      setIsUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!quotation || deletingRef.current) return;
    deletingRef.current = true;
    setIsDeleting(true);
    try {
      await deleteQuotation(quotation.id);
      showToast('Quotation deleted', 'success');
      onNavigate(appRoutes.quotations);
    } catch (error) {
      console.error('Failed to delete quotation:', error);
      showToast('Failed to delete quotation', 'error');
    } finally {
      deletingRef.current = false;
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleConvert = async () => {
    const operationId = conversionOperationIdRef.current || createDocumentId('inv');
    conversionOperationIdRef.current = operationId;
    conversionHandlerCountRef.current += 1;
    if (import.meta.env.DEV) {
      console.log('[Quotation Convert]', {
        quotationId,
        operationId,
        handlerInvocationCount: conversionHandlerCountRef.current,
        timestamp: new Date().toISOString(),
      });
    }
    if (!quotation || convertingRef.current) return;
    const existingInvoiceId = quotation.convertedToInvoiceId || quotation.convertedInvoiceId;
    if (isQuotationConverted(quotation) && existingInvoiceId) {
      onNavigate(appRoutes.invoice(existingInvoiceId));
      return;
    }
    if (isQuotationConverted(quotation)) return;

    convertingRef.current = true;
    setIsConverting(true);
    try {
      const targetCompany = quotation.companyId || 'sjem';
      const defaultPrefix = quotation.companySnapshot?.invoicePrefix || companyDetails.invoicePrefix || (targetCompany === 'mnts' ? 'MNTS' : 'SJEM');
      let invoiceNumber = conversionInvoiceNumberRef.current;
      if (!invoiceNumber) {
        try {
          const todayDate = getTodayDateString();
          invoiceNumber = await allocateDocumentNumber('invoice', targetCompany, todayDate);
        } catch {
          const todayDate = getTodayDateString();
          invoiceNumber = formatCompanyInvoiceNumber(defaultPrefix, getFallbackNextSequence(invoices, targetCompany, 'invoice', todayDate), todayDate);
        }
      }
      conversionInvoiceNumberRef.current = invoiceNumber;
      const invoice = await convertQuotationToInvoice(quotation.id, operationId, invoiceNumber);
      setConvertedInvoice({ id: invoice.id, invoiceNumber: invoice.invoiceNumber });
      setShowConvertConfirm(false);
      showToast('Quotation converted successfully.', 'success');
    } catch (error) {
      console.error('Failed to convert quotation:', error);
      showToast('Failed to convert quotation to invoice', 'error');
    } finally {
      convertingRef.current = false;
      setIsConverting(false);
    }
  };

  if (isQuotationsLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-amber-600" /></div>;
  }

  if (!quotation) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Quotation not found.</p>
        <button type="button" onClick={() => onNavigate(appRoutes.quotations)} className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl">Back to Quotations</button>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Customer details for this quotation are unavailable.</p>
        <button type="button" onClick={() => onNavigate(appRoutes.quotations)} className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl">Back to Quotations</button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => onNavigate(appRoutes.quotations)} className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer"><ArrowLeft className="w-5 h-5" /></button>
          <div>
            <h1 className="text-xl font-black text-neutral-900 tracking-tight">Quotation {quotation.quotationNumber}</h1>
            <p className="text-xs text-neutral-500">Billed to {customer.companyName || customer.name}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-bold rounded-xl border border-neutral-200 bg-white">
            <span>Status</span>
            <select value={isConverted ? 'CONVERTED' : quotation.status} disabled={isUpdatingStatus || isConverted} onChange={(event) => void handleStatusChange(event.target.value as QuotationStatus)} className="bg-transparent outline-none">
              {getQuotationStatusOptions(isConverted ? 'CONVERTED' : quotation.status).map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <button onClick={handlePrint} className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl cursor-pointer"><Printer className="w-4 h-4" />Print / PDF</button>
          {!isConverted && <button onClick={() => onNavigate(appRoutes.editQuotation(quotation.id))} className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold rounded-xl border border-neutral-200 cursor-pointer"><Edit className="w-4 h-4" />Edit</button>}
          <button onClick={() => onNavigate(appRoutes.duplicateQuotation(quotation.id))} className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold rounded-xl border border-neutral-200 cursor-pointer"><Copy className="w-4 h-4" />Duplicate</button>
          {!isConverted && <button onClick={() => setShowConvertConfirm(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl cursor-pointer"><ArrowRightLeft className="w-4 h-4" />Convert to Invoice</button>}
          <button onClick={() => setShowDeleteConfirm(true)} className="p-2 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer" title="Delete quotation"><Trash2 className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Official A4 Quotation Preview with immutable companySnapshot preference */}
      <QuotationPreview quotation={quotation} company={quotation.companySnapshot || companyDetails} />

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Quotation"
        message={`Are you sure you want to permanently delete quotation ${quotation.quotationNumber}? Related invoices, customers, and services will not be changed.`}
        confirmLabel={isDeleting ? 'Deleting...' : 'Delete Quotation'}
        isDestructive
        onConfirm={handleDelete}
        onCancel={() => { if (!isDeleting) setShowDeleteConfirm(false); }}
      />
      <ConfirmDialog
        isOpen={showConvertConfirm}
        title="Convert Quotation to Invoice"
        message="Convert this quotation to an invoice? A new invoice will be created using the quotation details."
        confirmLabel={isConverting ? 'Converting...' : 'Convert to Invoice'}
        onConfirm={handleConvert}
        onCancel={() => { if (!isConverting) setShowConvertConfirm(false); }}
      />
      <ConfirmDialog
        isOpen={!!convertedInvoice}
        title="Quotation converted successfully"
        message={convertedInvoice ? `Invoice ${convertedInvoice.invoiceNumber} was created.` : 'The invoice was created.'}
        confirmLabel="View Invoice"
        cancelLabel="Close"
        onConfirm={() => convertedInvoice && onNavigate(appRoutes.invoice(convertedInvoice.id))}
        onCancel={() => setConvertedInvoice(null)}
      />
    </div>
  );
};
