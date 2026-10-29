import React, { useState, useEffect, useRef } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer, InvoiceItem } from '../types';
import { generateInvoiceNumber } from '../utils/invoiceNumber';
import { formatCompanyInvoiceNumber, getFallbackNextSequence } from '../utils/companyNumbering';
import { getTodayDateString } from '../utils/date';
import { calculateInvoiceTotals, calculateItemGst } from '../utils/gstCalculator';
import { numberToWords } from '../utils/numberToWords';
import { createDocumentId } from '../utils/createDocumentId';
import { auth } from '../lib/firebase';
import { appRoutes } from '../utils/routes';
import { CustomerSelector } from '../components/CustomerSelector';
import { InvoiceItemTable } from '../components/InvoiceItemTable';
import { InvoiceTotals } from '../components/InvoiceTotals';
import { ArrowLeft, Save, FileCheck, MapPin, Truck, Hash, AlertTriangle, Landmark } from 'lucide-react';
import {
  getActiveBankAccounts,
  getDefaultBankAccount,
  formatBankAccountOption,
  createBankAccountSnapshot,
  resolveInvoiceTerms,
  maskAccountNumber,
} from '../utils/bankAccounts';

interface NewInvoicePageProps {
  onNavigate: (path: string) => void;
  invoiceId?: string;
}

