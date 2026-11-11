import React, { useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { QuotationPreview } from '../components/QuotationPreview';
import { StatusBadge } from '../components/ui/StatusBadge';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatDate } from '../utils/date';
import { QuotationStatus } from '../types';
import {
  ArrowLeft,
  Printer,
  Edit3,
  Trash2,
  ArrowRightLeft,
  Copy,
  Send,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';

interface QuotationDetailPageProps {
  quotationId?: string;
  onNavigate: (page: string, id?: string) => void;
}

export const QuotationDetailPage: React.FC<QuotationDetailPageProps> = ({
  quotationId,
  onNavigate,
}) => {
  const {
    quotations,
    companyDetails,
    updateQuotation,
    deleteQuotation,
    addQuotation,
    convertQuotationToInvoice,
    updateCompanyDetails,
  } = useBilling();
  const { showToast } = useToast();

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showConvertConfirm, setShowConvertConfirm] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const quotation = quotationId
    ? quotations.find((q) => q.id === quotationId)
    : undefined;

  if (!quotation) {
    return (
      <div className="p-12 text-center bg-white rounded-2xl border border-slate-200">
        <p className="text-slate-600 font-semibold">Quotation not found.</p>
        <button
          onClick={() => onNavigate('quotations')}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-xl cursor-pointer"
        >
          Back to Quotations
        </button>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const handleStatusChange = async (newStatus: QuotationStatus) => {
    setIsBusy(true);
    try {
      await updateQuotation(quotation.id, { status: newStatus });
      showToast(`Quotation marked as ${newStatus}`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Error updating status', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDuplicate = async () => {
    setIsBusy(true);
    try {
      const prefix = companyDetails.quotationPrefix || 'SJEM/QTN/26-27/';
      const nextNum = quotations.length + 1;
      const newNumber = prefix.endsWith('/')
        ? `${prefix}${String(nextNum).padStart(3, '0')}`
        : `${prefix}/${String(nextNum).padStart(3, '0')}`;

      const newId = await addQuotation({
        quotationNumber: newNumber,
        quotationDate: new Date().toISOString().split('T')[0],
        validUntil: quotation.validUntil,
        status: 'DRAFT',
        customerId: quotation.customerId,
        customer: quotation.customer,
        placeOfSupply: quotation.placeOfSupply,
        placeOfSupplyCode: quotation.placeOfSupplyCode,
        companySnapshot: companyDetails,
        items: quotation.items,
        subtotal: quotation.subtotal,
        totalTaxableAmount: quotation.totalTaxableAmount,
        cgst: quotation.cgst,
        sgst: quotation.sgst,
        igst: quotation.igst,
        totalGst: quotation.totalGst,
        roundOff: quotation.roundOff,
        grandTotal: quotation.grandTotal,
        amountInWords: quotation.amountInWords,
        notes: quotation.notes,
        termsAndConditions: quotation.termsAndConditions,
      });

      showToast(`Duplicated as ${newNumber}`, 'success');
      onNavigate('quotation-detail', newId);
    } catch (err: any) {
      showToast(err?.message || 'Failed to duplicate quotation', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmConvert = async () => {
    setIsBusy(true);
    try {
      const convertedInvoice = await convertQuotationToInvoice(quotation.id);
      showToast(`Converted to Invoice ${convertedInvoice.invoiceNumber}!`, 'success');
      setShowConvertConfirm(false);
      onNavigate('invoice-detail', convertedInvoice.id);
    } catch (err: any) {
      showToast(err?.message || 'Failed to convert quotation', 'error');
      setShowConvertConfirm(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    setIsBusy(true);
    try {
      await deleteQuotation(quotation.id);
      showToast(`Quotation ${quotation.quotationNumber} deleted`, 'info');
      setShowDeleteConfirm(false);
      onNavigate('quotations');
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete quotation', 'error');
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Action Header (Hidden in Print) */}
      <div className="no-print bg-white p-4 sm:p-5 rounded-xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('quotations')}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-bold text-slate-900 font-mono">
                {quotation.quotationNumber}
              </h1>
              <StatusBadge status={quotation.status} />
            </div>
            <p className="text-xs text-slate-500">
              Dated {formatDate(quotation.quotationDate)} for{' '}
              <span className="font-semibold text-slate-700">
                {quotation.customer?.companyName || quotation.customer?.name}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quotation.status === 'DRAFT' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleStatusChange('SENT')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-xl cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Mark Sent</span>
            </button>
          )}

          {(quotation.status === 'DRAFT' || quotation.status === 'SENT') && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleStatusChange('ACCEPTED')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-xl cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Accepted</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleStatusChange('REJECTED')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-xl cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
            </>
          )}

          {quotation.status !== 'CONVERTED' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setShowConvertConfirm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Convert to Tax Invoice</span>
            </button>
          ) : (
            quotation.convertedInvoiceId && (
              <button
                type="button"
                onClick={() => onNavigate('invoice-detail', quotation.convertedInvoiceId)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-xl transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>View Invoice ({quotation.convertedInvoiceNumber || 'Linked'})</span>
              </button>
            )
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>

          {quotation.status !== 'CONVERTED' && (
            <button
              type="button"
              onClick={() => onNavigate('new-quotation', quotation.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Printable A4 Quotation Document */}
      <QuotationPreview quotation={quotation} company={companyDetails} />

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Quotation"
        message={`Are you sure you want to delete quotation ${quotation.quotationNumber}?`}
        confirmLabel="Delete"
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <ConfirmDialog
        isOpen={showConvertConfirm}
        title="Convert Quotation to Tax Invoice"
        message={`Convert quotation ${quotation.quotationNumber} into a new GST Tax Invoice?`}
        confirmLabel="Convert Now"
        isDestructive={false}
        onConfirm={handleConfirmConvert}
        onCancel={() => setShowConvertConfirm(false)}
      />
    </div>
  );
};
