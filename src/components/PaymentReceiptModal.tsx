import React from 'react';
import { Payment, Invoice, CompanyDetails, InvoicePaymentSummary } from '../types';
import { formatCurrency } from '../utils/currency';
import { formatDate } from '../utils/date';
import { numberToIndianRupeesWords } from '../utils/numberToWords';
import { formatReceiptNumber } from '../utils/paymentTracking';
import { formatCompanyAddress } from '../utils/address';
import { resolveCompanySignature } from '../utils/signatures';
import { X, Printer, Truck, CheckCircle2, Phone, MapPin } from 'lucide-react';

interface PaymentReceiptModalProps {
  isOpen: boolean;
  payment: Payment;
  invoice: Invoice;
  summary: InvoicePaymentSummary;
  companyDetails: CompanyDetails;
  onClose: () => void;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  isOpen,
  payment,
  invoice,
  summary,
  companyDetails,
  onClose,
}) => {
  if (!isOpen) return null;

  const receiptNo = payment.receiptNumber || formatReceiptNumber(payment);
  const signatureInfo = resolveCompanySignature(companyDetails, invoice.companyId);

  const activePaymentsChronological = [...summary.payments]
    .filter((p) => p.status === 'active')
    .sort((a, b) => {
      const dateDiff = a.paymentDate.localeCompare(b.paymentDate);
      if (dateDiff !== 0) return dateDiff;
      return a.createdAt.localeCompare(b.createdAt);
    });

  let cumulativePaidUpToThis = 0;
  for (const p of activePaymentsChronological) {
    cumulativePaidUpToThis += p.amount;
    if (p.id === payment.id) break;
  }

  const remainingBalanceAfterThis =
    payment.status === 'voided'
      ? summary.outstandingBalance
      : Math.max(0, Math.round((invoice.grandTotal - cumulativePaidUpToThis) * 100) / 100);

  const handlePrintReceipt = () => {
    const printContents = document.getElementById('printable-payment-receipt')?.innerHTML;
    if (!printContents) {
      window.print();
      return;
    }

    const printWindow = window.open('', '_blank', 'width=850,height=700');
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Payment Receipt - ${receiptNo}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <style>
            @page { size: A4 portrait; margin: 12mm; }
            body { font-family: system-ui, -apple-system, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          </style>
        </head>
        <body class="bg-white p-4">
          ${printContents}
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                window.close();
              }, 350);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Top Action Bar */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span className="text-sm font-bold text-slate-900">
              Payment Receipt Preview — {receiptNo}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintReceipt}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body */}
        <div className="p-6 bg-slate-100/60 max-h-[80vh] overflow-y-auto custom-scrollbar">
          <div
            id="printable-payment-receipt"
            className="bg-white border border-slate-300 rounded-xl p-6 sm:p-8 text-slate-900 shadow-xs space-y-6"
          >
            {/* Company Header */}
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white shrink-0">
                  <Truck className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">
                    {companyDetails.name}
                  </h2>
                  <p className="text-[11px] font-semibold text-blue-700 uppercase">
                    {companyDetails.tagline}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{formatCompanyAddress(companyDetails)}</span>
                  </p>
                  <p className="text-[11px] text-slate-600 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>
                      {companyDetails.phone} | GSTIN:{' '}
                      <strong className="font-mono">{companyDetails.gstin}</strong>
                    </span>
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-block px-3 py-1 rounded-md bg-emerald-700 text-white text-xs font-extrabold tracking-widest uppercase">
                  PAYMENT RECEIPT
                </span>
                {payment.status === 'voided' && (
                  <div className="mt-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold uppercase">
                      VOIDED RECEIPT
                    </span>
                  </div>
                )}
                <p className="text-xs font-mono font-bold text-slate-900 mt-2">
                  {receiptNo}
                </p>
                <p className="text-[11px] text-slate-500">
                  Date: {formatDate(payment.paymentDate)}
                </p>
              </div>
            </div>

            {/* Received From & Amount Box */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Received With Thanks From
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {invoice.customer?.companyName || payment.customerName}
                </p>
                {invoice.customer?.address && (
                  <p className="text-slate-600">
                    {invoice.customer.address}, {invoice.customer.city}, {invoice.customer.state}
                  </p>
                )}
                {invoice.customer?.gstin && (
                  <p className="font-mono text-[11px] text-slate-700 pt-0.5">
                    GSTIN: <strong>{invoice.customer.gstin}</strong>
                  </p>
                )}
              </div>

              <div className="sm:col-span-5 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  Amount Received
                </span>
                <p className="text-2xl font-black font-mono text-emerald-800 mt-1">
                  {formatCurrency(payment.amount)}
                </p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-[10px] font-bold text-emerald-700">
                  Mode: {payment.paymentMethod}
                </span>
              </div>
            </div>

            {/* Amount in Words */}
            <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">
                Amount in Words
              </span>
              <p className="font-bold text-slate-900 italic mt-0.5">
                {numberToIndianRupeesWords(payment.amount)}
              </p>
            </div>

            {/* Payment & Invoice Settlement Table */}
            <div className="border border-slate-300 rounded-xl overflow-hidden text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase">
                    <th className="py-2 px-3">Invoice Number</th>
                    <th className="py-2 px-3">Invoice Date</th>
                    <th className="py-2 px-3">Reference / UTR</th>
                    <th className="py-2 px-3 text-right">Invoice Total</th>
                    <th className="py-2 px-3 text-right">This Receipt</th>
                    <th className="py-2 px-3 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900">
                      {invoice.invoiceNumber}
                    </td>
                    <td className="py-3 px-3 text-slate-700">{formatDate(invoice.invoiceDate)}</td>
                    <td className="py-3 px-3 font-mono text-slate-700">
                      {payment.referenceNumber || '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-800">
                      {formatCurrency(invoice.grandTotal)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-700">
                      {formatCurrency(remainingBalanceAfterThis)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {payment.notes && (
              <div className="text-xs text-slate-600">
                <span className="font-bold text-slate-800">Remarks: </span>
                <span>{payment.notes}</span>
              </div>
            )}

            {/* Signature Footer */}
            <div className="pt-4 border-t border-slate-200 flex items-end justify-between text-xs">
              <div className="text-[11px] text-slate-500 max-w-xs">
                <p>Subject to realization of cheque / electronic transfer.</p>
                <p className="mt-0.5">This is a computer-generated payment receipt.</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-900 uppercase text-[11px]">
                  For {companyDetails.name}
                </p>
                <div className="w-52 max-w-[55mm] ml-auto flex flex-col items-center">
                  {signatureInfo.hasSignature && signatureInfo.signatureUrl ? (
                    <div className="signature-img-container flex items-end justify-center w-full pb-1 overflow-hidden">
                      <img
                        src={signatureInfo.signatureUrl}
                        alt={`Authorized Signature - ${signatureInfo.signatoryName}`}
                        className="object-contain mix-blend-multiply"
                        loading="eager"
                      />
                    </div>
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t border-slate-400 pt-1 w-full text-center">
                    <p className="font-bold text-slate-800 text-[11px]">{signatureInfo.signatoryName}</p>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">
                      Authorized Signatory
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