export const NewInvoicePage: React.FC<NewInvoicePageProps> = ({ onNavigate, invoiceId }) => {
  const {
    invoices,
    customers,
    companyDetails,
    addInvoice,
    updateInvoice,
    getInvoiceById,
    getCustomerById,
    activeCompanyId,
    activeCompany,
    isCompanySetupComplete,
    allocateDocumentNumber,
  } = useBilling();
  const { showToast } = useToast();
  const existingInvoice = invoiceId ? getInvoiceById(invoiceId) : undefined;
  const isSavingRef = useRef(false);
  const createOperationIdRef = useRef<string | null>(null);
  const createInvocationCountRef = useRef(0);
  const [isSaving, setIsSaving] = useState(false);

  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});

  const markDirty = (field: string) => {
    setDirtyFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const [invoiceDate, setInvoiceDate] = useState(() => existingInvoice?.invoiceDate ?? getTodayDateString());
  const defaultPrefix = companyDetails.invoicePrefix || (activeCompanyId === 'mnts' ? 'MNTS' : 'SJEM');
  const [invoiceNumber, setInvoiceNumber] = useState(() =>
    existingInvoice?.invoiceNumber ??
    formatCompanyInvoiceNumber(
      defaultPrefix,
      getFallbackNextSequence(invoices, activeCompanyId, 'invoice', existingInvoice?.invoiceDate ?? getTodayDateString()),
      existingInvoice?.invoiceDate ?? getTodayDateString()
    )
  );

  const [dueDate, setDueDate] = useState(() => {
    if (existingInvoice) return existingInvoice.dueDate || '';
    const dueDays = companyDetails.defaultDueDays ?? 15;
    if (!dueDays) return '';
    const d = new Date();
    d.setDate(d.getDate() + dueDays);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(() =>
    existingInvoice?.customer || (existingInvoice?.customerId ? getCustomerById(existingInvoice.customerId) || null : customers[0] || null)
  );

  const [placeOfSupply, setPlaceOfSupply] = useState(
    () => existingInvoice?.placeOfSupply ?? (companyDetails.defaultPlaceOfSupply || companyDetails.state || 'Karnataka')
  );
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState(
    () => existingInvoice?.placeOfSupplyCode ?? (companyDetails.defaultPlaceOfSupplyCode || companyDetails.stateCode || '29')
  );
  const [siteLocation, setSiteLocation] = useState(existingInvoice?.siteLocation || '');
  const [vehicleNumber, setVehicleNumber] = useState(existingInvoice?.vehicleNumber || '');
  const [workOrderNumber, setWorkOrderNumber] = useState(existingInvoice?.workOrderNumber || '');
  const [status, setStatus] = useState<'pending' | 'paid' | 'overdue' | 'draft'>(existingInvoice?.status || 'pending');
  const [notes, setNotes] = useState(() => existingInvoice?.notes || companyDetails.defaultNotes || '');
  const [terms, setTerms] = useState(() => existingInvoice?.terms || resolveInvoiceTerms(companyDetails));
  const activeBankAccounts = getActiveBankAccounts(companyDetails);
  const defaultBank = getDefaultBankAccount(companyDetails);
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(
    () => existingInvoice?.bankAccountId || existingInvoice?.bankAccountSnapshot?.id || defaultBank?.id || (activeBankAccounts[0]?.id ?? '')
  );

  const isInterState = placeOfSupplyCode !== companyDetails.stateCode;
  const previousInterState = useRef(isInterState);

  useEffect(() => {
    if (previousInterState.current !== isInterState) {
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
      previousInterState.current = isInterState;
    }
  }, [isInterState]);

  const [items, setItems] = useState<InvoiceItem[]>(() => existingInvoice?.items || [
    {
      id: 'item-1',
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
    },
  ]);

  // Reactive sync when companyDetails/settings or invoices change, updating non-dirtied fields
  useEffect(() => {
    if (invoiceId) return;
    if (!dirtyFields.invoiceNumber) {
      const pfx = companyDetails.invoicePrefix || (activeCompanyId === 'mnts' ? 'MNTS' : 'SJEM');
      setInvoiceNumber(formatCompanyInvoiceNumber(pfx, getFallbackNextSequence(invoices, activeCompanyId, 'invoice', invoiceDate), invoiceDate));
    }

    if (!dirtyFields.dueDate) {
      const dueDays = companyDetails.defaultDueDays ?? 15;
      if (dueDays) {
        const d = new Date();
        d.setDate(d.getDate() + dueDays);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        setDueDate(`${year}-${month}-${day}`);
      } else {
        setDueDate('');
      }
    }

    if (!dirtyFields.placeOfSupply && !selectedCustomer) {
      setPlaceOfSupply(companyDetails.defaultPlaceOfSupply || companyDetails.state || 'Karnataka');
    }

    if (!dirtyFields.placeOfSupplyCode && !selectedCustomer) {
      setPlaceOfSupplyCode(companyDetails.defaultPlaceOfSupplyCode || companyDetails.stateCode || '29');
    }

    if (!dirtyFields.notes) {
      setNotes(companyDetails.defaultNotes || '');
    }

    if (!dirtyFields.terms) {
      setTerms(resolveInvoiceTerms(companyDetails));
    }

    if (!dirtyFields.bankAccount && !invoiceId) {
      const def = getDefaultBankAccount(companyDetails);
      setSelectedBankAccountId(def?.id || (getActiveBankAccounts(companyDetails)[0]?.id ?? ''));
    }

    if (!dirtyFields.items) {
      setItems((prevItems) => {
        if (prevItems.length === 1 && !prevItems[0].description) {
          return [
            {
              ...prevItems[0],
              hsnSac: companyDetails.defaultHsnSac || '9973',
              gstRate: companyDetails.defaultGstRate ?? 18,
            },
          ];
        }
        return prevItems;
      });
    }
  }, [companyDetails, invoices.length, invoiceId, invoiceDate]);

  const handleSelectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    markDirty('placeOfSupply');
    markDirty('placeOfSupplyCode');
    if (c.state) setPlaceOfSupply(c.state);
    if (c.stateCode) setPlaceOfSupplyCode(c.stateCode);
  };

  const totals = calculateInvoiceTotals(items);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceId) {
      const operationId = createOperationIdRef.current || createDocumentId('inv');
      createOperationIdRef.current = operationId;
      createInvocationCountRef.current += 1;
      if (import.meta.env.DEV) {
        console.log('[CREATE DEBUG]', {
          operationId,
          documentId: operationId,
          collection: 'invoices',
          timestamp: new Date().toISOString(),
          authUid: auth?.currentUser?.uid ?? null,
          handlerInvocationCount: createInvocationCountRef.current,
        });
      }
    }
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    if (!invoiceId && activeCompanyId === 'mnts' && !isCompanySetupComplete(companyDetails)) {
      showToast('Cannot issue invoice: M N TRADING AND SERVICES setup is incomplete. Enter GSTIN & bank details in Settings first.', 'error');
      isSavingRef.current = false;
      setIsSaving(false);
      return;
    }
    if (!selectedCustomer) {
      showToast('Please select or create a customer first', 'error');
      isSavingRef.current = false;
      setIsSaving(false);
      return;
    }
    if (items.length === 0) {
      showToast('Please add at least one line item', 'error');
      isSavingRef.current = false;
      setIsSaving(false);
      return;
    }
    if (items.length > 20) {
      showToast('Invoices support a maximum of 20 items', 'error');
      isSavingRef.current = false;
      setIsSaving(false);
      return;
    }

    try {
      const words = numberToWords(totals.grandTotal);
      let assignedInvoiceNumber = existingInvoice?.invoiceNumber || invoiceNumber;
      if (!existingInvoice && !dirtyFields.invoiceNumber) {
        try {
          assignedInvoiceNumber = await allocateDocumentNumber('invoice', activeCompanyId, invoiceDate);
        } catch {
          assignedInvoiceNumber = invoiceNumber;
        }
      }
      const activeBanks = getActiveBankAccounts(companyDetails);
      let chosenBank = activeBanks.find((a) => a.id === selectedBankAccountId);

      // Support existing invoice preserving its snapshot if account was later deactivated or legacy
      if (!chosenBank && existingInvoice && (existingInvoice.bankAccountId === selectedBankAccountId || existingInvoice.bankAccountSnapshot?.id === selectedBankAccountId)) {
        chosenBank = existingInvoice.bankAccountSnapshot ? {
          id: existingInvoice.bankAccountSnapshot.id || selectedBankAccountId,
          accountName: existingInvoice.bankAccountSnapshot.accountName || existingInvoice.bankAccountSnapshot.bankName,
          bankName: existingInvoice.bankAccountSnapshot.bankName,
          accountHolderName: existingInvoice.bankAccountSnapshot.accountHolderName,
          accountNumber: existingInvoice.bankAccountSnapshot.accountNumber,
          ifscCode: existingInvoice.bankAccountSnapshot.ifscCode,
          branch: existingInvoice.bankAccountSnapshot.branch,
          upiId: existingInvoice.bankAccountSnapshot.upiId,
          isActive: true,
          isDefault: false,
        } : undefined;
      }

      if (!chosenBank) {
        chosenBank = getDefaultBankAccount(companyDetails) || activeBanks[0];
      }

      const bankAccountSnapshot = chosenBank
        ? createBankAccountSnapshot(chosenBank, companyDetails)
        : (existingInvoice?.bankAccountSnapshot || undefined);

      const invoiceData = {
        invoiceNumber: assignedInvoiceNumber,
        invoiceDate,
        dueDate: dueDate || undefined,
        customerId: selectedCustomer.id,
        customer: selectedCustomer,
        placeOfSupply,
        placeOfSupplyCode,
        isInterState,
        vehicleNumber: vehicleNumber || undefined,
        siteLocation: siteLocation || undefined,
        workOrderNumber: workOrderNumber || undefined,
        bankAccountId: chosenBank?.id || selectedBankAccountId || undefined,
        bankAccountSnapshot: bankAccountSnapshot || undefined,
        items,
        taxableAmount: totals.taxableAmount,
        cgstAmount: totals.cgstAmount,
        sgstAmount: totals.sgstAmount,
        igstAmount: totals.igstAmount,
        totalGstAmount: totals.totalGstAmount,
        roundOff: totals.roundOff,
        grandTotal: totals.grandTotal,
        amountInWords: words,
        status,
        notes: notes || undefined,
        terms: terms || undefined,
      };

      if (invoiceId) {
        if (!existingInvoice) throw new Error('Invoice is not available for editing');
        await updateInvoice(invoiceId, invoiceData);
        showToast('Invoice updated successfully', 'success');
        onNavigate(appRoutes.invoice(invoiceId));
      } else {
        const operationId = createOperationIdRef.current!;
        const newInvoiceId = await addInvoice(invoiceData, operationId);
        showToast('Tax invoice created successfully!', 'success');
        onNavigate(appRoutes.invoice(newInvoiceId));
      }
    } catch (err: any) {
      if (!invoiceId) console.error('Failed to create invoice:', err);
      showToast(invoiceId ? 'Failed to update invoice' : 'Failed to save invoice', 'error');
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  if (invoiceId && !existingInvoice) {
    return (
      <div className="text-center py-16 space-y-4">
        <p className="text-sm font-semibold text-neutral-600">Invoice not found.</p>
        <button type="button" onClick={() => onNavigate(appRoutes.invoices)} className="px-4 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl">
          Back to Invoices
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onNavigate(appRoutes.invoices)}
            className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer"
          >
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
              {invoiceId ? 'Edit Tax Invoice' : 'Create GST Tax Invoice'}
            </h1>
            <p className="text-xs text-neutral-500">
              {invoiceId ? `Editing Invoice ${existingInvoice?.invoiceNumber}` : 'Generate official A4 tax bill for earthworks and heavy machinery rentals'}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-amber-600/20 transition-all cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving changes...' : invoiceId ? 'Save Changes' : 'Save & View Invoice'}</span>
        </button>
      </div>

      {/* Incomplete Setup Warning */}
      {!isCompanySetupComplete(companyDetails) && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950">
            <h4 className="font-bold text-sm text-amber-900">
              {activeCompany.name} — Setup Incomplete
            </h4>
            <p className="mt-0.5 text-neutral-700">
              Official tax invoices require valid GSTIN, PAN, and registered bank details. Please configure Company & Bank Settings before creating invoices.
            </p>
          </div>
        </div>
      )}

      {/* Invoice Meta Grid */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-amber-600" />
            Invoice Number *
          </label>
          <input
            type="text"
            required
            value={invoiceNumber}
            readOnly={!!invoiceId}
            onChange={(e) => {
              markDirty('invoiceNumber');
              setInvoiceNumber(e.target.value);
            }}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl font-mono font-bold text-neutral-900 focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">
            Invoice Date *
          </label>
          <input
            type="date"
            required
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">
            Due Date (Optional)
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => {
              markDirty('dueDate');
              setDueDate(e.target.value);
            }}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">
            Invoice Status
          </label>
          <select
            value={status === 'paid' && !invoiceId ? 'pending' : status}
            onChange={(e) => setStatus(e.target.value as any)}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 outline-none"
          >
            <option value="pending">Pending (Unpaid)</option>
            <option value="draft">Draft</option>
            {invoiceId && status === 'paid' && <option value="paid">Paid</option>}
          </select>
          <span className="text-[10px] text-neutral-500 mt-1 block">
            Paid status is determined automatically by verified payments.
          </span>
        </div>
      </div>

      {/* Bank Account Selection for This Invoice */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex-1 max-w-xl">
          <label className="block text-xs font-bold text-neutral-800 mb-1 flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5 text-amber-600" />
            Bank Account for This Invoice *
          </label>
          <select
            value={selectedBankAccountId}
            onChange={(e) => {
              markDirty('bankAccount');
              setSelectedBankAccountId(e.target.value);
            }}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white font-medium focus:ring-2 focus:ring-amber-500 outline-none"
          >
            {activeBankAccounts.length === 0 ? (
              <option value="">No active bank accounts configured</option>
            ) : (
              activeBankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {formatBankAccountOption(acc)}
                </option>
              ))
            )}
            {existingInvoice?.bankAccountId && !activeBankAccounts.some((a) => a.id === existingInvoice.bankAccountId) && (
              <option value={existingInvoice.bankAccountId}>
                {(existingInvoice.bankAccountSnapshot?.accountName || existingInvoice.bankAccountSnapshot?.bankName || 'Saved Account')} — ending {maskAccountNumber(existingInvoice.bankAccountSnapshot?.accountNumber || '')} (Saved on Invoice)
              </option>
            )}
          </select>
          {activeBankAccounts.length === 0 && (
            <span className="text-[10px] text-amber-700 font-semibold mt-1 block">
              ⚠️ No active bank accounts found for {companyDetails.name || activeCompanyId.toUpperCase()}. Please configure bank accounts in Settings.
            </span>
          )}
        </div>
        <div className="text-left sm:text-right sm:border-l sm:border-neutral-100 sm:pl-4">
          <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-wider">
            Settlement Entity
          </span>
          <span className="text-xs font-bold text-neutral-700">
            {companyDetails.name || activeCompany.name}
          </span>
        </div>
      </div>

      {/* Customer Selection */}
      <CustomerSelector
        selectedCustomer={selectedCustomer}
        onSelectCustomer={handleSelectCustomer}
      />

      {/* Site Location & Machinery Metadata */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-amber-600" />
            Place of Supply / State
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Karnataka"
              value={placeOfSupply}
              onChange={(e) => {
                markDirty('placeOfSupply');
                setPlaceOfSupply(e.target.value);
              }}
              className="flex-1 px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
            />
            <input
              type="text"
              placeholder="Code"
              value={placeOfSupplyCode}
              onChange={(e) => {
                markDirty('placeOfSupplyCode');
                setPlaceOfSupplyCode(e.target.value);
              }}
              className="w-16 px-2 py-2 text-xs border border-neutral-300 rounded-xl font-mono text-center focus:ring-2 focus:ring-amber-500 outline-none"
              title="GST State Code (e.g. 29 for KA)"
            />
          </div>
          <span className="text-[10px] text-neutral-500 mt-1 block">
            {isInterState ? '⚡ Inter-State: IGST applicable' : '✓ Intra-State: CGST + SGST applicable'}
          </span>
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-neutral-500" />
            Site / Work Location
          </label>
          <input
            type="text"
            placeholder="e.g. Metro Line 4 / Devanahalli Project"
            value={siteLocation}
            onChange={(e) => setSiteLocation(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1 flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-neutral-500" />
            Default Vehicle / Machine No
          </label>
          <input
            type="text"
            placeholder="e.g. KA-04-ME-4455"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl font-mono uppercase focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Work Order Number</label>
          <input
            type="text"
            value={workOrderNumber}
            onChange={(e) => setWorkOrderNumber(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>
      </div>

      {/* Line Items Table */}
      <InvoiceItemTable
        items={items}
        isInterState={isInterState}
        maxItems={20}
        onChange={(newItems) => {
          markDirty('items');
          setItems(newItems);
        }}
      />

      {/* Summary Totals */}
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

      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Invoice Notes / Footer Text</label>
          <textarea
            value={notes}
            onChange={(e) => { markDirty('notes'); setNotes(e.target.value); }}
            rows={3}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Terms &amp; Conditions</label>
          <textarea
            value={terms}
            onChange={(e) => { markDirty('terms'); setTerms(e.target.value); }}
            rows={3}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">Invoice Footer (Company Settings)</label>
          <textarea
            value={companyDetails.invoiceFooter || ''}
            readOnly
            rows={3}
            className="w-full px-3 py-2 text-xs border border-neutral-200 rounded-xl bg-neutral-50 text-neutral-600"
          />
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onNavigate(appRoutes.invoices)}
          className="px-5 py-2.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-200 rounded-xl transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs shadow-amber-600/20 transition-all cursor-pointer"
        >
          <FileCheck className="w-4 h-4" />
          <span>{isSaving ? 'Saving changes...' : invoiceId ? 'Save Changes' : 'Save & Generate Invoice'}</span>
        </button>
      </div>
    </form>
  );
};
