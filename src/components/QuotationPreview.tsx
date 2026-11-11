import React, { useRef, useState } from 'react';
import { Quotation, CompanyDetails } from '../types';
import { formatCurrency, formatNumber } from '../utils/currency';
import { formatDate } from '../utils/date';
import { numberToWords } from '../utils/numberToWords';
import { formatCompanyAddress } from '../utils/address';
import { resolveCompanySignature } from '../utils/signatures';
import {
  PrintDensity,
  DensityMode,
  useAdaptivePrintDensity,
} from '../utils/printDensity';

interface QuotationPreviewProps {
  quotation: Quotation;
  company: CompanyDetails;
  initialDensity?: DensityMode;
  showToolbar?: boolean;
}

// Minimalist Construction Crane / Excavator Illustration
const MinimalExcavatorIllustration: React.FC<{ className?: string }> = ({
  className = 'w-16 h-12 text-orange-500 shrink-0',
}) => (
  <svg
    viewBox="0 0 64 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Boom & Arm */}
    <path
      d="M26 24L36 12L46 18L52 30L44 32"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M46 18L56 16L54 26"
      stroke="#ea580c"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Bucket */}
    <path
      d="M52 30L58 35C58 35 56 38 51 37L48 32"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="currentColor"
      fillOpacity="0.15"
    />
    {/* Cabin */}
    <rect
      x="14"
      y="18"
      width="16"
      height="14"
      rx="2"
      stroke="currentColor"
      strokeWidth="2.5"
      fill="currentColor"
      fillOpacity="0.08"
    />
    <rect
      x="18"
      y="21"
      width="7"
      height="6"
      rx="1"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    {/* Tracks & Wheels */}
    <rect
      x="8"
      y="34"
      width="28"
      height="8"
      rx="4"
      stroke="currentColor"
      strokeWidth="2.5"
      fill="currentColor"
      fillOpacity="0.15"
    />
    <circle cx="13" cy="38" r="2" fill="currentColor" />
    <circle cx="22" cy="38" r="2" fill="currentColor" />
    <circle cx="31" cy="38" r="2" fill="currentColor" />
  </svg>
);

// Subtle Curved Orange Footer Accent
const SubtleCurvedOrangeFooter: React.FC = () => (
  <div className="w-full mt-3 overflow-hidden leading-none print:mt-1.5" aria-hidden="true">
    <svg
      viewBox="0 0 1000 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-3 sm:h-4 text-orange-500"
      preserveAspectRatio="none"
    >
      <path
        d="M0 12C250 24 750 0 1000 12V24H0V12Z"
        fill="currentColor"
        fillOpacity="0.9"
      />
      <path
        d="M0 16C300 24 700 8 1000 18V24H0V16Z"
        fill="#ea580c"
      />
    </svg>
  </div>
);

