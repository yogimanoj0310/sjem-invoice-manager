import React from 'react';
import { CompanyDetails, Quotation } from '../types';
import { useBilling } from '../contexts/BillingContext';
import { formatCurrency, formatNumber } from '../utils/currency';
import { formatDate } from '../utils/date';

interface QuotationPreviewProps {
  quotation: Quotation;
  company: CompanyDetails;
}

export const QuotationPreview: React.FC<QuotationPreviewProps> = ({ quotation, company }) => {
  const { getCustomerById } = useBilling();
  const customer = quotation.customer || getCustomerById(quotation.customerId);
  const companyDetails = quotation.companySnapshot || company;

  if (!customer || !companyDetails) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-neutral-300 max-w-4xl mx-auto text-center text-sm text-neutral-500">
        Loading quotation details...
      </div>
    );
  }

  const isInterState = quotation.placeOfSupplyCode !== companyDetails.stateCode;
  const hasBankDetails = Boolean(companyDetails.bankName || companyDetails.accountNumber || companyDetails.ifscCode);

  return (
    <div
      id={`quotation-a4-${quotation.id}`}
      className="quotation-a4 bg-white p-8 md:p-10 rounded-2xl border border-neutral-300 shadow-lg print:shadow-none print:border-none print:p-0 max-w-4xl mx-auto text-neutral-900 text-xs"
    >
      <div className="text-center border-b-2 border-neutral-800 pb-3 mb-4">
        <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Quotation / Estimate</span>
        <h1 className="text-2xl font-black text-neutral-900 uppercase mt-0.5">{companyDetails.name}</h1>
        <p className="text-xs font-semibold text-neutral-600 mt-0.5">{companyDetails.tagline}</p>
        <p className="text-[11px] text-neutral-600 mt-1">
          {companyDetails.address}, {companyDetails.city}, {companyDetails.state} - {companyDetails.pincode}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-4 text-[11px] font-semibold text-neutral-800 mt-1">
          <span>GSTIN: <strong className="font-mono">{companyDetails.gstin}</strong></span>
          <span>PAN: <strong className="font-mono">{companyDetails.pan}</strong></span>
          <span>State: <strong>{companyDetails.state} (Code: {companyDetails.stateCode})</strong></span>
        </div>
        <p className="text-[11px] text-neutral-600">
          Phone: {companyDetails.phone}{companyDetails.alternatePhone && ` | ${companyDetails.alternatePhone}`} | Email: {companyDetails.email}
        </p>
      </div>

      <div className="grid grid-cols-2 border border-neutral-300 rounded-lg overflow-hidden mb-4">
        <div className="p-3 border-r border-neutral-300 bg-neutral-50/50 space-y-1">
          <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider block">Customer / Billed To</span>
          <p className="text-sm font-bold text-neutral-900">{customer.companyName || customer.name}</p>
          <p className="text-neutral-700">{customer.address}</p>
          <p className="text-neutral-700">{customer.city}, {customer.state} - {customer.stateCode}</p>
          {customer.pincode && <p className="text-neutral-700">PIN: {customer.pincode}</p>}
          <p className="text-neutral-800 font-semibold">GSTIN: <span className="font-mono">{customer.gstin || 'Unregistered / URP'}</span></p>
          {customer.phone && <p className="text-neutral-600">Contact: {customer.phone}</p>}
          {customer.email && <p className="text-neutral-600">Email: {customer.email}</p>}
        </div>
        <div className="p-3 space-y-1.5 text-xs">
          <div className="flex justify-between gap-3"><span className="text-neutral-500">Quotation No:</span><span className="font-mono font-bold text-sm">{quotation.quotationNumber}</span></div>
          <div className="flex justify-between gap-3"><span className="text-neutral-500">Quotation Date:</span><span className="font-semibold">{formatDate(quotation.quotationDate)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-neutral-500">Valid Until:</span><span className="font-semibold">{formatDate(quotation.validUntil)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-neutral-500">Place of Supply:</span><span className="font-semibold">{quotation.placeOfSupply} ({quotation.placeOfSupplyCode})</span></div>
          {quotation.siteLocation && <div className="flex justify-between gap-3"><span className="text-neutral-500">Site / Work Location:</span><span className="font-semibold text-right">{quotation.siteLocation}</span></div>}
          {quotation.workOrderNumber && <div className="flex justify-between gap-3"><span className="text-neutral-500">Work Order:</span><span className="font-semibold">{quotation.workOrderNumber}</span></div>}
          {quotation.vehicleNumber && <div className="flex justify-between gap-3"><span className="text-neutral-500">Vehicle / Machine No:</span><span className="font-mono font-semibold">{quotation.vehicleNumber}</span></div>}
          <div className="flex justify-between pt-1 border-t border-neutral-200"><span className="text-neutral-500">Supply Type:</span><span className="font-semibold">{isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</span></div>
        </div>
      </div>

      <table className="w-full border border-neutral-300 rounded-lg overflow-hidden text-left mb-4">
        <thead className="bg-neutral-100 text-neutral-800 text-[11px] font-bold border-b border-neutral-300 uppercase">
          <tr>
            <th className="p-2 w-8 text-center border-r border-neutral-300">#</th>
            <th className="p-2 border-r border-neutral-300">Description / Machine</th>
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
          {quotation.items.map((item, index) => (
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
                {item.vehicleNumber && <span className="block text-[10px] text-neutral-500 font-mono">Vehicle: {item.vehicleNumber}</span>}
              </td>
              <td className="p-2 font-mono text-neutral-600 border-r border-neutral-300">{item.hsnSac || '9973'}</td>
              <td className="p-2 text-center font-mono border-r border-neutral-300">{item.quantity}</td>
              <td className="p-2 text-center text-neutral-600 border-r border-neutral-300">{item.unit}</td>
              <td className="p-2 text-right font-mono border-r border-neutral-300">{formatNumber(item.rate)}</td>
              <td className="p-2 text-right font-mono border-r border-neutral-300">{formatNumber(item.taxableAmount)}</td>
              <td className="p-2 text-center font-mono border-r border-neutral-300">{item.gstRate}%</td>
              <td className="p-2 text-right font-mono font-bold">{formatNumber(item.totalAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className={`quotation-keep-together grid ${hasBankDetails ? 'grid-cols-2' : 'grid-cols-1'} gap-4 mb-4`}>
        {hasBankDetails && (
          <div className="border border-neutral-300 rounded-lg p-3 space-y-2 bg-neutral-50/50">
            <span className="text-[10px] font-bold uppercase text-neutral-500 tracking-wider block">Bank Details</span>
            <div className="text-xs space-y-1">
              {companyDetails.bankName && <p><span className="text-neutral-500">Bank:</span> <strong>{companyDetails.bankName}</strong></p>}
              {companyDetails.accountNumber && <p><span className="text-neutral-500">Account:</span> <strong className="font-mono">{companyDetails.accountNumber}</strong></p>}
              {companyDetails.ifscCode && <p><span className="text-neutral-500">IFSC:</span> <strong className="font-mono">{companyDetails.ifscCode}</strong></p>}
              {companyDetails.branch && <p><span className="text-neutral-500">Branch:</span> <strong>{companyDetails.branch}</strong></p>}
              {companyDetails.upiId && <p><span className="text-neutral-500">UPI:</span> <strong className="font-mono">{companyDetails.upiId}</strong></p>}
            </div>
          </div>
        )}
        <div className="border border-neutral-300 rounded-lg p-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-neutral-700"><span>Subtotal:</span><span className="font-mono font-semibold">{formatCurrency(quotation.subtotal)}</span></div>
          <div className="flex justify-between text-neutral-700"><span>Taxable Value:</span><span className="font-mono font-semibold">{formatCurrency(quotation.totalTaxableAmount)}</span></div>
          {!isInterState ? <>
            <div className="flex justify-between text-neutral-700"><span>CGST:</span><span className="font-mono font-semibold">{formatCurrency(quotation.cgst)}</span></div>
            <div className="flex justify-between text-neutral-700"><span>SGST:</span><span className="font-mono font-semibold">{formatCurrency(quotation.sgst)}</span></div>
          </> : <div className="flex justify-between text-neutral-700"><span>IGST:</span><span className="font-mono font-semibold">{formatCurrency(quotation.igst)}</span></div>}
          {quotation.roundOff !== 0 && <div className="flex justify-between text-neutral-500"><span>Round Off:</span><span className="font-mono">{quotation.roundOff > 0 ? '+' : ''}{quotation.roundOff.toFixed(2)}</span></div>}
          <div className="flex justify-between text-neutral-700"><span>Total GST:</span><span className="font-mono font-semibold">{formatCurrency(quotation.totalGst)}</span></div>
          <div className="flex justify-between text-sm font-extrabold text-neutral-900 pt-2 border-t-2 border-neutral-800"><span>Grand Total:</span><span className="font-mono text-amber-800">{formatCurrency(quotation.grandTotal)}</span></div>
        </div>
      </div>

      <div className="quotation-keep-together p-2.5 bg-neutral-100 rounded-lg border border-neutral-300 text-xs mb-5">
        <span className="text-neutral-500 font-semibold uppercase text-[10px] block">Amount in Words:</span>
        <span className="font-bold text-neutral-900 italic">{quotation.amountInWords}</span>
      </div>

      {(quotation.notes || quotation.termsAndConditions || companyDetails.quotationTerms || companyDetails.termsAndConditions) && (
        <div className="grid grid-cols-2 gap-6 pt-4 border-t border-neutral-300">
          <div className="text-[10px] text-neutral-600 space-y-1">
            {quotation.notes && <><p className="font-bold uppercase text-neutral-800 text-[11px]">Notes</p><p>{quotation.notes}</p></>}
            {(quotation.termsAndConditions || companyDetails.quotationTerms || companyDetails.termsAndConditions) && (
              <>
                <p className="font-bold uppercase text-neutral-800 text-[11px] mt-2">Terms &amp; Conditions</p>
                {(quotation.termsAndConditions || companyDetails.quotationTerms || companyDetails.termsAndConditions || '')
                  .split('\n')
                  .filter(Boolean)
                  .map((term, index) => <p key={index}>{term}</p>)}
              </>
            )}
          </div>
          <div className="text-right flex flex-col justify-between items-end">
            <span className="text-xs font-bold text-neutral-900">For {companyDetails.name}</span>
            <div className="pt-10 text-center"><div className="w-44 border-b border-neutral-400 mb-1" /><p className="text-[11px] font-bold text-neutral-800">Authorized Signatory</p><p className="text-[10px] text-neutral-500">{companyDetails.proprietor} (Proprietor)</p></div>
          </div>
        </div>
      )}
      {companyDetails.invoiceFooter && <div className="mt-4 pt-3 border-t border-neutral-200 text-center text-[10px] text-neutral-500">{companyDetails.invoiceFooter}</div>}
    </div>
  );
};
