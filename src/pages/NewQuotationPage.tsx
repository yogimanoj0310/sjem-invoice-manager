import React, { useEffect, useRef, useState } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer, InvoiceItem, Quotation } from '../types';
import { generateQuotationNumber } from '../utils/quotationNumber';
import { getTodayDateString } from '../utils/date';
import { calculateInvoiceTotals, calculateItemGst } from '../utils/gstCalculator';
import { numberToWords } from '../utils/numberToWords';
import { createDocumentId } from '../utils/createDocumentId';
import { appRoutes } from '../utils/routes';
import { getQuotationFormRequiredFieldFailures, QuotationRuleValidationError } from '../utils/quotationCreateRuleValidation';
import { CustomerSelector } from '../components/CustomerSelector';
import { InvoiceItemTable } from '../components/InvoiceItemTable';
import { InvoiceTotals } from '../components/InvoiceTotals';
import { ArrowLeft, CalendarDays, FileCheck, Hash, MapPin, Save, Truck } from 'lucide-react';
import { resolveQuotationTerms } from '../utils/bankAccounts';

import { formatCompanyQuotationNumber, getFallbackNextSequence } from '../utils/companyNumbering';

interface NewQuotationPageProps {
  onNavigate: (path: string) => void;
  quotationId?: string;
  duplicateQuotationId?: string;
}

function getDateAfterDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const NewQuotationPage: React.FC<NewQuotationPageProps> = ({ onNavigate, quotationId, duplicateQuotationId }) => {
  const {
    quotations,
    customers,
    companyDetails,
    isQuotationsLoading,
    addQuotation,
    updateQuotation,
    getCustomerById,
    activeCompanyId,
    activeCompany,
    allocateDocumentNumber,
  } = useBilling();
  const { showToast } = useToast();
  const existingQuotation = quotationId ? quotations.find((quotation) => quotation.id === quotationId) : undefined;
  const quotationToDuplicate = duplicateQuotationId ? quotations.find((quotation) => quotation.id === duplicateQuotationId) : undefined;
  const submittingRef = useRef(false);
  const operationIdRef = useRef<string | null>(null);
  const handlerInvocationCountRef = useRef(0);
  const [isSaving, setIsSaving] = useState(false);
  const defaultQtnPrefix = companyDetails.quotationPrefix || (activeCompanyId === 'mnts' ? 'MNTS' : 'SJEM');
  const [quotationDate, setQuotationDate] = useState(existingQuotation?.quotationDate || getTodayDateString());
  const [quotationNumber, setQuotationNumber] = useState(() => (
    existingQuotation?.quotationNumber ||
    formatCompanyQuotationNumber(
      defaultQtnPrefix,
      getFallbackNextSequence(quotations, activeCompanyId, 'quotation', existingQuotation?.quotationDate || getTodayDateString()),
      existingQuotation?.quotationDate || getTodayDateString()
    )
  ));
  const [validUntil, setValidUntil] = useState(existingQuotation?.validUntil || getDateAfterDays(30));
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(() => (
    existingQuotation?.customer || quotationToDuplicate?.customer ||
    (existingQuotation?.customerId || quotationToDuplicate?.customerId
      ? getCustomerById(existingQuotation?.customerId || quotationToDuplicate?.customerId || '') || null
      : customers[0] || null)
  ));
  const [placeOfSupply, setPlaceOfSupply] = useState(
    existingQuotation?.placeOfSupply || quotationToDuplicate?.placeOfSupply || companyDetails.defaultPlaceOfSupply || companyDetails.state
  );
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState(
    existingQuotation?.placeOfSupplyCode || quotationToDuplicate?.placeOfSupplyCode || companyDetails.defaultPlaceOfSupplyCode || companyDetails.stateCode
  );
  const [siteLocation, setSiteLocation] = useState(existingQuotation?.siteLocation || quotationToDuplicate?.siteLocation || '');
  const [vehicleNumber, setVehicleNumber] = useState(existingQuotation?.vehicleNumber || quotationToDuplicate?.vehicleNumber || '');
  const [workOrderNumber, setWorkOrderNumber] = useState(existingQuotation?.workOrderNumber || quotationToDuplicate?.workOrderNumber || '');
  const [notes, setNotes] = useState(existingQuotation?.notes ?? quotationToDuplicate?.notes ?? companyDetails.defaultNotes ?? '');
  const [termsAndConditions, setTermsAndConditions] = useState(
    existingQuotation?.termsAndConditions ?? quotationToDuplicate?.termsAndConditions ?? resolveQuotationTerms(companyDetails)
  );
  const [isTermsDirty, setIsTermsDirty] = useState(false);
  const [items, setItems] = useState<InvoiceItem[]>(() => {
    if (existingQuotation) return existingQuotation.items.slice(0, 20);
    if (quotationToDuplicate) {
      return quotationToDuplicate.items.slice(0, 20).map((item) => ({ ...item, id: createDocumentId('item') }));
    }
    return [{
      id: createDocumentId('item'),
      description: '',
      hsnSac: companyDetails.defaultHsnSac || '9973',
      quantity: 1,
      unit: 'Hours',
      rate: 0,
      taxableAmount: 0,
      gstRate: companyDetails.defaultGstRate ?? 18,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalAmount: 0,
    }];
  });
  const isInterState = placeOfSupplyCode !== companyDetails.stateCode;
  const previousInterStateRef = useRef(isInterState);

  useEffect(() => {
    if (quotationId) return;
    setQuotationNumber(generateQuotationNumber(quotations.map((quotation) => quotation.quotationNumber), companyDetails.invoicePrefix));
  }, [quotationId, quotations.length, companyDetails.invoicePrefix]);

  useEffect(() => {
    if (!selectedCustomer && customers.length > 0 && !quotationId) setSelectedCustomer(customers[0]);
  }, [customers, selectedCustomer, quotationId]);

  useEffect(() => {
    if (quotationId || duplicateQuotationId || isTermsDirty) return;
    setTermsAndConditions(resolveQuotationTerms(companyDetails));
  }, [companyDetails, quotationId, duplicateQuotationId, isTermsDirty]);

  useEffect(() => {
    if (previousInterStateRef.current === isInterState) return;
    setItems((currentItems) => currentItems.map((item) => {
      const calculation = calculateItemGst(item.quantity, item.rate, item.gstRate, isInterState);
      return {
        ...item,
        taxableAmount: calculation.taxableAmount,
        cgstAmount: calculation.cgstAmount,
        sgstAmount: calculation.sgstAmount,
        igstAmount: calculation.igstAmount,
        totalAmount: calculation.totalAmount,
      };
    }));
    previousInterStateRef.current = isInterState;
  }, [isInterState]);

  const totals = calculateInvoiceTotals(items);

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    if (customer.state) setPlaceOfSupply(customer.state);
    if (customer.stateCode) setPlaceOfSupplyCode(customer.stateCode);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;
    if (!selectedCustomer) {
      showToast('Please select or create a customer first', 'error');
      return;
    }
    if (items.length === 0) {
      showToast('Please add at least one line item', 'error');
      return;
    }
    if (items.length > 20) {
      showToast('Quotations support a maximum of 20 items', 'error');
      return;
    }

    submittingRef.current = true;
    setIsSaving(true);
    if (!quotationId) {
      const operationId = operationIdRef.current || createDocumentId('qtn');
      operationIdRef.current = operationId;
      handlerInvocationCountRef.current += 1;
      if (import.meta.env.DEV) {
        console.info('[Quotation Create] handler invoked', {
          collection: 'quotations',
          handlerInvocationCount: handlerInvocationCountRef.current,
        });
      }
    }
    try {
      let assignedQuotationNumber = existingQuotation?.quotationNumber || quotationNumber;
      if (!quotationId && !duplicateQuotationId) {
        try {
          assignedQuotationNumber = await allocateDocumentNumber('quotation', activeCompanyId, quotationDate);
        } catch {
          assignedQuotationNumber = quotationNumber;
        }
      }
      const data: Omit<Quotation, 'id' | 'userId' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'> = {
        companyId: existingQuotation?.companyId || activeCompanyId,
        quotationNumber: assignedQuotationNumber,
        quotationDate,
        validUntil,
        customerId: selectedCustomer.id,
        customer: selectedCustomer,
        companySnapshot: companyDetails,
        placeOfSupply,
        placeOfSupplyCode,
        siteLocation: siteLocation || undefined,
        workOrderNumber: workOrderNumber || undefined,
        vehicleNumber: vehicleNumber || undefined,
        items,
        subtotal: totals.taxableAmount,
        totalTaxableAmount: totals.taxableAmount,
        cgst: totals.cgstAmount,
        sgst: totals.sgstAmount,
        igst: totals.igstAmount,
        totalGst: totals.totalGstAmount,
        roundOff: totals.roundOff,
        grandTotal: totals.grandTotal,
        amountInWords: numberToWords(totals.grandTotal),
        notes: notes || undefined,
        termsAndConditions: termsAndConditions || undefined,
        status: existingQuotation?.status || 'DRAFT',
      };

      if (quotationId) {
        if (!existingQuotation) throw new Error('Quotation is not available for editing');
        await updateQuotation(quotationId, data);
        showToast('Quotation updated successfully', 'success');
        onNavigate(appRoutes.quotation(quotationId));
      } else {
        const formFailures = getQuotationFormRequiredFieldFailures(data);
        if (formFailures.length > 0) {
          showToast(`Please correct the quotation fields: ${formFailures.slice(0, 3).join('; ')}`, 'error');
          return;
        }
        const operationId = operationIdRef.current!;
        const createdId = await addQuotation(data, operationId);
        showToast('Quotation created successfully', 'success');
        onNavigate(appRoutes.quotation(createdId));
      }
    } catch (error) {
      console.error('Failed to save quotation:', error);
      showToast(
        error instanceof QuotationRuleValidationError
          ? error.message
          : quotationId ? 'Failed to update quotation' : 'Failed to create quotation',
        'error',
      );
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  if (duplicateQuotationId && isQuotationsLoading && !quotationToDuplicate) {
    return <p className="py-16 text-center text-sm text-neutral-500">Loading quotation to duplicate...</p>;
  }

  if (duplicateQuotationId && !quotationToDuplicate) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Quotation to duplicate was not found.</p>
        <button type="button" onClick={() => onNavigate(appRoutes.quotations)} className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl">Back to Quotations</button>
      </div>
    );
  }

  if (quotationId && !existingQuotation) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Quotation not found.</p>
        <button type="button" onClick={() => onNavigate(appRoutes.quotations)} className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl">
          Back to Quotations
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button type="button" disabled={isSaving} onClick={() => onNavigate(appRoutes.quotations)} className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                {activeCompany.shortName}
              </span>
              <span className="text-xs font-semibold text-neutral-500">{activeCompany.name}</span>
            </div>
            <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
              {quotationId ? 'Edit Quotation' : duplicateQuotationId ? 'Duplicate Quotation' : 'Create Quotation'}
            </h1>
            <p className="text-xs text-neutral-500">
              {quotationId ? `Editing ${existingQuotation?.quotationNumber}` : duplicateQuotationId ? `Based on ${quotationToDuplicate?.quotationNumber}` : 'Prepare a GST quotation for machinery and earthworks'}
            </p>
          </div>
        </div>
        <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer">
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving...' : quotationId ? 'Save Changes' : 'Save Quotation'}</span>
        </button>
      </div>

      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5"><Hash className="w-3.5 h-3.5 text-amber-600" />Quotation No. *</label>
          <input required type="text" readOnly value={quotationId ? existingQuotation?.quotationNumber || quotationNumber : quotationNumber} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl font-mono font-bold text-neutral-900 focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5"><CalendarDays className="w-3.5 h-3.5 text-amber-600" />Quotation Date *</label>
          <input required type="date" value={quotationDate} onChange={(event) => {
            const newDate = event.target.value;
            setQuotationDate(newDate);
            if (!quotationId && !duplicateQuotationId) {
              setQuotationNumber(formatCompanyQuotationNumber(
                defaultQtnPrefix,
                getFallbackNextSequence(quotations, activeCompanyId, 'quotation', newDate),
                newDate
              ));
            }
          }} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Valid Until *</label>
          <input required type="date" min={quotationDate} value={validUntil} onChange={(event) => setValidUntil(event.target.value)} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Status</label>
          <input readOnly value={existingQuotation?.status || 'DRAFT'} className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-neutral-50 font-semibold text-neutral-600" />
        </div>
      </div>

      <CustomerSelector selectedCustomer={selectedCustomer} onSelectCustomer={handleSelectCustomer} />

      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-amber-600" />Place of Supply / State</label>
          <input type="text" value={placeOfSupply} onChange={(event) => setPlaceOfSupply(event.target.value)} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">State Code</label>
          <input type="text" value={placeOfSupplyCode} onChange={(event) => setPlaceOfSupplyCode(event.target.value)} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl font-mono focus:ring-2 focus:ring-amber-500 outline-none" />
          <span className="text-[10px] text-neutral-500 mt-1 block">{isInterState ? 'Inter-State: IGST applicable' : 'Intra-State: CGST + SGST applicable'}</span>
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-neutral-500" />Site / Work Location</label>
          <input type="text" value={siteLocation} onChange={(event) => setSiteLocation(event.target.value)} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5"><Truck className="w-3.5 h-3.5 text-neutral-500" />Default Vehicle / Machine No.</label>
          <input type="text" value={vehicleNumber} onChange={(event) => setVehicleNumber(event.target.value.toUpperCase())} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl font-mono uppercase focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Work Order Number</label>
          <input type="text" value={workOrderNumber} onChange={(event) => setWorkOrderNumber(event.target.value)} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
      </div>

      <InvoiceItemTable items={items} isInterState={isInterState} onChange={setItems} maxItems={20} />
      <InvoiceTotals
        taxableAmount={totals.taxableAmount}
        cgstAmount={totals.cgstAmount}
        sgstAmount={totals.sgstAmount}
        igstAmount={totals.igstAmount}
        totalGstAmount={totals.totalGstAmount}
        roundOff={totals.roundOff}
        grandTotal={totals.grandTotal}
        isInterState={isInterState}
      />

      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Notes</label>
          <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Terms &amp; Conditions</label>
          <textarea rows={3} value={termsAndConditions} onChange={(event) => { setIsTermsDirty(true); setTermsAndConditions(event.target.value); }} className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button type="button" disabled={isSaving} onClick={() => onNavigate(appRoutes.quotations)} className="px-5 py-2.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-200 rounded-xl transition-colors cursor-pointer">Cancel</button>
        <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer">
          <FileCheck className="w-4 h-4" />
          <span>{isSaving ? 'Saving...' : quotationId ? 'Save Changes' : 'Save Quotation'}</span>
        </button>
      </div>
    </form>
  );
};
