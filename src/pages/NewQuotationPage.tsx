import React, { useState, useEffect, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer, InvoiceLineItem, QuotationStatus } from '../types';
import { CustomerSelector } from '../components/CustomerSelector';
import { InvoiceItemTable } from '../components/InvoiceItemTable';
import { InvoiceTotals } from '../components/InvoiceTotals';
import { QuotationPreview } from '../components/QuotationPreview';
import { INDIAN_STATES } from '../constants/states';
import { calculateInvoiceTotals, calculateLineItem, MAX_LINE_ITEMS } from '../utils/gst';
import { getTodayISO, getDueDateISO } from '../utils/date';
import {
  FileCheck2,
  Save,
  Eye,
  ArrowLeft,
  Calendar,
} from 'lucide-react';

interface NewQuotationPageProps {
  editId?: string;
  onNavigate: (page: string, id?: string) => void;
}

export const NewQuotationPage: React.FC<NewQuotationPageProps> = ({ editId, onNavigate }) => {
  const {
    quotations,
    customers,
    services,
    companyDetails,
    activeCompanyId,
    addQuotation,
    updateQuotation,
    addCustomer,
    updateCompanyDetails,
  } = useBilling();
  const { showToast } = useToast();

  const existingQuotation = editId
    ? quotations.find((q) => q.id === editId)
    : undefined;

  const generateNextQuotationNumber = () => {
    const prefix = companyDetails.quotationPrefix || 'SJEM/QTN/26-27/';
    const num = String(quotations.length + 1).padStart(3, '0');
    return prefix.endsWith('/') ? `${prefix}${num}` : `${prefix}/${num}`;
  };

  const [quotationNumber, setQuotationNumber] = useState(
    existingQuotation?.quotationNumber || generateNextQuotationNumber()
  );
  const [quotationDate, setQuotationDate] = useState(
    existingQuotation?.quotationDate || getTodayISO()
  );
  const [validUntil, setValidUntil] = useState(
    existingQuotation?.validUntil || getDueDateISO(15)
  );
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | undefined>(
    existingQuotation?.customer || customers[0]
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    existingQuotation?.placeOfSupply ||
      selectedCustomer?.state ||
      companyDetails.state ||
      'Andhra Pradesh'
  );
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState(
    existingQuotation?.placeOfSupplyCode ||
      selectedCustomer?.stateCode ||
      companyDetails.stateCode ||
      '37'
  );
  const [status, setStatus] = useState<QuotationStatus>(
    existingQuotation?.status || 'DRAFT'
  );
  const [notes, setNotes] = useState(existingQuotation?.notes || '');
  const [terms, setTerms] = useState(
    existingQuotation?.termsAndConditions ||
      companyDetails.quotationTerms ||
      companyDetails.termsAndConditions ||
      ''
  );

  useEffect(() => {
    if (!editId) {
      setTerms(companyDetails.quotationTerms || companyDetails.termsAndConditions || '');
    }
  }, [editId, companyDetails.quotationTerms, companyDetails.termsAndConditions]);

  const [showPreview, setShowPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const isInterState = useMemo(() => {
    return placeOfSupplyCode !== (companyDetails.stateCode || '37');
  }, [placeOfSupplyCode, companyDetails.stateCode]);

  const [items, setItems] = useState<InvoiceLineItem[]>(() => {
    if (existingQuotation && existingQuotation.items.length > 0) {
      return existingQuotation.items;
    }
    const defaultSrv = services[0];
    return [
      calculateLineItem(
        {
          id: 'item-1',
          serviceId: defaultSrv?.id,
          description: defaultSrv?.name || 'Earthmoving Machinery Rental Charges',
          productDescription: defaultSrv?.description || '',
          hsnSac: defaultSrv?.hsnSac || companyDetails.defaultHsnSac || '9973',
          quantity: 8,
          unit: defaultSrv?.unit || 'Hours',
          rate: defaultSrv?.defaultRate ?? defaultSrv?.rate ?? 1400,
          gstRate: defaultSrv?.gstPercent ?? defaultSrv?.defaultGstRate ?? companyDetails.defaultGstRate ?? 18,
        },
        false
      ),
    ];
  });

  useEffect(() => {
    setItems((prevItems) =>
      prevItems.map((it) =>
        calculateLineItem(
          {
            id: it.id,
            serviceId: it.serviceId,
            description: it.description,
            productDescription: it.productDescription || '',
            hsnSac: it.hsnSac,
            quantity: it.quantity,
            unit: it.unit,
            rate: it.rate,
            gstRate: it.gstRate,
          },
          isInterState
        )
      )
    );
  }, [isInterState]);

  const handleSelectCustomer = (cust: Customer) => {
    setSelectedCustomer(cust);
    setPlaceOfSupply(cust.state);
    setPlaceOfSupplyCode(cust.stateCode);
  };

  const handlePlaceOfSupplyChange = (stateName: string) => {
    const st = INDIAN_STATES.find((s) => s.name === stateName);
    setPlaceOfSupply(stateName);
    if (st) setPlaceOfSupplyCode(st.code);
  };

  const totals = useMemo(() => {
    return calculateInvoiceTotals(items, isInterState);
  }, [items, isInterState]);

  const handleSave = async (overrideStatus?: QuotationStatus) => {
    if (!quotationNumber.trim()) {
      showToast('Quotation number is required.', 'error');
      return;
    }
    if (!selectedCustomer) {
      showToast('Please select or add a customer before saving.', 'error');
      return;
    }
    if (items.length === 0 || items.every((i) => !i.description.trim())) {
      showToast('Please add at least one machinery/service line item.', 'error');
      return;
    }
    if (items.length > MAX_LINE_ITEMS) {
      showToast(`A quotation cannot exceed ${MAX_LINE_ITEMS} line items.`, 'error');
      return;
    }

    const duplicate = quotations.find(
      (q) =>
        q.quotationNumber.trim().toLowerCase() === quotationNumber.trim().toLowerCase() &&
        q.id !== editId
    );
    if (duplicate) {
      showToast(`Quotation number "${quotationNumber}" already exists.`, 'error');
      return;
    }

    const finalStatus = overrideStatus || status;

    const payload = {
      quotationNumber: quotationNumber.trim(),
      quotationDate,
      validUntil,
      status: finalStatus,
      customerId: selectedCustomer.id,
      customer: selectedCustomer,
      placeOfSupply,
      placeOfSupplyCode,
      companySnapshot: existingQuotation?.companySnapshot || companyDetails,
      items: items.map((it) => ({
        ...it,
        productDescription: (it.productDescription || '').trim(),
      })),
      subtotal: totals.taxableAmount,
      totalTaxableAmount: totals.taxableAmount,
      cgst: totals.cgstAmount,
      sgst: totals.sgstAmount,
      igst: totals.igstAmount,
      totalGst: totals.totalGstAmount,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal,
      amountInWords: totals.amountInWords,
      notes: notes.trim() || undefined,
      termsAndConditions: terms.trim() || undefined,
    };

    setIsSaving(true);
    try {
      if (editId && existingQuotation) {
        await updateQuotation(editId, payload);
        showToast(`Quotation ${quotationNumber} updated!`, 'success');
        onNavigate('quotation-detail', editId);
      } else {
        const newId = await addQuotation({
          ...payload,
          status: 'DRAFT',
        });
        if (finalStatus !== 'DRAFT') {
          await updateQuotation(newId, { status: finalStatus });
        }
        showToast(`Quotation ${quotationNumber} created!`, 'success');
        onNavigate('quotation-detail', newId);
      }
    } catch (err: any) {
      showToast(err?.message || 'Error saving quotation', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const previewQuotationObject = {
    id: editId || 'preview-temp',
    userId: '',
    quotationNumber,
    quotationDate,
    validUntil,
    status,
    customerId: selectedCustomer?.id || '',
    customer: selectedCustomer || {
      id: '',
      name: 'Sample Customer',
      companyName: 'Sample Company',
      address: 'Address',
      city: 'Guntur',
      state: placeOfSupply,
      stateCode: placeOfSupplyCode,
      phone: '',
    },
    placeOfSupply,
    placeOfSupplyCode,
    companySnapshot: companyDetails,
    items,
    subtotal: totals.taxableAmount,
    totalTaxableAmount: totals.taxableAmount,
    cgst: totals.cgstAmount,
    sgst: totals.sgstAmount,
    igst: totals.igstAmount,
    totalGst: totals.totalGstAmount,
    roundOff: totals.roundOff,
    grandTotal: totals.grandTotal,
    amountInWords: totals.amountInWords,
    notes,
    termsAndConditions: terms,
    createdAt: '',
    updatedAt: '',
    createdBy: '',
    updatedBy: '',
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('quotations')}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              {editId ? `Edit Quotation — ${quotationNumber}` : 'Create New Quotation'}
            </h1>
            <p className="text-xs text-slate-500">
              Prepare commercial machinery rental or earthwork proposals with full GST calculation.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4 text-blue-600" />
            <span>{showPreview ? 'Back to Editor' : 'Live A4 Preview'}</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave('DRAFT')}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(status === 'DRAFT' ? 'SENT' : status)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{editId ? 'Update Quotation' : 'Save & Finalize Quotation'}</span>
          </button>
        </div>
      </div>

      {showPreview ? (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 flex items-center justify-between">
            <span className="font-medium">
              Previewing A4 Quotation layout. Click &ldquo;Save &amp; Finalize Quotation&rdquo; above to save.
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="font-bold text-blue-700 underline cursor-pointer"
            >
              Return to Form
            </button>
          </div>
          <QuotationPreview quotation={previewQuotationObject} company={companyDetails} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quotation Metadata Card */}
          <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quotation Number *
              </label>
              <div className="relative">
                <FileCheck2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={quotationNumber}
                  onChange={(e) => setQuotationNumber(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quotation Date *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={quotationDate}
                  onChange={(e) => setQuotationDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Valid Until
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Place of Supply (State) *
              </label>
              <select
                value={placeOfSupply}
                onChange={(e) => handlePlaceOfSupplyChange(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none cursor-pointer"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.name}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quotation Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as QuotationStatus)}
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none cursor-pointer"
              >
                <option value="DRAFT">Draft</option>
                <option value="SENT">Sent</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
                <option value="EXPIRED">Expired</option>
                {status === 'CONVERTED' && <option value="CONVERTED">Converted</option>}
              </select>
            </div>
          </div>

          {/* Customer Selector */}
          <CustomerSelector
            customers={customers}
            selectedCustomerId={selectedCustomer?.id || ''}
            onSelectCustomer={handleSelectCustomer}
            onAddNewCustomer={addCustomer}
            activeCompanyId={activeCompanyId}
          />

          {/* Line Items Table */}
          <InvoiceItemTable
            items={items}
            services={services}
            isInterState={isInterState}
            defaultHsnSac={companyDetails.defaultHsnSac || '9973'}
            defaultGstRate={companyDetails.defaultGstRate ?? 18}
            onChangeItems={setItems}
          />

          {/* Bottom Grid: Notes & Terms + Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900">
                Quotation Notes & Commercial Terms
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Proposal Notes / Mobilization Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Mobilization charges extra as applicable. Rates valid for 15 days."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Terms & Conditions
                </label>
                <textarea
                  rows={4}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none leading-relaxed"
                />
              </div>
            </div>

            <div className="lg:col-span-5">
              <InvoiceTotals
                {...totals}
                isInterState={isInterState}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