export const QuotationPreview: React.FC<QuotationPreviewProps> = ({
  quotation,
  company,
  initialDensity = 'auto',
  showToolbar = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [manualMode, setManualMode] = useState<DensityMode>(initialDensity);

  const displayCompany =
    quotation.companySnapshot && quotation.companySnapshot.name
      ? quotation.companySnapshot
      : company;

  const { customer } = quotation;
  const isInterState =
    quotation.placeOfSupplyCode !== (displayCompany.stateCode || '37');

  const bankSnapshot =
    displayCompany.bankAccounts?.find((b) => b.isDefault) ||
    displayCompany.bankAccounts?.[0] || {
      id: 'legacy_bank',
      bankName: displayCompany.bankName,
      accountName: displayCompany.name,
      accountHolderName: displayCompany.name,
      accountNumber: displayCompany.accountNumber,
      ifscCode: displayCompany.ifscCode,
      branch: displayCompany.branch,
      upiId: displayCompany.upiId,
      isActive: true,
      isDefault: true,
    };

  const resolvedTerms =
    quotation.termsAndConditions ||
    displayCompany.quotationTerms ||
    displayCompany.termsAndConditions;

  const signatureInfo = resolveCompanySignature(displayCompany, quotation.companyId);

  // Adaptive content-aware print density hook
  const { density, autoDensity, estimatedPages, isAuto } = useAdaptivePrintDensity(
    containerRef,
    {
      itemCount: quotation.items?.length || 0,
      items: quotation.items,
      notes: quotation.notes,
      terms: resolvedTerms,
    },
    manualMode
  );

  // Always dynamically calculate Amount in Words from calculated Grand Total
  const displayAmountInWords =
    (typeof quotation.grandTotal === 'number' && !isNaN(quotation.grandTotal)
      ? numberToWords(quotation.grandTotal)
      : '') ||
    (quotation.amountInWords && quotation.amountInWords.trim()
      ? quotation.amountInWords
      : 'Zero Rupees Only');

  return (
    <div className="w-full">
      {/* Optional Adaptive Layout Controls (Hidden during print) */}
      {showToolbar && (
        <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2.5 text-xs text-slate-700 shadow-2xs max-w-4xl mx-auto">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
              Adaptive Print Layout:
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-mono text-[11px] font-bold bg-white border border-slate-200 text-slate-800 uppercase tracking-wide">
              {density} {isAuto ? `(Auto — ${estimatedPages} Page${estimatedPages > 1 ? 's' : ''})` : '(Manual)'}
            </span>
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
            {(['auto', 'spacious', 'normal', 'compact'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setManualMode(mode)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                  manualMode === mode
                    ? 'bg-orange-500 text-white shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={
                  mode === 'auto'
                    ? `Intelligent content-aware scaling (currently ${autoDensity})`
                    : `${mode.charAt(0).toUpperCase() + mode.slice(1)} layout density`
                }
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Printable A4 Document Container */}
      <div
        ref={containerRef}
        id="quotation-printable"
        data-density={density}
        className={`quotation-a4 bg-white border border-slate-200 rounded-xl shadow-sm text-slate-900 max-w-4xl mx-auto font-sans flex flex-col justify-between density-${density}`}
      >
        <div>
          {/* 1. Header: Dynamic Company Branding (Left) & Document Title / Meta + Machinery Graphic (Right) */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-4 border-b border-slate-200 print:pb-2 print:gap-2">
            {/* Company Branding */}
            <div className="space-y-1 max-w-md">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                {displayCompany.name}
              </h1>
              {displayCompany.tagline && (
                <p className="text-xs font-semibold text-orange-600 uppercase tracking-wider">
                  {displayCompany.tagline}
                </p>
              )}
              <p className="text-xs text-slate-600 leading-relaxed mt-1">
                {formatCompanyAddress(displayCompany)}
              </p>
              <div className="flex flex-wrap gap-x-3 text-xs text-slate-600">
                <span>
                  Phone: {displayCompany.phone}
                  {displayCompany.alternatePhone ? `, ${displayCompany.alternatePhone}` : ''}
                </span>
                {displayCompany.email && <span>Email: {displayCompany.email}</span>}
              </div>
              <div className="text-xs font-medium text-slate-700 pt-0.5">
                <span>
                  GSTIN: <strong className="font-mono text-slate-900">{displayCompany.gstin}</strong>
                </span>
              </div>
            </div>

            {/* Document Title, Meta & Minimal Machinery Graphic */}
            <div className="flex items-start justify-between sm:justify-end gap-3 text-left sm:text-right shrink-0 w-full sm:w-auto">
              <div className="space-y-1">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black tracking-wider text-slate-900 uppercase">
                    QUOTATION
                  </h2>
                  <div className="h-1 w-10 bg-orange-500 rounded-full mt-1 mb-1 sm:ml-auto print:h-0.5 print:w-8" />
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                    Commercial Proposal / Estimate
                  </p>
                </div>

                <div className="mt-2 space-y-1 text-xs">
                  <div>
                    <span className="text-slate-500 uppercase text-[10px] font-semibold">
                      Quotation No:{' '}
                    </span>
                    <span className="font-mono font-bold text-sm text-slate-900">
                      {quotation.quotationNumber}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 uppercase text-[10px] font-semibold">Date: </span>
                    <span className="font-semibold text-slate-900">
                      {formatDate(quotation.quotationDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 uppercase text-[10px] font-semibold">
                      Valid Until:{' '}
                    </span>
                    <span className="font-medium text-slate-800">
                      {quotation.validUntil ? formatDate(quotation.validUntil) : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 uppercase text-[10px] font-semibold">
                      Place of Supply:{' '}
                    </span>
                    <span className="font-medium text-slate-800">{quotation.placeOfSupply}</span>
                  </div>
                </div>
              </div>

              {/* Subtle Minimal Excavator Illustration */}
              <div className="hidden sm:block pt-1 opacity-90">
                <MinimalExcavatorIllustration className="w-14 h-11 text-orange-500" />
              </div>
            </div>
          </div>

          {/* 2. Customer Section (Submitted To) - Adaptive Padding */}
          <div className="adaptive-section-gap py-2 border-b border-slate-200 text-xs print:py-1.5 print:text-[11px]">
            <div className="adaptive-card-p rounded-lg border border-slate-200 bg-slate-50/50 space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Quotation Submitted To
                </p>
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                {customer?.companyName || customer?.name}
              </h3>
              {customer?.companyName && customer?.name && customer.companyName !== customer.name && (
                <p className="text-slate-700 font-medium">Attn: {customer.name}</p>
              )}
              <p className="text-slate-600 leading-relaxed text-xs">
                {customer?.address ? `${customer.address}, ` : ''}
                {customer?.city}, {customer?.state}
                {customer?.pincode ? ` - ${customer.pincode}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 pt-0.5">
                {customer?.phone && (
                  <span className="text-slate-600 text-xs">Phone: {customer.phone}</span>
                )}
                {customer?.gstin && (
                  <span className="font-mono text-xs text-slate-800">
                    <strong className="font-sans text-slate-600">GSTIN:</strong> {customer.gstin}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3. Machinery / Service Items Table - Adaptive Table Padding */}
          <div className="adaptive-section-gap border border-slate-200 rounded-lg overflow-hidden">
            <table className="adaptive-table w-full text-left border-collapse text-xs print:text-[10px]">
              <thead>
                <tr className="bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                  <th className="text-center w-8 border-b-2 border-orange-500">
                    S.No
                  </th>
                  <th className="border-b-2 border-orange-500">
                    Description of Machinery / Service
                  </th>
                  <th className="text-center w-16 border-b-2 border-orange-500">
                    HSN/SAC
                  </th>
                  <th className="text-right w-14 border-b-2 border-orange-500">
                    Qty
                  </th>
                  <th className="text-center w-12 border-b-2 border-orange-500">
                    Unit
                  </th>
                  <th className="text-right w-20 border-b-2 border-orange-500">
                    Rate (₹)
                  </th>
                  <th className="text-right w-24 border-b-2 border-orange-500">
                    Taxable (₹)
                  </th>
                  <th className="text-center w-12 border-b-2 border-orange-500">
                    GST
                  </th>
                  <th className="text-right w-22 border-b-2 border-orange-500">
                    Tax (₹)
                  </th>
                  <th className="text-right w-26 border-b-2 border-orange-500">
                    Total (₹)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {quotation.items.map((item, idx) => {
                  const itemTax = item.cgstAmount + item.sgstAmount + item.igstAmount;
                  return (
                    <tr key={item.id} className="even:bg-slate-50/60 align-top">
                      <td className="text-center font-medium text-slate-500">
                        {idx + 1}
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900">{item.description}</div>
                        {item.productDescription && item.productDescription.trim() && (
                          <div className="text-[10.5px] font-normal text-slate-600 mt-0.5 whitespace-pre-line leading-snug">
                            {item.productDescription}
                          </div>
                        )}
                      </td>
                      <td className="text-center font-mono text-slate-700">
                        {item.hsnSac}
                      </td>
                      <td className="text-right font-mono font-semibold text-slate-900">
                        {item.quantity}
                      </td>
                      <td className="text-center text-slate-600">{item.unit}</td>
                      <td className="text-right font-mono text-slate-800">
                        {formatNumber(item.rate)}
                      </td>
                      <td className="text-right font-mono font-medium text-slate-900">
                        {formatNumber(item.taxableAmount)}
                      </td>
                      <td className="text-center font-mono text-slate-600">
                        {item.gstRate}%
                      </td>
                      <td className="text-right font-mono text-slate-700">
                        {formatNumber(itemTax)}
                      </td>
                      <td className="text-right font-mono font-bold text-slate-900">
                        {formatNumber(item.totalAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 4. Amount in Words, Bank Details & Prominent Quoted Summary */}
          <div className="quotation-keep-together adaptive-section-gap grid grid-cols-1 sm:grid-cols-12 gap-4 text-xs print:gap-3 print:text-[11px]">
            {/* Left: Amount in Words & Bank Details */}
            <div className="sm:col-span-7 flex flex-col justify-between space-y-2.5 print:space-y-1.5">
              {/* Amount in words */}
              <div className="adaptive-card-p bg-orange-50/70 border-l-2 border-orange-500 rounded-r-lg">
                <span className="text-[9px] font-bold uppercase tracking-wider text-orange-800 block">
                  Total Quoted Amount in Words
                </span>
                <p className="font-semibold text-slate-900 mt-0.5 italic text-xs leading-relaxed">
                  {displayAmountInWords}
                </p>
              </div>

              {/* Bank Details */}
              <div className="adaptive-card-p border border-slate-200 rounded-lg bg-white space-y-1.5">
                <div className="font-bold text-slate-800 text-[10px] uppercase tracking-wider pb-1 border-b border-slate-100 flex items-center justify-between">
                  <span>Company Bank Details</span>
                  <span className="text-[9px] font-medium text-orange-600">Commercial Account</span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div>
                    <span className="text-slate-500">Bank Name:</span>{' '}
                    <span className="font-semibold text-slate-900">
                      {bankSnapshot.bankName || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Account Name:</span>{' '}
                    <span className="font-semibold text-slate-900">
                      {bankSnapshot.accountName || displayCompany.name}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Account No:</span>{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {bankSnapshot.accountNumber || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">IFSC Code:</span>{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {bankSnapshot.ifscCode || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Branch:</span>{' '}
                    <span className="font-medium text-slate-800">{bankSnapshot.branch || '—'}</span>
                  </div>
                  {bankSnapshot.upiId && (
                    <div>
                      <span className="text-slate-500">UPI ID:</span>{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {bankSnapshot.upiId}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Tax Breakdown with Soft Orange Quoted Grand Total */}
            <div className="adaptive-card-p sm:col-span-5 border border-slate-200 rounded-lg bg-slate-50/40 space-y-2">
              <div className="flex justify-between text-slate-700">
                <span>Taxable Value</span>
                <span className="font-mono font-semibold">
                  {formatCurrency(quotation.totalTaxableAmount)}
                </span>
              </div>

              {!isInterState ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Add: CGST</span>
                    <span className="font-mono">{formatCurrency(quotation.cgst)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Add: SGST</span>
                    <span className="font-mono">{formatCurrency(quotation.sgst)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-600">
                  <span>Add: IGST (Inter-State)</span>
                  <span className="font-mono">{formatCurrency(quotation.igst)}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-800 pt-1 border-t border-slate-200">
                <span className="font-semibold">Total Tax (GST)</span>
                <span className="font-mono font-semibold">
                  {formatCurrency(quotation.totalGst)}
                </span>
              </div>

              <div className="flex justify-between text-slate-500 text-[11px]">
                <span>Round Off</span>
                <span className="font-mono">
                  {quotation.roundOff >= 0
                    ? `+₹${quotation.roundOff.toFixed(2)}`
                    : `-₹${Math.abs(quotation.roundOff).toFixed(2)}`}
                </span>
              </div>

              {/* Prominent Quoted Total on Soft Orange Highlight */}
              <div className="p-2.5 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-between">
                <span className="text-xs sm:text-sm font-extrabold uppercase text-orange-950">
                  Quoted Total
                </span>
                <span className="text-base sm:text-lg font-black font-mono text-orange-600">
                  {formatCurrency(quotation.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* 5. Terms, Remarks & Authorized Signatory */}
          <div className="quotation-keep-together adaptive-section-gap grid grid-cols-1 sm:grid-cols-12 gap-4 pt-3 border-t border-slate-200 text-xs print:pt-2 print:gap-3 print:text-[10px]">
            <div className="sm:col-span-7 space-y-2 print:space-y-1">
              {quotation.notes && (
                <div>
                  <span className="font-bold text-slate-800 uppercase text-[9px] tracking-wider">
                    Remarks / Notes:
                  </span>
                  <p className="text-slate-600 text-[11px] print:text-[10px] mt-0.5">
                    {quotation.notes}
                  </p>
                </div>
              )}
              <div>
                <span className="font-bold text-slate-800 uppercase text-[9px] tracking-wider">
                  Terms & Conditions:
                </span>
                <p className="text-slate-600 text-[10.5px] print:text-[9.5px] whitespace-pre-line leading-relaxed mt-0.5">
                  {resolvedTerms}
                </p>
              </div>
            </div>

            <div className="sm:col-span-5 flex flex-col justify-between items-end text-right pt-1 print:pt-0">
              <p className="font-bold text-slate-900 text-xs uppercase">
                For {displayCompany.name}
              </p>
              <div className="w-52 max-w-[55mm] flex flex-col items-center">
                {signatureInfo.hasSignature && signatureInfo.signatureUrl ? (
                  <div className="signature-img-container flex items-end justify-center w-full pb-1 overflow-hidden">
                    <img
                      src={signatureInfo.signatureUrl}
                      alt={`Authorized Signature - ${signatureInfo.signatoryName}`}
                      className="object-contain mix-blend-multiply transition-opacity duration-200"
                      loading="eager"
                    />
                  </div>
                ) : (
                  <div className="adaptive-signature-space" />
                )}
                <div className="border-t border-slate-400 pt-1 w-full text-center">
                  <p className="font-bold text-slate-800 text-xs">{signatureInfo.signatoryName}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide">
                    Authorized Signatory
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6. Document Footer Text & Accent Graphic */}
        <div className="quotation-footer-container print:break-inside-avoid mt-auto pt-3 print:pt-1.5 space-y-1 print:space-y-0.5">
          <div className="text-center">
            <p className="text-[10px] sm:text-[11px] font-bold tracking-widest text-slate-500 uppercase print:text-[8.5px] leading-tight">
              THIS IS A COMPUTER GENERATED BILL
            </p>
            <p className="text-xs sm:text-[13px] font-black tracking-wide text-orange-600 uppercase print:text-[10px] mt-0.5 leading-tight">
              THANK YOU FOR YOUR BUSINESS!
            </p>
          </div>
          <SubtleCurvedOrangeFooter />
        </div>
      </div>
    </div>
  );
};
