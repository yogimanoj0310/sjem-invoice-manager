import React from 'react';
import { InvoiceItem } from '../types';
import { useBilling } from '../contexts/BillingContext';
import { calculateItemGst } from '../utils/gstCalculator';
import { formatCurrency } from '../utils/currency';
import { DEFAULT_HSN_SAC, DEFAULT_GST_RATE } from '../constants/app';
import { Plus, Trash2 } from 'lucide-react';

interface InvoiceItemTableProps {
  items: InvoiceItem[];
  isInterState: boolean;
  onChange: (items: InvoiceItem[]) => void;
  maxItems?: number;
}

export const InvoiceItemTable: React.FC<InvoiceItemTableProps> = ({
  items,
  isInterState,
  onChange,
  maxItems = 20,
}) => {
  const { services, companyDetails } = useBilling();

  const defaultHsn = companyDetails.defaultHsnSac || DEFAULT_HSN_SAC;
  const defaultGst = companyDetails.defaultGstRate ?? DEFAULT_GST_RATE;

  const handleAddItem = () => {
    const newItem: InvoiceItem = {
      id: 'item-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      name: '',
      description: '',
      productDescription: '',
      hsnSac: defaultHsn,
      quantity: 1,
      unit: 'Hours',
      rate: 0,
      taxableAmount: 0,
      gstRate: defaultGst,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalAmount: 0,
    };
    onChange([...items, newItem]);
  };

  const handleRemoveItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleItemChange = (index: number, field: keyof InvoiceItem, value: any) => {
    const updated = [...items];
    const current = { ...updated[index], [field]: value };

    // If selecting an existing service from catalog
    if (field === 'serviceId') {
      const selectedService = services.find((s) => s.id === value);
      if (selectedService) {
        current.description = selectedService.name;
        current.name = selectedService.name;
        if (selectedService.description) {
          current.productDescription = selectedService.description;
        }
        current.hsnSac = selectedService.hsnSac || defaultHsn;
        current.unit = selectedService.unit || 'Hours';
        current.rate = selectedService.rate || selectedService.defaultRate || 0;
        current.gstRate = selectedService.gstPercent || selectedService.defaultGstRate || defaultGst;
      }
    }

    // Recompute GST
    const qty = Number(current.quantity) || 0;
    const rate = Number(current.rate) || 0;
    const gstRate = Number(current.gstRate) || 0;

    const calc = calculateItemGst(qty, rate, gstRate, isInterState);
    current.taxableAmount = calc.taxableAmount;
    current.cgstAmount = calc.cgstAmount;
    current.sgstAmount = calc.sgstAmount;
    current.igstAmount = calc.igstAmount;
    current.totalAmount = calc.totalAmount;

    updated[index] = current;
    onChange(updated);
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-neutral-800">Particulars & Services (HSN / SAC {defaultHsn})</h3>
        <button
          type="button"
          onClick={handleAddItem}
          disabled={maxItems !== undefined && items.length >= maxItems}
          title={maxItems !== undefined && items.length >= maxItems ? `Maximum ${maxItems} items` : undefined}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Item / Machine
        </button>
      </div>

      <div className="overflow-x-auto border border-neutral-200 rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-neutral-50 text-neutral-600 uppercase font-semibold border-b border-neutral-200">
            <tr>
              <th className="p-3 w-12 text-center">#</th>
              <th className="p-3 min-w-[240px]">Particulars / Description</th>
              <th className="p-3 w-28">HSN/SAC</th>
              <th className="p-3 w-24">Vehicle No</th>
              <th className="p-3 w-20">Qty</th>
              <th className="p-3 w-24">Unit</th>
              <th className="p-3 w-24">Rate (₹)</th>
              <th className="p-3 w-20">GST %</th>
              <th className="p-3 w-28 text-right">Taxable</th>
              <th className="p-3 w-28 text-right">Total</th>
              <th className="p-3 w-12 text-center"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {items.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-8 text-center text-neutral-400">
                  No line items added yet. Click &quot;Add Item / Machine&quot; to begin.
                </td>
              </tr>
            ) : (
              items.map((item, index) => (
                <tr key={item.id || index} className="hover:bg-neutral-50/50">
                  <td className="p-3 text-center text-neutral-400 font-mono align-top">{index + 1}</td>
                  <td className="p-3 space-y-1.5 align-top">
                    {services.length > 0 && (
                      <select
                        value={item.serviceId || ''}
                        onChange={(e) => handleItemChange(index, 'serviceId', e.target.value)}
                        className="w-full mb-1 text-xs border border-neutral-200 rounded p-1 text-neutral-700 bg-neutral-50 focus:outline-none"
                      >
                        <option value="">-- Choose from Catalog (or type below) --</option>
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({formatCurrency(s.rate)} / {s.unit})
                          </option>
                        ))}
                      </select>
                    )}
                    <div>
                      <input
                        type="text"
                        placeholder="Product / Service name *"
                        value={item.description || item.name || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          const updated = [...items];
                          updated[index] = {
                            ...updated[index],
                            description: val,
                            name: val,
                          };
                          onChange(updated);
                        }}
                        className="w-full px-2.5 py-1.5 border border-neutral-300 rounded-lg text-xs font-medium text-neutral-900 focus:ring-1 focus:ring-amber-500 outline-none"
                      />
                    </div>
                    <div>
                      <textarea
                        rows={2}
                        placeholder="Description (optional details, specifications, etc.)"
                        value={item.productDescription || ''}
                        onChange={(e) => handleItemChange(index, 'productDescription', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-neutral-200 rounded-lg text-[11px] text-neutral-600 focus:ring-1 focus:ring-amber-500 outline-none resize-y"
                      />
                    </div>
                  </td>
                  <td className="p-3 align-top">
                    <input
                      type="text"
                      value={item.hsnSac}
                      onChange={(e) => handleItemChange(index, 'hsnSac', e.target.value)}
                      className="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                  </td>
                  <td className="p-3 align-top">
                    <input
                      type="text"
                      placeholder="KA-01-XX-1234"
                      value={item.vehicleNumber || ''}
                      onChange={(e) => handleItemChange(index, 'vehicleNumber', e.target.value)}
                      className="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs uppercase focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                  </td>
                  <td className="p-3 align-top">
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono focus:ring-1 focus:ring-amber-500 outline-none"
                    />
                  </td>
                  <td className="p-3 align-top">
                    <select
                      value={item.unit}
                      onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                      className="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-amber-500 outline-none"
                    >
                      <option value="Hours">Hours</option>
                      <option value="Days">Days</option>
                      <option value="Trips">Trips</option>
                      <option value="CFT">CFT</option>
                      <option value="Brass">Brass</option>
                      <option value="Loads">Loads</option>
                      <option value="KMs">KMs</option>
                      <option value="Sq.Ft">Sq.Ft</option>
                    </select>
                  </td>
                  <td className="p-3 align-top">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.rate}
                      onChange={(e) => handleItemChange(index, 'rate', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs font-mono focus:ring-1 focus:ring-amber-500 outline-none text-right"
                    />
                  </td>
                  <td className="p-3 align-top">
                    <select
                      value={item.gstRate}
                      onChange={(e) => handleItemChange(index, 'gstRate', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 border border-neutral-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-amber-500 outline-none"
                    >
                      <option value="18">18%</option>
                      <option value="12">12%</option>
                      <option value="5">5%</option>
                      <option value="28">28%</option>
                      <option value="0">0%</option>
                    </select>
                  </td>
                  <td className="p-3 text-right font-mono font-medium text-neutral-800 align-top">
                    {formatCurrency(item.taxableAmount)}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-amber-700 align-top">
                    {formatCurrency(item.totalAmount)}
                  </td>
                  <td className="p-3 text-center align-top">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      className="p-1 text-neutral-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
