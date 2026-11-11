import React, { useState, useEffect, useMemo } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer, InvoiceLineItem, InvoiceStatus, BankAccount } from '../types';
import { CustomerSelector } from '../components/CustomerSelector';
import { InvoiceItemTable } from '../components/InvoiceItemTable';
import { InvoiceTotals } from '../components/InvoiceTotals';
import { InvoicePreview } from '../components/InvoicePreview';
import { INDIAN_STATES } from '../constants/states';
import { calculateInvoiceTotals, calculateLineItem, MAX_LINE_ITEMS } from '../utils/gst';
import { getTodayISO, getDueDateISO } from '../utils/date';
import {
  FileText,
  Save,
  Eye,
  ArrowLeft,
  Truck,
  Calendar,
  MapPin,
  Landmark,
} from 'lucide-react';

interface NewInvoicePageProps {
  editId?: string;
  onNavigate: (page: string, id?: string) => void;
}

export const NewInvoicePage: React.FC<NewInvoicePageProps> = ({ editId, onNavigate }) => {
  const {
    invoices,
    customers,
    services,
    companyDetails,
    activeCompanyId,
    addInvoice,
    updateInvoice,
    addCustomer,
    updateCompanyDetails,
    getInvoiceById,
  } = useBilling();
  const { showToast } = useToast();

  const existingInvoice = editId ? getInvoiceById(editId) : undefined;

  const generateNextInvoiceNumber = () => {
    const prefix = companyDetails.invoicePrefix || 'SJEM/26-27/';
    const num = String(invoices.length + 1).padStart(3, '0');
    return prefix.endsWith('/') ? `${prefix}${num}` : `${prefix}/${num}`;
  };

  const [invoiceNumber, setInvoiceNumber] = useState(
    existingInvoice?.invoiceNumber || generateNextInvoiceNumber()
  );
  const [invoiceDate, setInvoiceDate] = useState(existingInvoice?.invoiceDate || getTodayISO());
  const [dueDate, setDueDate] = useState(existingInvoice?.dueDate || getDueDateISO(15));
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | undefined>(
    existingInvoice?.customer || customers[0]
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    existingInvoice?.placeOfSupply || selectedCustomer?.state || companyDetails.state || 'Andhra Pradesh'
  );
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState(
    existingInvoice?.placeOfSupplyCode || selectedCustomer?.stateCode || companyDetails.stateCode || '37'
  );
  const [vehicleNumber, setVehicleNumber] = useState(existingInvoice?.vehicleNumber || '');
  const [siteLocation, setSiteLocation] = useState(existingInvoice?.siteLocation || '');
  const [workOrderRef, setWorkOrderRef] = useState(existingInvoice?.workOrderNumber || '');
  const [status, setStatus] = useState<InvoiceStatus>(existingInvoice?.status || 'pending');
  const [notes, setNotes] = useState(existingInvoice?.notes || '');
  const [terms, setTerms] = useState(
    existingInvoice?.terms || companyDetails.invoiceTerms || companyDetails.termsAndConditions || ''
  );

  // Bank Account Selection for this invoice
  const bankAccounts = useMemo(() => companyDetails.bankAccounts || [], [companyDetails.bankAccounts]);
  const defaultBank = useMemo(() => {
    return bankAccounts.find((b) => b.isDefault) || bankAccounts[0];
  }, [bankAccounts]);

  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(
    existingInvoice?.bankAccountId || defaultBank?.id || ''
  );

  useEffect(() => {
    if (!editId) {
      if (!selectedBankAccountId && defaultBank?.id) {
        setSelectedBankAccountId(defaultBank.id);
      }
      setTerms(companyDetails.invoiceTerms || companyDetails.termsAndConditions || '');
    }
  }, [editId, defaultBank, selectedBankAccountId, companyDetails.invoiceTerms, companyDetails.termsAndConditions]);

  const [showPreview, setShowPreview] = useState(false);

  const isInterState = useMemo(() => {
    return placeOfSupplyCode !== (companyDetails.stateCode || '37');
  }, [placeOfSupplyCode, companyDetails.stateCode]);

  const [items, setItems] = useState<InvoiceLineItem[]>(() => {
    if (existingInvoice && existingInvoice.items.length > 0) {
      return existingInvoice.items;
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

  const activeBankSnapshot = useMemo(() => {
    if (selectedBankAccountId) {
      const found = bankAccounts.find((b) => b.id === selectedBankAccountId);
      if (found) {
        return {
          id: found.id,
          accountName: found.accountName,
          bankName: found.bankName,
          accountHolderName: found.accountHolderName || companyDetails.name,
          accountNumber: found.accountNumber,
          ifscCode: found.ifscCode,
          branch: found.branch || '',
          upiId: found.upiId,
        };
      }
    }
    if (existingInvoice?.bankAccountSnapshot) {
      return existingInvoice.bankAccountSnapshot;
    }
    if (defaultBank) {
      return {
        id: defaultBank.id,
        accountName: defaultBank.accountName,
        bankName: defaultBank.bankName,
        accountHolderName: defaultBank.accountHolderName || companyDetails.name,
        accountNumber: defaultBank.accountNumber,
        ifscCode: defaultBank.ifscCode,
        branch: defaultBank.branch || '',
        upiId: defaultBank.upiId,
      };
    }
    return {
      id: 'legacy_bank',
      bankName: companyDetails.bankName || '',
      accountName: companyDetails.name || '',
      accountHolderName: companyDetails.name || '',
      accountNumber: companyDetails.accountNumber || '',
      ifscCode: companyDetails.ifscCode || '',
      branch: companyDetails.branch || '',
      upiId: companyDetails.upiId || '',
    };
  }, [selectedBankAccountId, bankAccounts, existingInvoice, defaultBank, companyDetails]);

  const handleSave = async (saveStatus?: InvoiceStatus) => {
    if (!selectedCustomer) {
      showToast('Please select or add a customer before saving.', 'error');
      return;
    }
    if (items.length === 0 || items.every((i) => !i.description.trim())) {
      showToast('Please add at least one machinery/service line item.', 'error');
      return;
    }
    if (items.length > MAX_LINE_ITEMS) {
      showToast(`An invoice cannot exceed ${MAX_LINE_ITEMS} line items.`, 'error');
      return;
    }

    const rawStatus = saveStatus || status;
    const normalizedStatus: 'paid' | 'pending' | 'overdue' | 'draft' =
      rawStatus === 'paid' || rawStatus === 'overdue' || rawStatus === 'draft'
        ? rawStatus
        : 'pending';

    const payload = {
      invoiceNumber: invoiceNumber.trim(),
      invoiceDate,
      dueDate,
      customerId: selectedCustomer.id,
      customer: selectedCustomer,
      placeOfSupply,
      placeOfSupplyCode,
      vehicleNumber: vehicleNumber.trim() || undefined,
      siteLocation: siteLocation.trim() || undefined,
      workOrderNumber: workOrderRef.trim() || undefined,
      items: items.map((it) => ({
        ...it,
        productDescription: (it.productDescription || '').trim(),
      })),
      ...totals,
      status: normalizedStatus,
      notes: notes.trim() || undefined,
      terms: terms.trim() || undefined,
      bankAccountId: activeBankSnapshot?.id,
      bankAccountSnapshot: activeBankSnapshot,
    };

    try {
      if (editId && existingInvoice) {
        await updateInvoice(editId, payload);
        showToast(`Invoice ${invoiceNumber} updated successfully!`, 'success');
        onNavigate('invoice-detail', editId);
      } else {
        const newId = await addInvoice(payload);
        showToast(`Invoice ${invoiceNumber} created!`, 'success');
        onNavigate('invoice-detail', newId);
      }
    } catch (err: any) {
      showToast(err?.message || 'Error saving invoice', 'error');
    }
  };

  const previewNormalizedStatus: 'paid' | 'pending' | 'overdue' | 'draft' =
    status === 'paid' || status === 'overdue' || status === 'draft' ? status : 'pending';

  const previewInvoiceObject = {
    id: editId || 'preview-temp',
    invoiceNumber,
    invoiceDate,
    dueDate,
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
    vehicleNumber,
    siteLocation,
    workOrderNumber: workOrderRef,
    items,
    ...totals,
    status: previewNormalizedStatus,
    notes,
    terms,
    bankAccountId: activeBankSnapshot?.id,
    bankAccountSnapshot: activeBankSnapshot,
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              {editId ? `Edit Tax Invoice — ${invoiceNumber}` : 'Create New GST Tax Invoice'}
            </h1>
            <p className="text-xs text-slate-500">
              Auto-calculates CGST+SGST for intra-state ({companyDetails.state}) or IGST for inter-state supplies.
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
            onClick={() => handleSave('draft')}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
          >
            Save as Draft
          </button>
          <button
            type="button"
            onClick={() => handleSave()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{editId ? 'Update Invoice' : 'Save & Generate Invoice'}</span>
          </button>
        </div>
      </div>

      {showPreview ? (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 flex items-center justify-between">
            <span className="font-medium">
              Previewing A4 Tax Invoice layout. Click &ldquo;Save &amp; Generate Invoice&rdquo; above to finalize.
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="font-bold text-blue-700 underline cursor-pointer"
            >
              Return to Form
            </button>
          </div>
          <InvoicePreview invoice={previewInvoiceObject} company={companyDetails} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Invoice Metadata & Machinery Reference Card */}
          <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Number *
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono font-bold border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Date *
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none cursor-pointer"
              >
                <option value="unpaid">Unpaid / Pending</option>
                <option value="partially_paid">Partially Paid</option>
                <option value="paid">Paid</option>
                <option value="draft">Draft</option>
              </select>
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
              <p className="text-[10px] mt-1 font-semibold text-blue-600">
                {isInterState
                  ? 'Inter-State Supply → IGST Applies'
                  : `Intra-State (${companyDetails.state}) → CGST + SGST Applies`}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Machine / Vehicle Reg No.
              </label>
              <div className="relative">
                <Truck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="e.g. AP-07-TG-4590 / EX-200"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  className="w-full pl-9 pr-3 py-2 text-xs font-mono border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Work Site Location
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="e.g. Amaravati Seed Access Road"
                  value={siteLocation}
                  onChange={(e) => setSiteLocation(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                WO / Log Sheet Ref
              </label>
              <input
                type="text"
                placeholder="e.g. WO/2026/108"
                value={workOrderRef}
                onChange={(e) => setWorkOrderRef(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
              />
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

          {/* Bottom Grid: Bank Account Selector, Notes & Terms + Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
              <h3 className="text-sm font-bold text-slate-900">
                Bank Account, Notes & Invoice Terms
              </h3>

              {/* Bank Account Selection */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Landmark className="w-3.5 h-3.5 text-blue-600" />
                  <span>Bank Account for Payment Remittance</span>
                </label>
                {bankAccounts.length > 0 ? (
                  <select
                    value={selectedBankAccountId}
                    onChange={(e) => setSelectedBankAccountId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none cursor-pointer"
                  >
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.accountName || acc.bankName} — {acc.bankName} (A/c: {acc.accountNumber})
                        {acc.isDefault ? ' [Default]' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-slate-500">
                    Using company profile bank details ({companyDetails.bankName} -{' '}
                    {companyDetails.accountNumber}). You can manage multiple bank accounts in Settings.
                  </p>
                )}
                {activeBankSnapshot && activeBankSnapshot.accountNumber && (
                  <div className="text-[11px] text-slate-600 grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono">
                    <div>
                      <span className="text-slate-400 font-sans">Bank:</span>{' '}
                      {activeBankSnapshot.bankName}
                    </div>
                    <div>
                      <span className="text-slate-400 font-sans">A/c:</span>{' '}
                      {activeBankSnapshot.accountNumber}
                    </div>
                    <div>
                      <span className="text-slate-400 font-sans">IFSC:</span>{' '}
                      {activeBankSnapshot.ifscCode}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer Notes / Diesel & Operator Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Logbook signed by site supervisor attached. Diesel provided by client."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:border-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Invoice Terms & Conditions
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
