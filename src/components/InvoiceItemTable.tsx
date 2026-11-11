import React from 'react';
import { InvoiceLineItem, ServiceItem } from '../types';
import { UNIT_OPTIONS, GST_RATES } from '../constants/states';
import { calculateLineItem, MAX_LINE_ITEMS } from '../utils/gst';
import { formatCurrency } from '../utils/currency';
import { Plus, Trash2, Wrench } from 'lucide-react';

interface InvoiceItemTableProps {
  items: InvoiceLineItem[];
  services: ServiceItem[];
  isInterState: boolean;
  defaultHsnSac: string;
  defaultGstRate: number;
  onChangeItems: (items: InvoiceLineItem[]) => void;
}

export const InvoiceItemTable: React.FC<InvoiceItemTableProps> = ({
  items,
  services,
  isInterState,
  defaultHsnSac,
  defaultGstRate,
  onChangeItems,
}) => {
  const isAtMaxLimit = items.length >= MAX_LINE_ITEMS;

  const handleAddRow = () => {
    if (items.length >= MAX_LINE_ITEMS) return;
    const newRow = calculateLineItem(
      {
        id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        description: '',
        productDescription: '',
        hsnSac: defaultHsnSac || '9973',
        quantity: 1,
        unit: 'Hours',
        rate: 0,
        gstRate: defaultGstRate ?? 18,
      },
      isInterState
    );
    onChangeItems([...items, newRow]);
  };

  const handleRemoveRow = (index: number) => {
    if (items.length <= 1) return;
    const updated = items.filter((_, i) => i !== index);
    onChangeItems(updated);
  };

  const handleSelectPreset = (index: number, serviceId: string) => {
    const preset = services.find((s) => s.id === serviceId);
    if (!preset) return;
    const current = items[index];
    const updatedRow = calculateLineItem(
      {
        ...current,
        serviceId: preset.id,
        description: preset.name,
        productDescription: preset.description || '',
        hsnSac: preset.hsnSac,
        unit: preset.unit,
        rate: preset.defaultRate ?? preset.rate ?? 0,
        gstRate: preset.gstPercent ?? preset.defaultGstRate ?? preset.defaultGstPercent ?? 18,
      },
      isInterState
    );
    const copy = [...items];
    copy[index] = updatedRow;
    onChangeItems(copy);
  };

  const handleFieldChange = (
    index: number,
    field: keyof InvoiceLineItem,
    value: string | number
  ) => {
    const current = items[index];
    const updatedRow = calculateLineItem(
      {
        ...current,
        [field]: value,
      },
      isInterState
    );
    const copy = [...items];
    copy[index] = updatedRow;
    onChangeItems(copy);
  };

  return (
    <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <Wrench className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Machinery & Earthwork Line Items</h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono">
                {items.length} / {MAX_LINE_ITEMS} items
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Select from fleet presets or enter custom service details and optional product descriptions.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isAtMaxLimit && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
              Maximum of {MAX_LINE_ITEMS} items reached
            </span>
          )}
          <button
            type="button"
            onClick={handleAddRow}
            disabled={isAtMaxLimit}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl shadow-2xs transition-colors self-start ${
              isAtMaxLimit
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'text-white bg-blue-600 hover:bg-blue-700 cursor-pointer'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Add Line Item</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto -mx-5 px-5">
        <table className="w-full text-left border-collapse min-w-[900px]">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-50/80">
              <th className="py-3 px-2 w-10 text-center">#</th>
              <th className="py-3 px-2 min-w-[270px]">Product / Service & Description</th>
              <th className="py-3 px-2 w-24">HSN/SAC</th>
              <th className="py-3 px-2 w-24">Qty</th>
              <th className="py-3 px-2 w-28">Unit</th>
              <th className="py-3 px-2 w-32">Rate (₹)</th>
              <th className="py-3 px-2 w-24">GST %</th>
              <th className="py-3 px-2 w-32 text-right">Taxable</th>
              <th className="py-3 px-2 w-32 text-right">Total (Inc. GST)</th>
              <th className="py-3 px-2 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {items.map((item, idx) => (
              <tr key={item.id} className="group hover:bg-blue-50/20 align-top">
                <td className="py-3 px-2 text-center font-bold text-slate-400 pt-5">
                  {idx + 1}
                </td>
                <td className="py-3 px-2 space-y-1.5">
                  <select
                    value={item.serviceId || ''}
                    onChange={(e) => handleSelectPreset(idx, e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 hover:bg-white text-slate-700 focus:border-blue-600 outline-none"
                  >
                    <option value="">-- Quick Fill from Saved Services --</option>
                    {services.map((srv) => (
                      <option key={srv.id} value={srv.id}>
                        {srv.name} — ₹{srv.defaultRate}/{srv.unit} (SAC: {srv.hsnSac})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Product / Service Name (e.g., JCB 3DX Backhoe Loader Rental)"
                    value={item.description}
                    onChange={(e) => handleFieldChange(idx, 'description', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-semibold focus:border-blue-600 outline-none"
                  />
                  <textarea
                    rows={2}
                    placeholder="Product Description (optional — e.g., Site: Amaravati Sector 4, Shift details, Machine reg no.)"
                    value={item.productDescription || ''}
                    onChange={(e) => handleFieldChange(idx, 'productDescription', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-[11px] border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white text-slate-600 focus:border-blue-600 outline-none resize-y leading-relaxed"
                  />
                </td>
                <td className="py-3 px-2 pt-4">
                  <input
                    type="text"
                    value={item.hsnSac}
                    onChange={(e) => handleFieldChange(idx, 'hsnSac', e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white text-center focus:border-blue-600 outline-none"
                  />
                </td>
                <td className="py-3 px-2 pt-4">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={item.quantity}
                    onChange={(e) =>
                      handleFieldChange(idx, 'quantity', parseFloat(e.target.value) || 0)
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white text-right focus:border-blue-600 outline-none"
                  />
                </td>
                <td className="py-3 px-2 pt-4">
                  <select
                    value={item.unit}
                    onChange={(e) => handleFieldChange(idx, 'unit', e.target.value)}
                    className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-2 pt-4">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={item.rate}
                    onChange={(e) =>
                      handleFieldChange(idx, 'rate', parseFloat(e.target.value) || 0)
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white text-right focus:border-blue-600 outline-none"
                  />
                </td>
                <td className="py-3 px-2 pt-4">
                  <select
                    value={item.gstRate}
                    onChange={(e) =>
                      handleFieldChange(idx, 'gstRate', parseFloat(e.target.value) || 0)
                    }
                    className="w-full px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:border-blue-600 outline-none"
                  >
                    {GST_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-2 pt-5 text-right font-semibold text-slate-800 font-mono">
                  {formatCurrency(item.taxableAmount)}
                </td>
                <td className="py-3 px-2 pt-5 text-right font-bold text-slate-900 font-mono">
                  {formatCurrency(item.totalAmount)}
                </td>
                <td className="py-3 px-2 pt-4 text-center">
                  <button
                    type="button"
                    disabled={items.length <= 1}
                    onClick={() => handleRemoveRow(idx)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-30 transition-colors cursor-pointer"
                    title="Remove Row"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
