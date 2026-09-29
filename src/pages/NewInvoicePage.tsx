import React, { useState, useEffect } from 'react';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Customer, InvoiceItem } from '../types';
import { generateInvoiceNumber } from '../utils/invoiceNumber';
import { getTodayDateString } from '../utils/date';
import { calculateInvoiceTotals } from '../utils/gstCalculator';
import { numberToWords } from '../utils/numberToWords';
import { CustomerSelector } from '../components/CustomerSelector';
import { InvoiceItemTable } from '../components/InvoiceItemTable';
import { InvoiceTotals } from '../components/InvoiceTotals';
import { ArrowLeft, Save, FileCheck, MapPin, Truck, Hash } from 'lucide-react';

interface NewInvoicePageProps {
  onNavigate: (tab: string, param?: string) => void;
}

export const NewInvoicePage: React.FC<NewInvoicePageProps> = ({ onNavigate }) => {
  const { invoices, customers, companyDetails, addInvoice } = useBilling();
  const { showToast } = useToast();

  const [dirtyFields, setDirtyFields] = useState<Record<string, boolean>>({});

  const markDirty = (field: string) => {
    setDirtyFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const [invoiceNumber, setInvoiceNumber] = useState(() => 
    generateInvoiceNumber(invoices.length, companyDetails.invoicePrefix)
  );
  const [invoiceDate, setInvoiceDate] = useState(getTodayDateString());

  const [dueDate, setDueDate] = useState(() => {
    const dueDays = companyDetails.defaultDueDays ?? 15;
    if (!dueDays) return '';
    const d = new Date();
    d.setDate(d.getDate() + dueDays);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(customers[0] || null);

  const [placeOfSupply, setPlaceOfSupply] = useState(
    () => companyDetails.defaultPlaceOfSupply || companyDetails.state || 'Karnataka'
  );
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState(
    () => companyDetails.defaultPlaceOfSupplyCode || companyDetails.stateCode || '29'
  );
  const [siteLocation, setSiteLocation] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [workOrderNumber, setWorkOrderNumber] = useState('');
  const [status, setStatus] = useState<'pending' | 'paid' | 'draft'>('pending');
  const [notes, setNotes] = useState(() => companyDetails.defaultNotes || '');

  const isInterState = placeOfSupplyCode !== companyDetails.stateCode;

  const [items, setItems] = useState<InvoiceItem[]>([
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
    if (!dirtyFields.invoiceNumber) {
      setInvoiceNumber(generateInvoiceNumber(invoices.length, companyDetails.invoicePrefix));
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
  }, [companyDetails, invoices.length]);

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
    if ((handleSubmit as any)._isSaving) return;
    (handleSubmit as any)._isSaving = true;
    if (!selectedCustomer) {
      showToast('Please select or create a customer first', 'error');
      (handleSubmit as any)._isSaving = false;
      return;
    }
    if (items.length === 0) {
      showToast('Please add at least one line item', 'error');
      return;
    }

    try {
      const words = numberToWords(totals.grandTotal);
      const invoiceId = await addInvoice({
        invoiceNumber,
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
        terms: companyDetails.termsAndConditions || undefined,
      });

      showToast('Tax invoice created successfully!', 'success');
      onNavigate('invoice-detail', invoiceId);
      (handleSubmit as any)._isSaving = false;
    } catch (err: any) {
      console.error('Failed to create invoice:', err);
      showToast('Failed to save invoice', 'error');
      (handleSubmit as any)._isSaving = false;
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="p-2 text-neutral-500 hover:text-neutral-800 hover:bg-white rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-neutral-900 tracking-tight">
              Create GST Tax Invoice
            </h1>
            <p className="text-xs text-neutral-500">
              Generate official A4 tax bill for earthworks and heavy machinery rentals
            </p>
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-amber-600/20 transition-all cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Save & View Invoice</span>
        </button>
      </div>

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
            Payment Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as any)}
            className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl bg-white focus:ring-2 focus:ring-amber-500 outline-none"
          >
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Customer Selection */}
      <CustomerSelector
        selectedCustomer={selectedCustomer}
        onSelectCustomer={handleSelectCustomer}
      />

      {/* Site Location & Machinery Metadata */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-4">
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
      </div>

      {/* Line Items Table */}
      <InvoiceItemTable
        items={items}
        isInterState={isInterState}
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

      {/* Bottom Actions */}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="px-5 py-2.5 text-xs font-semibold text-neutral-600 hover:bg-neutral-200 rounded-xl transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-amber-600/20 transition-all cursor-pointer"
        >
          <FileCheck className="w-4 h-4" />
          <span>Save & Generate Invoice</span>
        </button>
      </div>
    </form>
  );
};
