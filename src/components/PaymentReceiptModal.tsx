import React, { useRef } from 'react';
import { Invoice, Payment, CompanyDetails } from '../types';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { numberToWords } from '../utils/numberToWords';
import { formatReceiptNumber } from '../utils/paymentTracking';
import { X, Printer, CheckCircle } from 'lucide-react';

interface PaymentReceiptModalProps {
  isOpen: boolean;
  payment: Payment | null;
  invoice: Invoice;
  company: CompanyDetails;
  remainingBalance?: number;
  onClose: () => void;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  isOpen,
  payment,
  invoice,
  company,
  remainingBalance,
  onClose,
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !payment) return null;

  const receiptNumber = formatReceiptNumber(payment);
  const customerName = invoice.customer?.companyName || invoice.customer?.name || 'Customer';
  const customerGstin = invoice.customer?.gstin;
  const customerAddress = [
    invoice.customer?.address,
    invoice.customer?.city,
    invoice.customer?.state,
    invoice.customer?.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  const handlePrint = () => {
    try {
      const receiptEl = receiptRef.current;
      if (!receiptEl) return;

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        window.print();
        return;
      }

      const doc = printWindow.document;
      const styleNodes = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')) as Element[];
      const stylesHtml = styleNodes.map((n) => n.outerHTML).join('\n');
      const outerHtml = receiptEl.outerHTML;

      const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <title>Receipt ${receiptNumber}</title>
    ${stylesHtml}
    <style>
      @page { size: A5 landscape; margin: 12mm; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; background: #fff; font-family: sans-serif; }
    </style>
  </head>
  <body class="p-4">
    ${outerHtml}
  </body>
</html>`;

      doc.open();
      doc.write(html);
      doc.close();

      setTimeout(() => {
        try {
          printWindow.focus();
          printWindow.print();
        } catch (err) {
          console.error('Print window error:', err);
        }
      }, 250);
    } catch (err) {
      console.error('Receipt print error:', err);
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-neutral-200 overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-150">
        {/* Header Action Bar */}
        <div className="p-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/70">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-neutral-900">Official Payment Receipt</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Download PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Container */}
        <div className="p-6 overflow-y-auto max-h-[80vh]">
          <div
            ref={receiptRef}
            className="border-2 border-neutral-800 rounded-xl p-6 bg-white space-y-5 text-neutral-900"
          >
            {/* Header: Company & Receipt Title */}
            <div className="flex justify-between items-start border-b-2 border-neutral-800 pb-4">
              <div>
                <h1 className="text-lg font-black tracking-tight text-neutral-900 uppercase">
                  {company.name}
                </h1>
                <p className="text-[11px] text-neutral-600 max-w-sm mt-0.5">
                  {company.address}, {company.city}, {company.state} - {company.pincode}
                </p>
                <div className="text-[11px] text-neutral-700 font-mono mt-1 space-x-2">
                  <span><strong>GSTIN:</strong> {company.gstin}</span>
                  {company.phone && <span>• <strong>Phone:</strong> {company.phone}</span>}
                </div>
              </div>

              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-neutral-900 text-white font-mono font-bold text-xs uppercase rounded">
                  Payment Receipt
                </span>
                <div className="mt-2 text-xs font-mono">
                  <p><span className="text-neutral-500">Receipt No:</span> <strong>{receiptNumber}</strong></p>
                  <p><span className="text-neutral-500">Receipt Date:</span> <strong>{formatDate(payment.paymentDate)}</strong></p>
                  <p><span className="text-neutral-500">Against Invoice:</span> <strong>{invoice.invoiceNumber}</strong></p>
                </div>
              </div>
            </div>

            {/* Customer Details */}
            <div className="bg-neutral-50 rounded-lg p-3 border border-neutral-200 text-xs">
              <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider block">
                Received With Thanks From:
              </span>
              <p className="font-bold text-sm text-neutral-900 mt-0.5">{customerName}</p>
              {customerAddress && <p className="text-neutral-600 mt-0.5">{customerAddress}</p>}
              {customerGstin && (
                <p className="text-neutral-700 font-mono mt-0.5">
                  <strong>Client GSTIN:</strong> {customerGstin}
                </p>
              )}
            </div>

            {/* Payment Details Table */}
            <div className="border border-neutral-300 rounded-lg overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-neutral-100 border-b border-neutral-300 font-bold uppercase text-[10px] text-neutral-600">
                  <tr>
                    <th className="p-2.5">Description</th>
                    <th className="p-2.5">Payment Method</th>
                    <th className="p-2.5">Reference / Txn No.</th>
                    <th className="p-2.5 text-right">Amount Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 font-mono">
                  <tr>
                    <td className="p-2.5 font-sans font-medium text-neutral-800">
                      Payment for Tax Invoice #{invoice.invoiceNumber}
                      {payment.notes && (
                        <p className="text-[11px] text-neutral-500 font-normal italic mt-0.5">Note: {payment.notes}</p>
                      )}
                    </td>
                    <td className="p-2.5 text-neutral-700">{payment.paymentMethod}</td>
                    <td className="p-2.5 text-neutral-700">{payment.referenceNumber || 'N/A'}</td>
                    <td className="p-2.5 text-right font-bold text-emerald-800 text-sm">
                      {formatCurrency(payment.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Amount in words */}
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 text-xs">
              <span className="text-[10px] font-bold uppercase text-neutral-500 block">Amount in Words:</span>
              <span className="font-bold italic text-neutral-900">{numberToWords(payment.amount)}</span>
            </div>

            {/* Balance Overview and Sign-off */}
            <div className="grid grid-cols-2 gap-4 items-end pt-2">
              <div className="text-xs space-y-1 font-mono">
                <div className="flex justify-between border-b border-neutral-200 pb-1">
                  <span className="text-neutral-500 font-sans">Invoice Total:</span>
                  <span className="font-semibold">{formatCurrency(invoice.grandTotal)}</span>
                </div>
                {typeof remainingBalance === 'number' && (
                  <div className="flex justify-between border-b border-neutral-200 pb-1">
                    <span className="text-neutral-500 font-sans">Remaining Balance:</span>
                    <span className="font-bold text-amber-700">{formatCurrency(remainingBalance)}</span>
                  </div>
                )}
                {payment.status === 'voided' && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded text-rose-800 text-[11px] font-sans">
                    <strong>VOIDED:</strong> {payment.voidReason || 'Cancelled'}
                  </div>
                )}
              </div>

              <div className="text-right">
                <div className="inline-block text-center min-w-[180px]">
                  <div className="h-12 border-b border-neutral-400"></div>
                  <p className="text-[11px] font-bold text-neutral-800 mt-1 uppercase">For {company.name}</p>
                  <p className="text-[10px] text-neutral-500">Authorized Signatory</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
