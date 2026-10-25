import React, { useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { InvoicePreview } from '../components/InvoicePreview';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { appRoutes } from '../utils/routes';
import { ArrowLeft, CheckCircle2, Clock, Trash2, Printer, Pencil } from 'lucide-react';

interface InvoiceDetailPageProps {
  invoiceId: string;
  onNavigate: (path: string) => void;
}

export const InvoiceDetailPage: React.FC<InvoiceDetailPageProps> = ({ invoiceId, onNavigate }) => {
  const { getInvoiceById, getCustomerById, companyDetails, updateInvoice, deleteInvoice } = useBilling();
  const { showToast } = useToast();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPaidEditConfirm, setShowPaidEditConfirm] = useState(false);

  const invoice = getInvoiceById(invoiceId);

  if (!invoice) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Invoice not found.</p>
        <button
          onClick={() => onNavigate(appRoutes.invoices)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Invoices
        </button>
      </div>
    );
  }

  const handleToggleStatus = async () => {
    const nextStatus = invoice.status === 'paid' ? 'pending' : 'paid';
    await updateInvoice(invoice.id, { status: nextStatus as any });
    showToast(`Invoice marked as ${nextStatus}`, 'success');
  };

  const handleDelete = async () => {
    await deleteInvoice(invoice.id);
    showToast('Invoice deleted', 'success');
    onNavigate(appRoutes.invoices);
  };

  const handleEdit = () => {
    if (invoice.status === 'paid') {
      setShowPaidEditConfirm(true);
      return;
    }
    onNavigate(appRoutes.editInvoice(invoice.id));
  };

  // Resolve customer: prefer embedded invoice.customer, fall back to BillingContext's customer lookup
  const resolvedCustomer = invoice.customer || (invoice.customerId ? getCustomerById(invoice.customerId) : undefined);

  // If customer truly unavailable, show a helpful error instead of infinite loading in InvoicePreview
  if (!resolvedCustomer) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Customer data for this invoice is not available.</p>
        <p className="text-xs text-neutral-500">This invoice references a customer that could not be found in your Customers list.</p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => onNavigate(appRoutes.customers)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl"
          >
            Open Customers
          </button>
          <button
            onClick={() => onNavigate(appRoutes.invoices)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-100 text-neutral-800 text-xs font-bold rounded-xl"
          >
            Back to Invoices
          </button>
        </div>
      </div>
    );
  }

  const resolvedInvoice = invoice.customer ? invoice : { ...invoice, customer: resolvedCustomer };

  const handlePrint = () => {
    try {
      console.log('[PRINT DEBUG] start', { invoiceId: resolvedInvoice.id, invoiceNumber: resolvedInvoice.invoiceNumber });

      const findPrintable = () => document.getElementById(`invoice-a4-${resolvedInvoice.id}`) || document.querySelector('[id^="invoice-a4-"]');

      let invoiceEl = findPrintable();
      if (!invoiceEl) {
        // Set up a MutationObserver to wait until the invoice element is rendered into the DOM
        console.log('[PRINT DEBUG] invoice element not found, observing DOM for it');
        const observer = new MutationObserver((_, obs) => {
          invoiceEl = findPrintable();
          if (invoiceEl) {
            obs.disconnect();
            proceedPrint(invoiceEl as HTMLElement);
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });

        // Also set a short timeout to bail out with a clear message if it never appears
        setTimeout(() => {
          if (!findPrintable()) {
            observer.disconnect();
            alert('Printable invoice not available. Please wait for the invoice to finish loading or refresh the page.');
          }
        }, 5000);
      } else {
        proceedPrint(invoiceEl as HTMLElement);
      }

      function proceedPrint(el: HTMLElement) {
        try {
          const printWindow = window.open('', '_blank');
          if (!printWindow) {
            console.warn('[PRINT DEBUG] popup blocked — falling back to in-place print');
            window.print();
            return;
          }

          const doc = printWindow.document;
          const styleNodes = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')) as Element[];
          const stylesHtml = styleNodes.map((n) => n.outerHTML).join('\n');

          const outer = el.outerHTML;
          const sanitizedOuter = outer.replace(/<!--.*?-->/gs, '');

          const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${resolvedInvoice.invoiceNumber}</title>${stylesHtml}</head><body>${sanitizedOuter}</body></html>`;

          doc.open();
          doc.write(html);
          doc.close();

          console.log('[PRINT DEBUG] new document body length', doc.body?.innerHTML?.length || 0);

          // Trigger print after styles load
          setTimeout(() => {
            try {
              printWindow.focus();
              printWindow.print();
              console.log('[PRINT DEBUG] print triggered');
            } catch (err) {
              console.error('[PRINT DEBUG] print failed', err);
              alert('Failed to open print dialog — please try again or use browser Print (Ctrl/Cmd+P).');
            }
          }, 250);
        } catch (err: any) {
          console.error('[PRINT DEBUG] error', err);
          alert('Unable to open printable invoice: ' + (err?.message || String(err)));
        }
      }
    } catch (err: any) {
      console.error('[PRINT DEBUG] error', err);
      alert('Unable to open printable invoice: ' + (err?.message || String(err)));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Action Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate(appRoutes.invoices)}
            className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-black text-neutral-900 tracking-tight">
              Tax Invoice {resolvedInvoice.invoiceNumber}
            </h1>
            <p className="text-xs text-neutral-500">Billed to {resolvedInvoice.customer?.companyName || resolvedInvoice.customer?.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleStatus}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
              resolvedInvoice.status === 'paid'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            {resolvedInvoice.status === 'paid' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Clock className="w-4 h-4 text-amber-600" />
            )}
            <span>Status: {resolvedInvoice.status.toUpperCase()}</span>
          </button>

          <button onClick={handlePrint} className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer">
            <Printer className="w-4 h-4" />
            <span>Print / PDF</span>
          </button>

          <button onClick={handleEdit} className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold rounded-xl border border-neutral-200 transition-colors cursor-pointer">
            <Pencil className="w-4 h-4" />
            <span>Edit Invoice</span>
          </button>

          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="p-2 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
            title="Delete Invoice"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Official A4 Invoice Preview with immutable companySnapshot preference */}
      <InvoicePreview invoice={resolvedInvoice} company={resolvedInvoice.companySnapshot || companyDetails} />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Tax Invoice"
        message={`Are you sure you want to permanently delete invoice ${resolvedInvoice.invoiceNumber}?`}
        confirmLabel="Delete"
        isDestructive={true}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <ConfirmDialog
        isOpen={showPaidEditConfirm}
        title="Edit Paid Invoice"
        message="This invoice is marked as PAID. Are you sure you want to edit it?"
        confirmLabel="Continue Editing"
        cancelLabel="Cancel"
        onConfirm={() => {
          setShowPaidEditConfirm(false);
          onNavigate(appRoutes.editInvoice(invoice.id));
        }}
        onCancel={() => setShowPaidEditConfirm(false)}
      />
    </div>
  );
};
