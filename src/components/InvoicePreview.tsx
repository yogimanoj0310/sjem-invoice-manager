import React from 'react';
import { Invoice, CompanyDetails } from '../types';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency, formatNumber } from '../utils/currency';
import { formatDate } from '../utils/date';
import { Printer, Download, Share2 } from 'lucide-react';

interface InvoicePreviewProps {
  invoice: Invoice;
  company: CompanyDetails;
  onPrint?: () => void;
}

export const InvoicePreview: React.FC<InvoicePreviewProps> = ({ invoice, company, onPrint }) => {
  const { getCustomerById } = useBilling();

  // Prefer embedded invoice.customer but fall back to fetching customer by id from BillingContext
  const customer = (invoice as any).customer || (invoice.customerId ? getCustomerById(invoice.customerId) : undefined);

  // If required data is not available yet, render a safe loading state instead of crashing
  if (!company || !customer) {
    return (
      <div className="space-y-4">
        <div className="no-print flex items-center justify-between bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
          <div>
            <h2 className="text-base font-bold text-neutral-900">Tax Invoice Preview</h2>
            <p className="text-xs text-neutral-500">Preparing invoice for printing…</p>
          </div>
        </div>
        <div className="bg-white p-8 md:p-10 rounded-2xl border border-neutral-300 shadow-lg max-w-4xl mx-auto text-neutral-900 text-xs text-center">
          <p className="text-sm text-neutral-500">Loading invoice data — please wait.</p>
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between bg-white p-4 rounded-2xl border border-neutral-200/80 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-neutral-900">Tax Invoice Preview</h2>
          <p className="text-xs text-neutral-500">Official A4 GST Tax Invoice layout (CGST + SGST / IGST)</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      {/* A4 Tax Invoice Container */}
      <div id={`invoice-a4-${invoice.id || 'preview'}`} className="invoice-a4 bg-white p-8 md:p-10 rounded-2xl border border-neutral-300 shadow-lg print:shadow-none print:border-none print:p-0 max-w-4xl mx-auto text-neutral-900 text-xs">
        {/* Header Title */}
        <div className="text-center border-b-2 border-neutral-800 pb-3 mb-4">
          <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">GST Tax Invoice</span>
          <h1 className="text-2xl font-black tracking-tight text-neutral-900 uppercase mt-0.5">
            {company.name}
          </h1>
          <p className="text-xs font-semibold text-neutral-600 tracking-wide mt-0.5">
            {company.tagline}
          </p>
          <p className="text-[11px] text-neutral-600 mt-1">
            {company.address}, {company.city}, {company.state} - {company.pincode}
          </p>
          <div className="flex items-center justify-center gap-4 text-[11px] font-semibold text-neutral-800 mt-1">
            <span>GSTIN: <strong className="font-mono">{company.gstin}</strong></span>
            <span>•</span>
            <span>PAN: <strong className="font-mono">{company.pan}</strong></span>
            <span>•</span>
            <span>State: <strong>{company.state} (Code: {company.stateCode})</strong></span>
          </div>
          <p className="text-[11px] text-neutral-600">
            Phone: {company.phone} {company.alternatePhone && `| ${company.alternatePhone}`} • Email: {company.email}
          </p>
        </div>

        {/* Invoice Meta & Billed To Grid */}
        <div className="grid grid-cols-2 border border-neutral-300 rounded-lg overflow-hidden mb-4">
          <div className="p-3 border-r border-neutral-300 bg-neutral-50/50 space-y-1">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider block">Details of Receiver (Billed To):</span>
            <p className="text-sm font-bold text-neutral-900">{(customer as any).companyName || (customer as any).name}</p>
            <p className="text-neutral-700">{(customer as any).address}, {(customer as any).city}</p>
            <p className="text-neutral-700">{(customer as any).state} {(customer as any).pincode ? `- ${(customer as any).pincode}` : ''}</p>
            <p className="text-neutral-800 font-semibold">
              GSTIN: <span className="font-mono">{(customer as any).gstin || 'Unregistered / URP'}</span>
            </p>
            <p className="text-neutral-600">
              State: {(customer as any).state} (Code: {(customer as any).stateCode})
            </p>
            {(customer as any).phone && <p className="text-neutral-600">Contact: {(customer as any).phone}</p>}
          </div>

          <div className="p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-neutral-500 font-medium">Invoice No:</span>
              <span className="font-mono font-bold text-sm text-neutral-900">{invoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500 font-medium">Invoice Date:</span>
              <span className="font-semibold text-neutral-900">{formatDate(invoice.invoiceDate)}</span>
            </div>
            {invoice.dueDate && (
              <div className="flex justify-between">
                <span className="text-neutral-500 font-medium">Due Date:</span>
                <span className="text-neutral-800">{formatDate(invoice.dueDate)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-neutral-500 font-medium">Place of Supply:</span>
              <span className="font-semibold text-neutral-900">{invoice.placeOfSupply || invoice.customer.state} ({invoice.placeOfSupplyCode || invoice.customer.stateCode})</span>
            </div>
            {invoice.siteLocation && (
              <div className="flex justify-between">
                <span className="text-neutral-500 font-medium">Site Location:</span>
                <span className="font-semibold text-neutral-800">{invoice.siteLocation}</span>
              </div>
            )}
            {invoice.vehicleNumber && (
              <div className="flex justify-between">
                <span className="text-neutral-500 font-medium">Vehicle / Machine No:</span>
                <span className="font-mono font-semibold uppercase">{invoice.vehicleNumber}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 border-t border-neutral-200">
              <span className="text-neutral-500 font-medium">Supply Type:</span>
              <span className="font-semibold text-amber-800">{invoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</span>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <table className="w-full border border-neutral-300 rounded-lg overflow-hidden text-left mb-4">
          <thead className="bg-neutral-100 text-neutral-800 text-[11px] font-bold border-b border-neutral-300 uppercase">
            <tr>
              <th className="p-2 w-8 text-center border-r border-neutral-300">#</th>
              <th className="p-2 border-r border-neutral-300">Description of Goods / Services</th>
              <th className="p-2 w-20 border-r border-neutral-300">HSN/SAC</th>
              <th className="p-2 w-16 text-center border-r border-neutral-300">Qty</th>
              <th className="p-2 w-16 text-center border-r border-neutral-300">Unit</th>
              <th className="p-2 w-20 text-right border-r border-neutral-300">Rate (₹)</th>
              <th className="p-2 w-24 text-right border-r border-neutral-300">Taxable (₹)</th>
              <th className="p-2 w-16 text-center border-r border-neutral-300">GST %</th>
              <th className="p-2 w-24 text-right">Total (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200 text-[11px]">
            {invoice.items.map((item, index) => (
              <tr key={item.id || index}>
                <td className="p-2 text-center text-neutral-500 font-mono border-r border-neutral-300">{index + 1}</td>
                <td className="p-2 font-medium text-neutral-900 border-r border-neutral-300">
                  <div className="font-semibold text-neutral-900 leading-snug">
                    {item.name || item.description}
                  </div>
                  {(item.productDescription || (item.name && item.description && item.name !== item.description)) && (
                    <div className="text-[10px] text-neutral-600 font-normal mt-0.5 whitespace-pre-wrap leading-tight break-words">
                      {item.productDescription || item.description}
                    </div>
                  )}
                  {item.vehicleNumber && (
                    <span className="block text-[10px] text-neutral-500 font-mono">Reg: {item.vehicleNumber}</span>
                  )}
                </td>
                <td className="p-2 font-mono text-neutral-600 border-r border-neutral-300">{item.hsnSac || '9973'}</td>
                <td className="p-2 text-center font-mono border-r border-neutral-300">{item.quantity}</td>
                <td className="p-2 text-center text-neutral-600 border-r border-neutral-300">{item.unit}</td>
                <td className="p-2 text-right font-mono border-r border-neutral-300">{formatNumber(item.rate)}</td>
                <td className="p-2 text-right font-mono font-medium border-r border-neutral-300">{formatNumber(item.taxableAmount)}</td>
                <td className="p-2 text-center font-mono border-r border-neutral-300">{item.gstRate}%</td>
                <td className="p-2 text-right font-mono font-bold text-neutral-900">{formatNumber(item.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Tax Summary & Bank Details Section */}
        <div className="invoice-keep-together grid grid-cols-2 gap-4 mb-4">
          <div className="border border-neutral-300 rounded-lg p-3 space-y-2 bg-neutral-50/50">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider block">Bank Details for RTGS / NEFT / IMPS:</span>
            {(() => {
              const b = invoice.bankAccountSnapshot || {
                bankName: company.bankName,
                accountHolderName: company.proprietor || undefined,
                accountNumber: company.accountNumber,
                ifscCode: company.ifscCode,
                branch: company.branch,
                upiId: company.upiId,
              };
              return (
                <div className="text-xs space-y-1">
                  <p><span className="text-neutral-500">Bank Name:</span> <strong>{b.bankName}</strong></p>
                  {b.accountHolderName && (
                    <p><span className="text-neutral-500">Account Holder:</span> <strong>{b.accountHolderName}</strong></p>
                  )}
                  <p><span className="text-neutral-500">Account No:</span> <strong className="font-mono">{b.accountNumber}</strong></p>
                  <p><span className="text-neutral-500">IFSC Code:</span> <strong className="font-mono">{b.ifscCode}</strong></p>
                  {b.branch && (
                    <p><span className="text-neutral-500">Branch:</span> <strong>{b.branch}</strong></p>
                  )}
                  {b.upiId && <p><span className="text-neutral-500">UPI ID:</span> <strong className="font-mono">{b.upiId}</strong></p>}
                </div>
              );
            })()}
          </div>

          <div className="border border-neutral-300 rounded-lg p-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-neutral-700">
              <span>Total Taxable Value:</span>
              <span className="font-mono font-semibold">{formatCurrency(invoice.taxableAmount)}</span>
            </div>

            {!invoice.isInterState ? (
              <>
                <div className="flex justify-between text-neutral-700">
                  <span>Central Tax (CGST):</span>
                  <span className="font-mono font-semibold">{formatCurrency(invoice.cgstAmount)}</span>
                </div>
                <div className="flex justify-between text-neutral-700">
                  <span>State Tax (SGST):</span>
                  <span className="font-mono font-semibold">{formatCurrency(invoice.sgstAmount)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-neutral-700">
                <span>Integrated Tax (IGST):</span>
                <span className="font-mono font-semibold">{formatCurrency(invoice.igstAmount)}</span>
              </div>
            )}

            {invoice.roundOff !== 0 && (
              <div className="flex justify-between text-neutral-500 text-[11px]">
                <span>Round Off:</span>
                <span className="font-mono">{invoice.roundOff > 0 ? `+${invoice.roundOff.toFixed(2)}` : invoice.roundOff.toFixed(2)}</span>
              </div>
            )}

            <div className="flex justify-between text-sm font-extrabold text-neutral-900 pt-2 border-t-2 border-neutral-800">
              <span>Total Invoice Value:</span>
              <span className="font-mono text-amber-800">{formatCurrency(invoice.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* Amount in words */}
        <div className="p-2.5 bg-neutral-100 rounded-lg border border-neutral-300 text-xs mb-6">
          <span className="text-neutral-500 font-semibold uppercase text-[10px] block">Invoice Value in Words:</span>
          <span className="font-bold text-neutral-900 italic">{invoice.amountInWords}</span>
        </div>

        {/* Terms and Signature */}
        <div className="grid grid-cols-2 gap-6 pt-4 border-t border-neutral-300">
          <div className="text-[10px] text-neutral-600 space-y-1">
            <p className="font-bold uppercase text-neutral-800 text-[11px]">Terms & Conditions:</p>
            {(invoice.terms || company.invoiceTerms || company.termsAndConditions) ? (
              (invoice.terms || company.invoiceTerms || company.termsAndConditions || '')
                .split('\n')
                .filter(Boolean)
                .map((term, i) => <p key={i}>{term}</p>)
            ) : (
              <>
                <p>1. Payment is strictly due upon receipt unless agreed otherwise in writing.</p>
                <p>2. Diesel / fuel & operator accommodations as per agreed contract terms.</p>
                <p>3. Working hours calculated based on hour-meter reading or shift log book.</p>
                <p>4. Subject to Bengaluru jurisdiction only.</p>
              </>
            )}
          </div>

          <div className="text-right flex flex-col justify-between items-end">
            <span className="text-xs font-bold text-neutral-900">For {company.name}</span>
            <div className="pt-12 text-center">
              <div className="w-44 border-b border-neutral-400 mb-1"></div>
              <p className="text-[11px] font-bold text-neutral-800">Authorized Signatory</p>
              <p className="text-[10px] text-neutral-500">{company.proprietor} (Proprietor)</p>
            </div>
          </div>
        </div>

        {/* Invoice Footer / Declaration */}
        {(company.invoiceFooter || invoice.notes) && (
          <div className="mt-4 pt-3 border-t border-neutral-200 text-center text-[10px] text-neutral-500">
            {invoice.notes && <p className="italic mb-0.5">{invoice.notes}</p>}
            {company.invoiceFooter && <p>{company.invoiceFooter}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
